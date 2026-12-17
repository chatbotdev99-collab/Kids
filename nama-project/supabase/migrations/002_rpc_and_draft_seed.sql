-- ============================================================
-- 002_rpc_and_draft_seed.sql
-- Server-side RPC helpers & non-clinical draft seed structure
--
-- CATATAN PENTING:
-- Butir pertanyaan, skor, dan rekomendasi pada file ini adalah
-- CONTOH DRAFT AWAL untuk pengujian teknis MVP dan WAJIB ditinjau
-- oleh psikolog anak / ahli tumbuh kembang sebelum go-live publik.
-- ============================================================

-- 1. Additional CMS content table for Admin Content Management (FAQ & static articles)
create table if not exists public.cms_contents (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  content_type text not null check (content_type in ('faq', 'article', 'page')),
  title text not null,
  body text not null,
  category text,
  display_order int not null default 0,
  is_published boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.cms_contents enable row level security;

drop policy if exists "cms_read_published" on public.cms_contents;
create policy "cms_read_published" on public.cms_contents
for select to anon, authenticated using (is_published = true);

drop policy if exists "admin_manage_cms" on public.cms_contents;
create policy "admin_manage_cms" on public.cms_contents
for all to authenticated using (public.is_admin_or_higher(auth.uid()))
with check (public.is_admin_or_higher(auth.uid()));

-- 2. Admin can view orders & audit logs insert helper
drop policy if exists "admin_select_all_orders" on public.orders;
create policy "admin_select_all_orders" on public.orders
for select to authenticated using (public.is_admin_or_higher(auth.uid()));

drop policy if exists "admin_select_all_order_items" on public.order_items;
create policy "admin_select_all_order_items" on public.order_items
for select to authenticated using (public.is_admin_or_higher(auth.uid()));

drop policy if exists "admin_select_all_payments" on public.payments;
create policy "admin_select_all_payments" on public.payments
for select to authenticated using (public.is_admin_or_higher(auth.uid()));

-- 3. Super admin can update user roles (protected by protect_profile_role trigger)
drop policy if exists "super_admin_update_profiles" on public.profiles;
create policy "super_admin_update_profiles" on public.profiles
for update to authenticated
using (public.is_super_admin(auth.uid()))
with check (public.is_super_admin(auth.uid()));

-- 4. Narrowly scoped audit log helper for admins
create or replace function public.log_admin_action(
  _action text,
  _entity_table text,
  _entity_id uuid default null,
  _metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin_or_higher(auth.uid()) then
    raise exception 'Only admins can record admin audit logs';
  end if;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, metadata)
  values (auth.uid(), _action, _entity_table, _entity_id, coalesce(_metadata, '{}'::jsonb));
end;
$$;

-- 5. Server-side idempotent payment & entitlement fulfillment helper (called by service_role Edge Function)
create or replace function public.fulfill_verified_payment(
  _order_id uuid,
  _provider text,
  _provider_reference text,
  _provider_event_id text,
  _amount bigint,
  _provider_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_item record;
  v_existing_payment uuid;
  v_granted_count int := 0;
begin
  select * into v_order from public.orders where id = _order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.total_amount <> _amount then
    raise exception 'Payment amount mismatch: expected %, got %', v_order.total_amount, _amount;
  end if;

  -- Idempotency check on provider + event_id
  if _provider_event_id is not null then
    select id into v_existing_payment
    from public.payments
    where provider = _provider and provider_event_id = _provider_event_id;

    if found then
      return jsonb_build_object('status', 'already_processed', 'order_id', _order_id);
    end if;
  end if;

  insert into public.payments (
    order_id, provider, provider_reference, provider_event_id,
    status, amount, currency, paid_at, verified_at, provider_payload
  ) values (
    _order_id, _provider, _provider_reference, _provider_event_id,
    'succeeded', _amount, v_order.currency, now(), now(), _provider_payload
  );

  update public.orders
  set status = 'paid', paid_at = coalesce(paid_at, now())
  where id = _order_id;

  -- Grant entitlements idempotently (avoid duplicates per order_item_id)
  for v_item in
    select * from public.order_items where order_id = _order_id
  loop
    if not exists (
      select 1 from public.entitlements where order_item_id = v_item.id
    ) then
      insert into public.entitlements (
        parent_id,
        child_id,
        result_id,
        product_id,
        order_item_id,
        entitlement_type
      ) values (
        v_order.parent_id,
        v_order.child_id,
        v_item.related_result_id,
        v_item.product_id,
        v_item.id,
        case
          when v_item.product_type_snapshot = 'report' then 'premium_report'::public.entitlement_type
          when v_item.product_type_snapshot = 'course' then 'course_access'::public.entitlement_type
          else 'digital_product'::public.entitlement_type
        end
      );
      v_granted_count := v_granted_count + 1;
    end if;

    if v_item.related_result_id is not null and v_item.product_type_snapshot = 'report' then
      update public.assessment_results
      set is_premium_unlocked = true
      where id = v_item.related_result_id and parent_id = v_order.parent_id;
    end if;
  end loop;

  return jsonb_build_object(
    'status', 'processed',
    'order_id', _order_id,
    'entitlements_granted', v_granted_count
  );
end;
$$;

-- Restrict direct browser execution of fulfill_verified_payment
revoke all on function public.fulfill_verified_payment(uuid, text, text, text, bigint, jsonb) from public, anon, authenticated;

-- 6. Seed default company-owned digital products (prices editable via Admin)
insert into public.products (
  slug, title, short_description, description, product_type,
  price_amount, currency, age_min_years, age_max_years, tags, is_published, is_active
) values
  (
    'laporan-lengkap-profil-belajar',
    'Laporan Lengkap Profil Observasi & Strategi Belajar',
    'Rincian skor per dimensi, grafik profil, strategi belajar personal, dan ide rutinitas rumah.',
    'Buka laporan lengkap hasil observasi anak Anda yang mencakup rincian setiap dimensi, interpretasi ramah non-diagnostik, strategi belajar praktis, rekomendasi aktivitas sesuai usia, dan ide rutinitas harian yang aman.',
    'report',
    99000, 'IDR', 1, 12,
    array['laporan', 'premium', 'profil-belajar'],
    true, true
  ),
  (
    'ebook-rutinitas-tenang-balita',
    'E-Book: Panduan Rutinitas Tenang & Bermain Sensorik (1–5 Tahun)',
    '40+ ide permainan sensorik di rumah dan panduan rutinitas tidur & makan yang ramah anak.',
    'Disusun untuk membantu orang tua anak usia 1–5 tahun membangun rutinitas harian yang terprediksi, menstimulasi pra-literasi, dan mendukung eksplorasi bermain dengan bahan sederhana di rumah.',
    'ebook',
    79000, 'IDR', 1, 5,
    array['balita', 'rutinitas', 'sensorik', 'pra-literasi'],
    true, true
  ),
  (
    'worksheet-fokus-belajar-mandiri',
    'Paket Worksheet: Latihan Fokus & Strategi Belajar Mandiri (6–12 Tahun)',
    '60 lembar aktivitas cetak untuk melatih fokus mengerjakan tugas, manajemen waktu, dan gaya belajar VARK.',
    'Modul cetak interaktif bagi anak usia sekolah dasar untuk mengenali cara belajar favorit mereka (Visual, Auditori, Baca-Tulis, Kinestetik) serta membangun kebiasaan belajar tanpa drama.',
    'worksheet',
    89000, 'IDR', 6, 12,
    array['sekolah-dasar', 'fokus', 'vark', 'worksheet'],
    true, true
  ),
  (
    'kelas-video-komunikasi-positif',
    'Kelas Video: Komunikasi Positif & Regulasi Emosi Anak',
    '8 sesi video singkat praktis untuk orang tua memahami temperamen anak dan merespons dengan tenang.',
    'Pelajari pendekatan komunikasi yang tidak menghakimi, cara mendampingi anak saat transisi aktivitas, dan membangun kerja sama di rumah melalui contoh percakapan nyata.',
    'video',
    149000, 'IDR', 1, 12,
    array['temperamen', 'komunikasi', 'parenting', 'regulasi-emosi'],
    true, true
  )
on conflict (slug) do nothing;
