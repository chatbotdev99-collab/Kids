-- ============================================================
-- Initial schema for Child Assessment & Education Platform
-- Stack: Supabase PostgreSQL
-- File: 001_initial_schema.sql
--
-- IMPORTANT:
-- 1. Run in Supabase SQL Editor or as a migration.
-- 2. This creates the data model and baseline RLS.
-- 3. It intentionally does NOT seed unvalidated clinical questions,
--    scoring thresholds, or diagnostic interpretations.
-- 4. Payment status/entitlements must be updated by a verified
--    server-side Edge Function/webhook, never by the browser.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- ENUMS ----------
do $$ begin
  create type public.app_role as enum ('parent', 'admin', 'super_admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.questionnaire_status as enum ('draft', 'published', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.attempt_status as enum ('in_progress', 'submitted', 'scored', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum ('pending', 'paid', 'failed', 'cancelled', 'refunded');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('pending', 'succeeded', 'failed', 'expired', 'refunded');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.product_type as enum ('report', 'ebook', 'video', 'course', 'worksheet', 'digital_bundle', 'physical');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.entitlement_type as enum ('premium_report', 'digital_product', 'course_access');
exception when duplicate_object then null; end $$;

-- ---------- COMMON UPDATED_AT ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- USER PROFILE ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role public.app_role not null default 'parent',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Role must not be self-assigned through ordinary profile updates.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
     and old.role is distinct from new.role
     and not public.is_super_admin(auth.uid()) then
    raise exception 'Only a super admin may change user roles';
  end if;
  return new;
end;
$$;

-- ---------- PARENT CONSENT ----------
create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  consent_type text not null check (consent_type in ('child_data_processing', 'privacy_policy', 'terms')),
  policy_version text not null,
  accepted boolean not null,
  accepted_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- CHILDREN ----------
create table if not exists public.children (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  display_name text not null,
  date_of_birth date not null,
  sex text check (sex in ('male', 'female', 'prefer_not_to_say') or sex is null),
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint child_dob_not_future check (date_of_birth <= current_date)
);

create index if not exists idx_children_parent on public.children(parent_id);

-- ---------- QUESTIONNAIRE TEMPLATES & VERSIONS ----------
create table if not exists public.questionnaire_templates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  age_min_years int not null,
  age_max_years int not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint questionnaire_age_range check (
    age_min_years >= 1 and age_max_years <= 12 and age_min_years <= age_max_years
  )
);

create table if not exists public.questionnaire_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.questionnaire_templates(id) on delete restrict,
  version_number int not null,
  status public.questionnaire_status not null default 'draft',
  title text not null,
  intro_text text,
  estimated_minutes int,
  published_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(template_id, version_number)
);

create table if not exists public.assessment_dimensions (
  id uuid primary key default gen_random_uuid(),
  questionnaire_version_id uuid not null references public.questionnaire_versions(id) on delete cascade,
  code text not null,
  name text not null,
  description text,
  display_order int not null default 0,
  created_at timestamptz not null default now(),
  unique(questionnaire_version_id, code)
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  questionnaire_version_id uuid not null references public.questionnaire_versions(id) on delete cascade,
  dimension_id uuid references public.assessment_dimensions(id) on delete set null,
  question_code text not null,
  prompt text not null,
  help_text text,
  input_type text not null default 'likert_5'
    check (input_type in ('likert_5', 'single_choice', 'multiple_choice', 'boolean', 'text')),
  is_required boolean not null default true,
  reverse_scored boolean not null default false,
  display_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(questionnaire_version_id, question_code)
);

create table if not exists public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  option_code text not null,
  label text not null,
  numeric_value numeric(8,2),
  display_order int not null default 0,
  unique(question_id, option_code)
);

-- ---------- ASSESSMENT ATTEMPTS & ANSWERS ----------
create table if not exists public.assessment_attempts (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  questionnaire_version_id uuid not null references public.questionnaire_versions(id) on delete restrict,
  status public.attempt_status not null default 'in_progress',
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  scored_at timestamptz,
  age_years_snapshot int not null,
  age_months_snapshot int not null check (age_months_snapshot between 0 and 11),
  child_name_snapshot text not null,
  questionnaire_code_snapshot text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint age_snapshot_valid check (age_years_snapshot between 1 and 12),
  unique(id, parent_id)
);

create index if not exists idx_attempts_parent on public.assessment_attempts(parent_id, created_at desc);
create index if not exists idx_attempts_child on public.assessment_attempts(child_id, created_at desc);

create table if not exists public.assessment_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.assessment_attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  selected_option_id uuid references public.question_options(id) on delete set null,
  answer_value jsonb,
  numeric_value numeric(8,2),
  answered_at timestamptz not null default now(),
  unique(attempt_id, question_id),
  constraint answer_has_value check (
    selected_option_id is not null or answer_value is not null or numeric_value is not null
  )
);

create index if not exists idx_answers_attempt on public.assessment_answers(attempt_id);

-- ---------- RESULTS SNAPSHOTS ----------
create table if not exists public.assessment_results (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null unique references public.assessment_attempts(id) on delete cascade,
  parent_id uuid not null references public.profiles(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  summary_title text,
  free_summary jsonb not null default '{}'::jsonb,
  premium_report jsonb,
  is_premium_unlocked boolean not null default false,
  disclaimer text not null default
    'Hasil ini merupakan ringkasan observasi edukatif dan bukan diagnosis medis atau psikologis.',
  scoring_version text,
  generated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.result_dimensions (
  id uuid primary key default gen_random_uuid(),
  result_id uuid not null references public.assessment_results(id) on delete cascade,
  dimension_code text not null,
  dimension_name text not null,
  raw_score numeric(10,2),
  normalized_score numeric(6,2),
  interpretation_code text,
  interpretation_text text,
  is_visible_in_free_report boolean not null default false,
  created_at timestamptz not null default now(),
  unique(result_id, dimension_code)
);

-- ---------- RECOMMENDATIONS ----------
create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text not null,
  recommendation_type text not null
    check (recommendation_type in ('learning_strategy', 'activity', 'routine', 'parenting_tip', 'professional_support', 'learning_material')),
  age_min_years int,
  age_max_years int,
  dimension_code text,
  result_condition jsonb not null default '{}'::jsonb,
  is_premium boolean not null default false,
  is_active boolean not null default true,
  display_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.result_recommendations (
  id uuid primary key default gen_random_uuid(),
  result_id uuid not null references public.assessment_results(id) on delete cascade,
  recommendation_id uuid not null references public.recommendations(id) on delete restrict,
  rationale text,
  display_order int not null default 0,
  unique(result_id, recommendation_id)
);

-- ---------- COMPANY-OWNED PRODUCTS ----------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  short_description text,
  description text,
  product_type public.product_type not null,
  price_amount bigint not null default 0 check (price_amount >= 0),
  currency char(3) not null default 'IDR',
  cover_image_path text,
  content_path text,
  age_min_years int,
  age_max_years int,
  tags text[] not null default '{}',
  is_published boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_recommendations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  dimension_code text,
  age_min_years int,
  age_max_years int,
  matching_rules jsonb not null default '{}'::jsonb,
  priority int not null default 0,
  unique(product_id, dimension_code, age_min_years, age_max_years)
);

-- ---------- ORDERS, ITEMS, PAYMENTS ----------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete restrict,
  child_id uuid references public.children(id) on delete set null,
  order_number text not null unique,
  status public.order_status not null default 'pending',
  subtotal_amount bigint not null check (subtotal_amount >= 0),
  discount_amount bigint not null default 0 check (discount_amount >= 0),
  total_amount bigint not null check (total_amount >= 0),
  currency char(3) not null default 'IDR',
  notes text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_parent on public.orders(parent_id, created_at desc);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  item_name_snapshot text not null,
  product_type_snapshot public.product_type not null,
  quantity int not null default 1 check (quantity > 0),
  unit_price_amount bigint not null check (unit_price_amount >= 0),
  total_price_amount bigint not null check (total_price_amount >= 0),
  related_result_id uuid references public.assessment_results(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null,
  provider_reference text,
  provider_event_id text,
  status public.payment_status not null default 'pending',
  amount bigint not null check (amount >= 0),
  currency char(3) not null default 'IDR',
  payment_url text,
  paid_at timestamptz,
  verified_at timestamptz,
  provider_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider, provider_event_id)
);

create index if not exists idx_payments_order on public.payments(order_id);

-- ---------- ENTITLEMENTS ----------
create table if not exists public.entitlements (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  child_id uuid references public.children(id) on delete cascade,
  result_id uuid references public.assessment_results(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  order_item_id uuid references public.order_items(id) on delete set null,
  entitlement_type public.entitlement_type not null,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint entitlement_target_check check (
    result_id is not null or product_id is not null
  )
);

create index if not exists idx_entitlements_parent on public.entitlements(parent_id);

-- ---------- AUDIT LOG ----------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_table text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------- HELPER FUNCTIONS ----------
create or replace function public.is_admin_or_higher(_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = _uid and role in ('admin', 'super_admin')
  );
$$;

create or replace function public.is_super_admin(_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = _uid and role = 'super_admin'
  );
$$;

create or replace function public.owns_child(_child_id uuid, _uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.children
    where id = _child_id and parent_id = _uid
  );
$$;

-- Create a parent profile when a Supabase Auth user signs up.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'parent'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

-- ---------- UPDATED_AT TRIGGERS ----------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','children','assessment_attempts','products','orders','payments'
  ]
  loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', t, t);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t, t
    );
  end loop;
end $$;

drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_role
before update on public.profiles
for each row execute function public.protect_profile_role();

-- ---------- RLS ENABLE ----------
alter table public.profiles enable row level security;
alter table public.consents enable row level security;
alter table public.children enable row level security;
alter table public.questionnaire_templates enable row level security;
alter table public.questionnaire_versions enable row level security;
alter table public.assessment_dimensions enable row level security;
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.assessment_attempts enable row level security;
alter table public.assessment_answers enable row level security;
alter table public.assessment_results enable row level security;
alter table public.result_dimensions enable row level security;
alter table public.recommendations enable row level security;
alter table public.result_recommendations enable row level security;
alter table public.products enable row level security;
alter table public.product_recommendations enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.entitlements enable row level security;
alter table public.audit_logs enable row level security;

-- ---------- PROFILE POLICIES ----------
drop policy if exists "profile_select_own_or_admin" on public.profiles;
create policy "profile_select_own_or_admin" on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_admin_or_higher(auth.uid()));

drop policy if exists "profile_update_own" on public.profiles;
create policy "profile_update_own" on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- No direct profile insert policy: auth trigger creates it.

-- ---------- CONSENT POLICIES ----------
drop policy if exists "consent_select_own" on public.consents;
create policy "consent_select_own" on public.consents
for select to authenticated using (user_id = auth.uid());

drop policy if exists "consent_insert_own" on public.consents;
create policy "consent_insert_own" on public.consents
for insert to authenticated with check (user_id = auth.uid());

-- ---------- CHILD POLICIES ----------
drop policy if exists "children_select_own" on public.children;
create policy "children_select_own" on public.children
for select to authenticated using (parent_id = auth.uid());

drop policy if exists "children_insert_own" on public.children;
create policy "children_insert_own" on public.children
for insert to authenticated with check (parent_id = auth.uid());

drop policy if exists "children_update_own" on public.children;
create policy "children_update_own" on public.children
for update to authenticated using (parent_id = auth.uid())
with check (parent_id = auth.uid());

drop policy if exists "children_delete_own" on public.children;
create policy "children_delete_own" on public.children
for delete to authenticated using (parent_id = auth.uid());

-- ---------- PUBLIC QUESTIONNAIRE READ; ADMIN WRITE ----------
drop policy if exists "published_templates_read" on public.questionnaire_templates;
create policy "published_templates_read" on public.questionnaire_templates
for select to anon, authenticated using (is_active = true);

drop policy if exists "admin_manage_templates" on public.questionnaire_templates;
create policy "admin_manage_templates" on public.questionnaire_templates
for all to authenticated using (public.is_admin_or_higher(auth.uid()))
with check (public.is_admin_or_higher(auth.uid()));

drop policy if exists "published_versions_read" on public.questionnaire_versions;
create policy "published_versions_read" on public.questionnaire_versions
for select to anon, authenticated using (status = 'published');

drop policy if exists "admin_manage_versions" on public.questionnaire_versions;
create policy "admin_manage_versions" on public.questionnaire_versions
for all to authenticated using (public.is_admin_or_higher(auth.uid()))
with check (public.is_admin_or_higher(auth.uid()));

drop policy if exists "dimensions_read_published" on public.assessment_dimensions;
create policy "dimensions_read_published" on public.assessment_dimensions
for select to anon, authenticated using (
  exists (select 1 from public.questionnaire_versions v
          where v.id = questionnaire_version_id and v.status = 'published')
);

drop policy if exists "admin_manage_dimensions" on public.assessment_dimensions;
create policy "admin_manage_dimensions" on public.assessment_dimensions
for all to authenticated using (public.is_admin_or_higher(auth.uid()))
with check (public.is_admin_or_higher(auth.uid()));

drop policy if exists "questions_read_published" on public.questions;
create policy "questions_read_published" on public.questions
for select to anon, authenticated using (
  is_active = true and exists (
    select 1 from public.questionnaire_versions v
    where v.id = questionnaire_version_id and v.status = 'published'
  )
);

drop policy if exists "admin_manage_questions" on public.questions;
create policy "admin_manage_questions" on public.questions
for all to authenticated using (public.is_admin_or_higher(auth.uid()))
with check (public.is_admin_or_higher(auth.uid()));

drop policy if exists "options_read_published" on public.question_options;
create policy "options_read_published" on public.question_options
for select to anon, authenticated using (
  exists (
    select 1 from public.questions q
    join public.questionnaire_versions v on v.id = q.questionnaire_version_id
    where q.id = question_id and q.is_active = true and v.status = 'published'
  )
);

drop policy if exists "admin_manage_options" on public.question_options;
create policy "admin_manage_options" on public.question_options
for all to authenticated using (public.is_admin_or_higher(auth.uid()))
with check (public.is_admin_or_higher(auth.uid()));

-- ---------- ATTEMPT POLICIES ----------
drop policy if exists "attempt_select_own" on public.assessment_attempts;
create policy "attempt_select_own" on public.assessment_attempts
for select to authenticated using (parent_id = auth.uid());

drop policy if exists "attempt_insert_own_child" on public.assessment_attempts;
create policy "attempt_insert_own_child" on public.assessment_attempts
for insert to authenticated with check (
  parent_id = auth.uid() and public.owns_child(child_id, auth.uid())
);

drop policy if exists "attempt_update_own_in_progress" on public.assessment_attempts;
create policy "attempt_update_own_in_progress" on public.assessment_attempts
for update to authenticated using (
  parent_id = auth.uid() and status = 'in_progress'
) with check (
  parent_id = auth.uid() and public.owns_child(child_id, auth.uid())
);

-- ---------- ANSWER POLICIES ----------
drop policy if exists "answers_select_own" on public.assessment_answers;
create policy "answers_select_own" on public.assessment_answers
for select to authenticated using (
  exists (select 1 from public.assessment_attempts a
          where a.id = attempt_id and a.parent_id = auth.uid())
);

drop policy if exists "answers_insert_own_in_progress" on public.assessment_answers;
create policy "answers_insert_own_in_progress" on public.assessment_answers
for insert to authenticated with check (
  exists (select 1 from public.assessment_attempts a
          where a.id = attempt_id and a.parent_id = auth.uid()
            and a.status = 'in_progress')
);

drop policy if exists "answers_update_own_in_progress" on public.assessment_answers;
create policy "answers_update_own_in_progress" on public.assessment_answers
for update to authenticated using (
  exists (select 1 from public.assessment_attempts a
          where a.id = attempt_id and a.parent_id = auth.uid()
            and a.status = 'in_progress')
) with check (
  exists (select 1 from public.assessment_attempts a
          where a.id = attempt_id and a.parent_id = auth.uid()
            and a.status = 'in_progress')
);

-- ---------- RESULT POLICIES ----------
drop policy if exists "results_select_own" on public.assessment_results;
create policy "results_select_own" on public.assessment_results
for select to authenticated using (parent_id = auth.uid());

drop policy if exists "result_dimensions_select_own" on public.result_dimensions;
create policy "result_dimensions_select_own" on public.result_dimensions
for select to authenticated using (
  exists (select 1 from public.assessment_results r
          where r.id = result_id and r.parent_id = auth.uid())
);

-- Result writes are intentionally server-side only (Edge Function/service role).

-- ---------- RECOMMENDATION POLICIES ----------
drop policy if exists "recommendations_read_active" on public.recommendations;
create policy "recommendations_read_active" on public.recommendations
for select to authenticated using (is_active = true);

drop policy if exists "admin_manage_recommendations" on public.recommendations;
create policy "admin_manage_recommendations" on public.recommendations
for all to authenticated using (public.is_admin_or_higher(auth.uid()))
with check (public.is_admin_or_higher(auth.uid()));

drop policy if exists "result_recommendations_select_own" on public.result_recommendations;
create policy "result_recommendations_select_own" on public.result_recommendations
for select to authenticated using (
  exists (select 1 from public.assessment_results r
          where r.id = result_id and r.parent_id = auth.uid())
);

drop policy if exists "admin_manage_result_recommendations" on public.result_recommendations;
create policy "admin_manage_result_recommendations" on public.result_recommendations
for all to authenticated using (public.is_admin_or_higher(auth.uid()))
with check (public.is_admin_or_higher(auth.uid()));

-- ---------- PRODUCT POLICIES ----------
drop policy if exists "published_products_read" on public.products;
create policy "published_products_read" on public.products
for select to anon, authenticated using (is_published = true and is_active = true);

drop policy if exists "admin_manage_products" on public.products;
create policy "admin_manage_products" on public.products
for all to authenticated using (public.is_admin_or_higher(auth.uid()))
with check (public.is_admin_or_higher(auth.uid()));

drop policy if exists "product_recommendations_read" on public.product_recommendations;
create policy "product_recommendations_read" on public.product_recommendations
for select to authenticated using (
  exists (select 1 from public.products p
          where p.id = product_id and p.is_published = true and p.is_active = true)
);

drop policy if exists "admin_manage_product_recommendations" on public.product_recommendations;
create policy "admin_manage_product_recommendations" on public.product_recommendations
for all to authenticated using (public.is_admin_or_higher(auth.uid()))
with check (public.is_admin_or_higher(auth.uid()));

-- ---------- ORDER POLICIES ----------
drop policy if exists "orders_select_own" on public.orders;
create policy "orders_select_own" on public.orders
for select to authenticated using (parent_id = auth.uid());

-- Order creation should ideally happen through a server function to prevent price tampering.
-- This baseline insert policy allows parent-owned orders; production checkout must
-- calculate prices from products server-side and ignore client-submitted totals.
drop policy if exists "orders_insert_own" on public.orders;
create policy "orders_insert_own" on public.orders
for insert to authenticated with check (parent_id = auth.uid());

drop policy if exists "order_items_select_own" on public.order_items;
create policy "order_items_select_own" on public.order_items
for select to authenticated using (
  exists (select 1 from public.orders o
          where o.id = order_id and o.parent_id = auth.uid())
);

-- Order items, payment records and order status updates are server-side only.

-- ---------- PAYMENT POLICIES ----------
drop policy if exists "payments_select_own" on public.payments;
create policy "payments_select_own" on public.payments
for select to authenticated using (
  exists (select 1 from public.orders o
          where o.id = order_id and o.parent_id = auth.uid())
);

-- No client insert/update/delete policies for payments.

-- ---------- ENTITLEMENT POLICIES ----------
drop policy if exists "entitlements_select_own" on public.entitlements;
create policy "entitlements_select_own" on public.entitlements
for select to authenticated using (parent_id = auth.uid());

-- Entitlements are issued/revoked by verified server-side payment logic only.

-- ---------- AUDIT LOG POLICIES ----------
drop policy if exists "audit_logs_select_admin" on public.audit_logs;
create policy "audit_logs_select_admin" on public.audit_logs
for select to authenticated using (public.is_admin_or_higher(auth.uid()));

-- Audit inserts should be server-side or via narrowly scoped functions.

-- ---------- INITIAL QUESTIONNAIRE TEMPLATES ----------
insert into public.questionnaire_templates
  (code, name, age_min_years, age_max_years, description)
values
  ('MODEL_A_1_5', 'Kuesioner Anak Usia 1â€“5 Tahun', 1, 5,
   'Fokus observasi pola tidur/makan, bermain, pra-literasi, sensorik, dan komunikasi.'),
  ('MODEL_B_6_12', 'Kuesioner Anak Usia 6â€“12 Tahun', 6, 12,
   'Fokus observasi adaptasi sekolah, preferensi belajar, fokus tugas, dan dinamika sosial.')
on conflict (code) do nothing;

-- Create first draft version for each template. Admin should review and publish
-- after the questionnaire bank and scoring have been professionally validated.
insert into public.questionnaire_versions
  (template_id, version_number, status, title, intro_text, estimated_minutes)
select
  t.id, 1, 'draft', t.name,
  'Jawablah berdasarkan pengamatan terhadap anak. Hasil bersifat edukatif dan bukan diagnosis.',
  case when t.code = 'MODEL_A_1_5' then 10 else 15 end
from public.questionnaire_templates t
where t.code in ('MODEL_A_1_5', 'MODEL_B_6_12')
on conflict (template_id, version_number) do nothing;

-- ============================================================
-- ADDITIONAL CMS, ADMIN POLICIES, SERVER-SIDE RPC & SEED DATA
-- (Merged into 001_initial_schema.sql as a single unified file)
-- ============================================================

-- ---------- CMS CONTENTS (FAQ & STATIC ARTICLES) ----------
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

drop trigger if exists trg_cms_contents_updated_at on public.cms_contents;
create trigger trg_cms_contents_updated_at
before update on public.cms_contents
for each row execute function public.set_updated_at();

alter table public.cms_contents enable row level security;

drop policy if exists "cms_read_published" on public.cms_contents;
create policy "cms_read_published" on public.cms_contents
for select to anon, authenticated using (is_published = true);

drop policy if exists "admin_manage_cms" on public.cms_contents;
create policy "admin_manage_cms" on public.cms_contents
for all to authenticated using (public.is_admin_or_higher(auth.uid()))
with check (public.is_admin_or_higher(auth.uid()));

-- ---------- ADMIN READ POLICIES FOR ORDERS & PAYMENTS ----------
drop policy if exists "admin_select_all_orders" on public.orders;
create policy "admin_select_all_orders" on public.orders
for select to authenticated using (public.is_admin_or_higher(auth.uid()));

drop policy if exists "admin_select_all_order_items" on public.order_items;
create policy "admin_select_all_order_items" on public.order_items
for select to authenticated using (public.is_admin_or_higher(auth.uid()));

drop policy if exists "admin_select_all_payments" on public.payments;
create policy "admin_select_all_payments" on public.payments
for select to authenticated using (public.is_admin_or_higher(auth.uid()));

-- ---------- SUPER ADMIN ROLE MANAGEMENT POLICY ----------
drop policy if exists "super_admin_update_profiles" on public.profiles;
create policy "super_admin_update_profiles" on public.profiles
for update to authenticated
using (public.is_super_admin(auth.uid()))
with check (public.is_super_admin(auth.uid()));

-- ---------- ADMIN AUDIT LOG HELPER ----------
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

-- ---------- SERVER-SIDE IDEMPOTENT PAYMENT FULFILLMENT RPC ----------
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

-- ---------- ADMIN MANUAL PAYMENT APPROVAL RPC (OPTIONAL BEFORE GATEWAY) ----------
create or replace function public.admin_approve_order_rpc(_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_order public.orders%rowtype;
  v_res jsonb;
begin
  if v_uid is null or not public.is_admin_or_higher(v_uid) then
    raise exception 'Only admins may approve payments manually';
  end if;

  select * into v_order from public.orders where id = _order_id;
  if not found then
    raise exception 'Order not found';
  end if;

  v_res := public.fulfill_verified_payment(
    _order_id,
    'manual_admin',
    'ADMIN-' || v_order.order_number,
    'evt_admin_' || v_order.order_number,
    v_order.total_amount,
    jsonb_build_object('approved_by', v_uid, 'approved_at', now())
  );

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, metadata)
  values (
    v_uid,
    'ADMIN_APPROVE_PAYMENT',
    'orders',
    _order_id,
    jsonb_build_object('order_number', v_order.order_number, 'amount', v_order.total_amount)
  );

  return v_res;
end;
$$;

grant execute on function public.admin_approve_order_rpc(uuid) to authenticated;

-- ---------- SERVER-SIDE CHECKOUT ORDER RPC (ANTI PRICE TAMPERING) ----------
create or replace function public.create_checkout_order_rpc(
  _product_id uuid,
  _child_id uuid default null,
  _related_result_id uuid default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_product public.products%rowtype;
  v_order public.orders%rowtype;
  v_order_number text;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select * into v_product
  from public.products
  where id = _product_id and is_published = true and is_active = true;

  if not found then
    raise exception 'Product not found or inactive';
  end if;

  if _child_id is not null and not public.owns_child(_child_id, v_uid) then
    raise exception 'Invalid child ownership';
  end if;

  v_order_number := 'ORD-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.orders (
    parent_id, child_id, order_number, status,
    subtotal_amount, discount_amount, total_amount, currency
  ) values (
    v_uid, _child_id, v_order_number, 'pending',
    v_product.price_amount, 0, v_product.price_amount, v_product.currency
  )
  returning * into v_order;

  insert into public.order_items (
    order_id, product_id, item_name_snapshot, product_type_snapshot,
    quantity, unit_price_amount, total_price_amount, related_result_id
  ) values (
    v_order.id, v_product.id, v_product.title, v_product.product_type,
    1, v_product.price_amount, v_product.price_amount, _related_result_id
  );

  return v_order;
end;
$$;

grant execute on function public.create_checkout_order_rpc(uuid, uuid, uuid) to authenticated;

-- ---------- SERVER-SIDE IDEMPOTENT ASSESSMENT SUBMIT & SCORING RPC ----------
create or replace function public.submit_assessment_rpc(_attempt_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_attempt public.assessment_attempts%rowtype;
  v_existing_result_id uuid;
  v_missing_count int;
  v_result_id uuid;
  v_dim record;
  v_raw_sum numeric;
  v_ans_count int;
  v_norm numeric;
  v_interp_code text;
  v_interp_text text;
  v_top_dim_name text := null;
  v_top_dim_score numeric := -1;
  v_needs_support boolean := false;
  v_age_label text;
  v_summary_title text;
  v_highlights jsonb := '[]'::jsonb;
  v_idx int := 0;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select * into v_attempt
  from public.assessment_attempts
  where id = _attempt_id and parent_id = v_uid
  for update;

  if not found then
    raise exception 'Assessment attempt not found';
  end if;

  -- Idempotency check
  select id into v_existing_result_id
  from public.assessment_results
  where attempt_id = _attempt_id;

  if found then
    return v_existing_result_id;
  end if;

  -- Required questions validation
  select count(*) into v_missing_count
  from public.questions q
  where q.questionnaire_version_id = v_attempt.questionnaire_version_id
    and q.is_active = true
    and q.is_required = true
    and not exists (
      select 1 from public.assessment_answers a
      where a.attempt_id = _attempt_id and a.question_id = q.id
    );

  if v_missing_count > 0 then
    raise exception 'Masih ada % pertanyaan wajib yang belum dijawab.', v_missing_count;
  end if;

  v_age_label := case
    when v_attempt.age_months_snapshot > 0
      then v_attempt.age_years_snapshot || ' tahun ' || v_attempt.age_months_snapshot || ' bulan'
    else v_attempt.age_years_snapshot || ' tahun'
  end;

  insert into public.assessment_results (
    attempt_id, parent_id, child_id, summary_title,
    free_summary, premium_report, scoring_version
  ) values (
    v_attempt.id, v_attempt.parent_id, v_attempt.child_id,
    'Ringkasan Observasi ' || v_attempt.child_name_snapshot,
    '{}'::jsonb, '{}'::jsonb, 'v1.0-draft'
  )
  returning id into v_result_id;

  for v_dim in
    select * from public.assessment_dimensions
    where questionnaire_version_id = v_attempt.questionnaire_version_id
    order by display_order
  loop
    v_idx := v_idx + 1;
    select
      coalesce(sum(case when q.reverse_scored then 6 - a.numeric_value else a.numeric_value end), 0),
      count(a.id)
    into v_raw_sum, v_ans_count
    from public.questions q
    left join public.assessment_answers a
      on a.question_id = q.id and a.attempt_id = _attempt_id
    where q.dimension_id = v_dim.id and q.is_active = true and a.numeric_value is not null;

    v_norm := case when v_ans_count > 0 then round((v_raw_sum / (v_ans_count * 5.0)) * 100) else 0 end;

    if v_norm >= 75 then
      v_interp_code := 'strong';
      v_interp_text := 'Area ini terlihat menonjol dalam pengamatan harian Anda. Manfaatkan kekuatan ini sebagai jembatan aktivitas belajar sehari-hari.';
    elsif v_norm < 50 then
      v_interp_code := 'needs_support';
      v_interp_text := 'Area ini dapat memperoleh manfaat dari pendampingan bertahap di rumah. Bila dirasa mengganggu keseharian anak, pertimbangkan berdiskusi dengan tenaga profesional.';
      v_needs_support := true;
    else
      v_interp_code := 'balanced';
      v_interp_text := 'Area ini berkembang cukup seimbang sesuai pengamatan saat ini. Rutinitas yang konsisten akan membantu anak terus bertumbuh.';
    end if;

    if v_norm > v_top_dim_score then
      v_top_dim_score := v_norm;
      v_top_dim_name := v_dim.name;
    end if;

    insert into public.result_dimensions (
      result_id, dimension_code, dimension_name,
      raw_score, normalized_score, interpretation_code, interpretation_text,
      is_visible_in_free_report
    ) values (
      v_result_id, v_dim.code, v_dim.name,
      v_raw_sum, v_norm, v_interp_code, v_interp_text,
      v_idx <= 2
    );

    if v_idx <= 2 then
      v_highlights := v_highlights || jsonb_build_array(jsonb_build_object(
        'dimension_code', v_dim.code,
        'dimension_name', v_dim.name,
        'summary', v_interp_text
      ));
    end if;
  end loop;

  v_summary_title := case
    when v_top_dim_name is not null
      then 'Profil Observasi ' || v_attempt.child_name_snapshot || ': Menonjol di ' || v_top_dim_name
    else 'Ringkasan Observasi ' || v_attempt.child_name_snapshot
  end;

  update public.assessment_results
  set
    summary_title = v_summary_title,
    free_summary = jsonb_build_object(
      'headline', v_summary_title,
      'overview', 'Berdasarkan pengamatan Anda terhadap ' || v_attempt.child_name_snapshot || ' (' || v_age_label || '), terlihat pola kebiasaan dan preferensi belajar yang unik.',
      'age_label', v_age_label,
      'questionnaire_label', case when v_attempt.questionnaire_code_snapshot = 'MODEL_A_1_5' then 'Model A (Usia 1â€“5 Tahun)' else 'Model B (Usia 6â€“12 Tahun)' end,
      'highlights', v_highlights,
      'starter_tips', jsonb_build_array(
        'Luangkan 15 menit setiap hari untuk berinteraksi penuh perhatian bersama anak tanpa distraksi gawai.',
        'Gunakan pujian yang menghargai usaha anak agar rasa percaya dirinya bertumbuh alami.',
        'Berikan pengingat transisi 5 menit sebelum berpindah aktivitas agar anak lebih siap.'
      )
    ),
    premium_report = jsonb_build_object(
      'questionnaire_version_id', v_attempt.questionnaire_version_id,
      'questionnaire_title', v_attempt.questionnaire_code_snapshot,
      'learning_strategies', jsonb_build_array(
        'Gabungkan aktivitas visual dan praktik langsung saat mendampingi belajar.',
        'Bagi sesi belajar menjadi blok singkat 15â€“20 menit diselingi jeda istirahat.'
      ),
      'daily_routines', jsonb_build_array(
        'Susun jadwal visual sederhana agar anak memahami urutan kegiatan harian.',
        'Jaga konsistensi jam tidur dan bangun untuk mendukung regulasi emosi.'
      ),
      'home_activities', jsonb_build_array(
        'Permainan eksplorasi atau papan permainan keluarga untuk melatih giliran dan fokus.',
        'Membaca bersama secara interaktif dengan pertanyaan terbuka.'
      ),
      'professional_note', case
        when v_needs_support then 'Beberapa dimensi menunjukkan area yang dapat memperoleh manfaat dari dukungan tambahan. Pertimbangkan berdiskusi dengan tenaga profesional tumbuh kembang bila dirasa perlu.'
        else null
      end
    )
  where id = v_result_id;

  update public.assessment_attempts
  set status = 'scored', submitted_at = now(), scored_at = now()
  where id = _attempt_id;

  return v_result_id;
end;
$$;

grant execute on function public.submit_assessment_rpc(uuid) to authenticated;

-- ---------- INITIAL PUBLIC FAQ SEED ----------
insert into public.cms_contents (slug, content_type, title, body, category, display_order, is_published)
values
  ('apakah-ini-diagnosis-medis', 'faq', 'Apakah hasil asesmen ini merupakan diagnosis medis atau psikologis?', 'Tidak. Seluruh hasil pada platform ini bersifat edukatif berdasarkan observasi orang tua, bukan diagnosis medis, psikologis, ADHD, autisme, atau penilaian klinis.', 'Umum', 1, true),
  ('bagaimana-pemilihan-model-kuesioner', 'faq', 'Bagaimana sistem memilih Model A atau Model B untuk anak saya?', 'Sistem menghitung umur anak secara otomatis dari tanggal lahir. Anak usia 1â€“5 tahun diarahkan ke Model A, dan usia 6â€“12 tahun diarahkan ke Model B.', 'Asesmen', 2, true),
  ('apakah-jawaban-tersimpan-otomatis', 'faq', 'Apakah saya harus menyelesaikan kuesioner sekaligus?', 'Tidak harus. Setiap jawaban tersimpan otomatis sebagai draft sehingga dapat dilanjutkan kapan saja.', 'Asesmen', 3, true),
  ('keamanan-data-anak', 'faq', 'Bagaimana privasi dan keamanan data anak saya dijaga?', 'Kami hanya meminta nama panggilan dan tanggal lahir. Data dilindungi Row Level Security (RLS) sehingga hanya akun orang tua pemiliknya yang dapat mengakses.', 'Privasi', 4, true)
on conflict (slug) do nothing;

-- ---------- INITIAL COMPANY-OWNED DIGITAL PRODUCTS ----------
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
    49000, 'IDR', 1, 12,
    array['laporan', 'premium', 'profil-belajar'],
    true, true
  ),
  (
    'paket-lengkap-laporan-edukasi',
    'Paket Lengkap: Laporan Premium + Modul Edukasi Digital',
    'Hemat! Dapatkan Laporan Lengkap Profil Observasi sekaligus paket E-Book & Worksheet sesuai usia anak.',
    'Paket bundling paling lengkap untuk orang tua: membuka Laporan Lengkap hasil observasi anak beserta koleksi E-Book rutinitas & Worksheet latihan fokus belajar di rumah.',
    'digital_bundle',
    99000, 'IDR', 1, 12,
    array['paket-lengkap', 'bundle', 'laporan', 'ebook', 'worksheet'],
    true, true
  ),
  (
    'ebook-rutinitas-tenang-balita',
    'E-Book: Panduan Rutinitas Tenang & Bermain Sensorik (1â€“5 Tahun)',
    '40+ ide permainan sensorik di rumah dan panduan rutinitas tidur & makan yang ramah anak.',
    'Disusun untuk membantu orang tua anak usia 1â€“5 tahun membangun rutinitas harian yang terprediksi, menstimulasi pra-literasi, dan mendukung eksplorasi bermain dengan bahan sederhana di rumah.',
    'ebook',
    79000, 'IDR', 1, 5,
    array['balita', 'rutinitas', 'sensorik', 'pra-literasi'],
    true, true
  ),
  (
    'worksheet-fokus-belajar-mandiri',
    'Paket Worksheet: Latihan Fokus & Strategi Belajar Mandiri (6â€“12 Tahun)',
    '60 lembar aktivitas cetak untuk melatih fokus mengerjakan tugas, manajemen waktu, dan gaya belajar VARK.',
    'Modul cetak interaktif bagi anak usia sekolah dasar untuk mengenali cara belajar favorit mereka (Visual, Auditori, Baca-Tulis, Kinestetik) serta membangun kebiasaan belajar tanpa drama.',
    'worksheet',
    79000, 'IDR', 6, 12,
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
on conflict (slug) do update set
  title = excluded.title,
  short_description = excluded.short_description,
  description = excluded.description,
  price_amount = excluded.price_amount,
  is_published = excluded.is_published,
  is_active = excluded.is_active;

-- ---------- NOTES FOR IMPLEMENTERS ----------
-- 1. Publish a questionnaire version only after questions/options/scoring are reviewed.
-- 2. Compute age in trusted application logic; store snapshot in assessment_attempts.
-- 3. Enforce question/option belongs to the attempt's questionnaire version in server logic.
-- 4. Implement scoring and result creation in a server-side Edge Function/RPC with
--    strict authorization and idempotency.
-- 5. Payment webhook must verify provider signature and amount, then atomically update
--    payments/orders and insert entitlements.
-- 6. Consider adding a dedicated server-side checkout function before production.
-- 7. Never expose service_role key in React client.

-- ============================================================
-- 002_upgrade_question_bank_100.sql
-- Upgrade Question Bank: 50 Model A (1-5 thn) + 50 Model B (6-12 thn)
-- Total: 100 active questions, 16 dimensions, 500 Likert options
-- Idempotent: aman dijalankan berulang kali.
-- ============================================================

do $$
declare
  v_ver_a uuid;
  v_ver_b uuid;
  v_dim_id uuid;
  v_q_id uuid;
begin
  select v.id into v_ver_a from public.questionnaire_versions v join public.questionnaire_templates t on t.id = v.template_id where t.code = 'MODEL_A_1_5' and v.version_number = 1;
  select v.id into v_ver_b from public.questionnaire_versions v join public.questionnaire_templates t on t.id = v.template_id where t.code = 'MODEL_B_6_12' and v.version_number = 1;

  if v_ver_a is null or v_ver_b is null then
    raise exception 'Template/version v1 untuk MODEL_A_1_5 atau MODEL_B_6_12 belum ditemukan.';
  end if;

  -- 1. Upsert 16 Dimensions (8 Model A + 8 Model B)
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_a, 'SLEEP_EAT', 'Pola Tidur, Makan & Kebiasaan Harian', 'Keteraturan jadwal istirahat, waktu makan, dan rutinitas dasar sehari-hari.', 1)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_a, 'PLAY_EXPLORE', 'Eksplorasi & Kemampuan Bermain', 'Rasa ingin tahu, kreativitas bermain, dan keterlibatan dalam permainan imajinatif.', 2)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_a, 'PRE_LITERACY', 'Bahasa, Komunikasi & Pra-Literasi', 'Ketertarikan pada buku bergambar, cerita, lagu, kosakata, dan komunikasi dua arah.', 3)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_a, 'SENSORY_COMM', 'Pemrosesan Sensorik & Komunikasi Dini', 'Respons terhadap rangsangan suara, tekstur, cahaya, dan cara menyampaikan kebutuhan.', 4)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_a, 'BEHAVIOR_STAGE', 'Temperamen & Regulasi Emosi (Thomas & Chess)', 'Adaptasi terhadap hal baru, intensitas reaksi emosi, dan ketenangan saat transisi harian.', 5)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_a, 'COGNITIVE_EARLY', 'Perkembangan Kognitif Dini', 'Pemahaman sebab-akibat sederhana, pengenalan bentuk/warna, dan pemecahan masalah awal.', 6)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_a, 'MOTOR_EARLY', 'Perkembangan Motorik Kasar & Halus', 'Keseimbangan tubuh, koordinasi tangan-mata, dan keterampilan memegang benda kecil.', 7)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_a, 'SOCIAL_INDEP', 'Sosial-Emosional & Kemandirian Dini', 'Interaksi dengan orang sekitar, empati awal, dan kemandirian sederhana sehari-hari.', 8)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_b, 'SCHOOL_ADAPT', 'Adaptasi Sekolah & Kemandirian', 'Kenyamanan mengikuti aturan kelas, rutinitas pagi, dan tanggung jawab perlengkapan sekolah.', 1)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_b, 'VARK_LEARN', 'Preferensi Aktivitas Belajar (VARK)', 'Kecenderungan aktivitas belajar melalui Visual, Auditory, Read/Write, dan Kinesthetic.', 2)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_b, 'TASK_FOCUS', 'Fokus, Perhatian & Regulasi Diri', 'Kemampuan memulai, menjaga konsentrasi, dan menyelesaikan tugas/PR secara bertahap.', 3)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_b, 'SOCIAL_PEER', 'Sosial-Emosional & Teman Sebaya', 'Interaksi dengan teman sebaya, kerja sama, empati, dan penyelesaian perbedaan pendapat.', 4)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_b, 'TEMPERAMENT_SENSORY', 'Temperamen (Thomas & Chess) & Sensorik', 'Ketenangan menghadapi lingkungan ramai, perubahan jadwal mendadak, dan regulasi emosi.', 5)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_b, 'COGNITIVE_PROBLEM', 'Kognitif & Pemecahan Masalah', 'Kemampuan berpikir logis, menghubungkan ide, dan mencari solusi saat menghadapi kesulitan.', 6)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_b, 'LITERACY_NUMERACY', 'Literasi, Numerasi & Kreativitas', 'Minat membaca, menulis, berhitung dalam keseharian, serta mengekspresikan ide kreatif.', 7)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;
  insert into public.assessment_dimensions (questionnaire_version_id, code, name, description, display_order)
  values (v_ver_b, 'NEURO_OBSERVATION', 'Pengamatan Karakteristik Perkembangan Saraf (Non-Diagnostik)', 'Observasi edukatif terhadap pola perhatian, impulsivitas, dan kebutuhan dukungan belajar.', 8)
  on conflict (questionnaire_version_id, code) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order;

  -- 2. Upsert 100 Questions & 500 Likert-5 Options
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SLEEP_EAT';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A01', 'Anak memiliki jam tidur malam yang relatif teratur setiap hari.', 'Amati kebiasaan dalam 2â€“4 minggu terakhir.', 'likert_5', true, false, 1, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SLEEP_EAT';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A02', 'Waktu makan terasa cukup tenang dan anak mau mencoba variasi tekstur makanan secara bertahap.', 'Tidak harus langsung menyukai semua makanan baru.', 'likert_5', true, false, 2, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SLEEP_EAT';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A11', 'Anak menunjukkan rasa lapar atau kenyang dengan cara yang mudah dipahami orang tua.', 'Misalnya menunjuk makanan, menggeleng, atau mengatakan sudah cukup.', 'likert_5', true, false, 3, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SLEEP_EAT';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A12', 'Anak dapat tidur siang atau beristirahat sesuai kebutuhan usianya tanpa kelelahan berlebih.', 'Amati apakah anak tampak segar setelah beristirahat.', 'likert_5', true, false, 4, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SLEEP_EAT';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A13', 'Anak sering terbangun di malam hari dan membutuhkan waktu lama untuk kembali tidur.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored).', 'likert_5', true, true, 5, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SLEEP_EAT';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A14', 'Anak mau duduk dengan nyaman di kursi atau tempat makan selama waktu makan berlangsung.', 'Sesuaikan durasi duduk dengan usia anak (misalnya 10â€“15 menit).', 'likert_5', true, false, 6, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PLAY_EXPLORE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A03', 'Anak senang mengeksplorasi mainan atau benda sehari-hari dengan cara yang beragam.', 'Contoh: menumpuk balok, bermain peran, atau mencocokkan bentuk.', 'likert_5', true, false, 7, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PLAY_EXPLORE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A04', 'Anak menikmati aktivitas bergerak aktif seperti berjalan, memanjat aman, atau menari.', 'Sesuaikan dengan tahap usia anak saat ini.', 'likert_5', true, false, 8, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PLAY_EXPLORE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A15', 'Anak mulai memainkan permainan pura-pura (pretend play), seperti memasak atau merawat boneka.', 'Permainan imajinatif membantu perkembangan sosial dan bahasa.', 'likert_5', true, false, 9, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PLAY_EXPLORE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A16', 'Anak menunjukkan rasa ingin tahu dengan mengamati atau menanyakan benda baru di sekitarnya.', 'Misalnya menunjuk serangga, tanaman, atau suara kendaraan.', 'likert_5', true, false, 10, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PLAY_EXPLORE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A17', 'Anak dapat bermain mandiri dengan mainan pilihannya selama beberapa menit tanpa terus-menerus dipandu.', 'Durasi mandiri bervariasi sesuai usia (3â€“15 menit).', 'likert_5', true, false, 11, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PLAY_EXPLORE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A18', 'Anak cepat merasa bosan atau meninggalkan mainan hanya dalam hitungan detik tanpa mengeksplorasinya.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored).', 'likert_5', true, true, 12, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PRE_LITERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A05', 'Anak menunjukkan minat saat dibacakan buku bergambar atau diajak menyanyi bersama.', 'Termasuk menunjuk gambar atau menirukan bunyi.', 'likert_5', true, false, 13, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PRE_LITERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A06', 'Anak antusias menirukan kata baru, bunyi, atau coretan sederhana dengan krayon.', 'Amati respons alami saat bermain bersama.', 'likert_5', true, false, 14, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PRE_LITERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A19', 'Anak menoleh atau merespons ketika namanya dipanggil dari jarak dekat.', 'Amati saat anak tidak sedang terlalu asyik dengan layar.', 'likert_5', true, false, 15, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PRE_LITERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A20', 'Anak dapat memahami instruksi sederhana satu atau dua langkah dalam kegiatan harian.', 'Contoh: "Ambil bola lalu taruh di keranjang."', 'likert_5', true, false, 16, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PRE_LITERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A21', 'Anak senang menunjuk gambar di buku dan meminta orang tua menyebutkan namanya.', 'Menunjukkan ketertarikan awal pada kosakata.', 'likert_5', true, false, 17, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PRE_LITERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A22', 'Anak menggunakan kata atau kalimat pendek sesuai tahap usianya untuk bercerita tentang hal yang dilihatnya.', 'Untuk usia 1â€“2 tahun bisa berupa gabungan gestur dan kata tunggal.', 'likert_5', true, false, 18, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'PRE_LITERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A23', 'Anak mengenali beberapa simbol, huruf, atau gambar yang sering ia lihat di lingkungan sekitar.', 'Misalnya logo makanan favorit, rambu, atau huruf awal namanya.', 'likert_5', true, false, 19, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SENSORY_COMM';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A07', 'Anak dapat menyampaikan keinginannya melalui gestur, ekspresi, atau kata-kata yang dipahami keluarga.', 'Misalnya menunjuk, menarik tangan, atau mengucapkan kata sederhana.', 'likert_5', true, false, 20, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SENSORY_COMM';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A08', 'Anak sering tampak sangat tidak nyaman terhadap suara sehari-hari atau tekstur pakaian tertentu.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored) untuk melihat kenyamanan sensorik.', 'likert_5', true, true, 21, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SENSORY_COMM';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A24', 'Anak menikmati bermain dengan berbagai tekstur aman seperti air, pasir, atau adonan mainan.', 'Amati kenyamanan anak menyentuh bahan yang berbeda.', 'likert_5', true, false, 22, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SENSORY_COMM';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A25', 'Anak melakukan kontak mata yang hangat saat berinteraksi atau bermain bersama orang tua.', 'Kontak mata alami saat bercakap atau bernyanyi bersama.', 'likert_5', true, false, 23, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SENSORY_COMM';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A26', 'Anak mudah terganggu atau menutup telinga saat mendengar suara rumah tangga biasa seperti blender atau pengering rambut.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored).', 'likert_5', true, true, 24, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SENSORY_COMM';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A27', 'Anak meniru ekspresi wajah atau gerakan tangan orang tua saat bermain bersama.', 'Contoh: tepuk tangan, melambaikan tangan, atau tersenyum balik.', 'likert_5', true, false, 25, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'BEHAVIOR_STAGE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A09', 'Dengan pengingat lembut, anak dapat berpindah dari waktu bermain ke rutinitas berikutnya.', 'Misalnya saat diminta mandi, makan, atau merapikan mainan.', 'likert_5', true, false, 26, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'BEHAVIOR_STAGE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A10', 'Anak mudah merasa tenang kembali ketika didampingi orang tua saat sedang kesal.', 'Amati apakah pelukan atau suara tenang membantu anak pulih.', 'likert_5', true, false, 27, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'BEHAVIOR_STAGE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A28', 'Anak umumnya bersemangat atau penasaran ketika diajak ke tempat baru yang aman.', 'Mengamati dimensi pendekatan/penarikan diri (approach-withdrawal) pada temperamen anak.', 'likert_5', true, false, 28, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'BEHAVIOR_STAGE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A29', 'Anak cenderung memiliki suasana hati yang ceria dan ramah dalam keseharian di rumah.', 'Mengamati kualitas suasana hati (mood) secara umum.', 'likert_5', true, false, 29, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'BEHAVIOR_STAGE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A30', 'Anak bereaksi sangat intens (menangis keras atau berteriak lama) bahkan terhadap kekecewaan kecil.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored) untuk intensitas reaksi.', 'likert_5', true, true, 30, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'BEHAVIOR_STAGE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A31', 'Anak dapat beradaptasi dengan perubahan kecil dalam rutinitas harian bila diberi tahu sebelumnya.', 'Contoh: perubahan rute jalan atau jadwal bermain.', 'likert_5', true, false, 31, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'BEHAVIOR_STAGE';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A32', 'Anak mau mencoba menyelesaikan aktivitas sederhana hingga selesai sebelum beralih ke hal lain.', 'Mengamati ketekunan (persistence) sesuai tahap usia.', 'likert_5', true, false, 32, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'COGNITIVE_EARLY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A33', 'Anak memahami hubungan sebab-akibat sederhana, misalnya menekan tombol agar mainan berbunyi.', 'Amati saat anak mencoba mengulang aksi untuk melihat hasilnya.', 'likert_5', true, false, 33, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'COGNITIVE_EARLY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A34', 'Anak dapat mengelompokkan benda berdasarkan kesamaan warna, ukuran, atau bentuk.', 'Sesuaikan kompleksitas dengan usia anak.', 'likert_5', true, false, 34, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'COGNITIVE_EARLY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A35', 'Anak mencari mainan yang disembunyikan atau jatuh di balik benda lain.', 'Menunjukkan pemahaman bahwa benda tetap ada meski tidak terlihat.', 'likert_5', true, false, 35, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'COGNITIVE_EARLY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A36', 'Anak mencoba cara berbeda jika cara pertama untuk membuka wadah atau memasang puzzle belum berhasil.', 'Menunjukkan kemampuan pemecahan masalah awal.', 'likert_5', true, false, 36, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'COGNITIVE_EARLY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A37', 'Anak mulai memahami konsep jumlah sederhana seperti "satu", "dua", atau "banyak".', 'Misalnya saat menghitung camilan atau mainan.', 'likert_5', true, false, 37, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'COGNITIVE_EARLY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A38', 'Anak mengingat letak benda favoritnya di rumah dan dapat mengambilnya sendiri.', 'Menunjukkan perkembangan daya ingat kerja sehari-hari.', 'likert_5', true, false, 38, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'MOTOR_EARLY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A39', 'Anak dapat berjalan, berlari kecil, atau melompat dengan keseimbangan yang sesuai usianya.', 'Amati di area bermain yang aman.', 'likert_5', true, false, 39, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'MOTOR_EARLY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A40', 'Anak dapat menendang atau melempar bola besar ke arah yang dituju.', 'Melatih koordinasi motorik kasar dan mata.', 'likert_5', true, false, 40, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'MOTOR_EARLY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A41', 'Anak mampu mengambil benda kecil (seperti potongan buah atau manik besar) menggunakan ibu jari dan telunjuk.', 'Keterampilan motorik halus (pincer grasp).', 'likert_5', true, false, 41, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'MOTOR_EARLY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A42', 'Anak dapat menumpuk beberapa balok atau memasukkan benda ke dalam wadah berlubang.', 'Melatih koordinasi tangan-mata.', 'likert_5', true, false, 42, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'MOTOR_EARLY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A43', 'Anak mulai terampil memegang krayon, sendok, atau kuas gambar dengan nyaman.', 'Tidak harus sempurna, cukup menunjukkan kontrol jari yang bertumbuh.', 'likert_5', true, false, 43, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'MOTOR_EARLY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A44', 'Anak sering tampak kesulitan menjaga keseimbangan saat berjalan di permukaan rata atau mudah tersandung.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored).', 'likert_5', true, true, 44, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SOCIAL_INDEP';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A45', 'Anak menunjukkan ketertarikan untuk bermain di dekat atau bersama anak lain seusianya.', 'Untuk usia 1â€“2 tahun bisa berupa bermain paralel (berdampingan).', 'likert_5', true, false, 45, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SOCIAL_INDEP';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A46', 'Anak menunjukkan empati sederhana, misalnya menepuk atau mendekati teman/keluarga yang tampak sedih.', 'Tanda awal kesadaran emosi orang lain.', 'likert_5', true, false, 46, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SOCIAL_INDEP';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A47', 'Anak mau mencoba melakukan tugas kemandirian kecil seperti melepas kaus kaki atau mencuci tangan dengan bantuan.', 'Sesuaikan dengan tahap usia anak.', 'likert_5', true, false, 47, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SOCIAL_INDEP';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A48', 'Anak mau diajak merapikan mainan bersama setelah selesai bermain.', 'Dengan ajakan yang menyenangkan dan konsisten.', 'likert_5', true, false, 48, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SOCIAL_INDEP';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A49', 'Anak mau berbagi giliran mainan dengan pendampingan lembut dari orang dewasa.', 'Anak usia dini masih belajar konsep berbagi secara bertahap.', 'likert_5', true, false, 49, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_a and code = 'SOCIAL_INDEP';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_a, v_dim_id, 'A50', 'Anak merasa bangga atau senang ketika berhasil melakukan sesuatu sendiri.', 'Misalnya tersenyum atau menunjukkan hasilnya kepada orang tua.', 'likert_5', true, false, 50, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'SCHOOL_ADAPT';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B01', 'Anak dapat mengikuti rutinitas persiapan sekolah dengan bantuan pengingat ringan.', 'Termasuk bangun pagi, sarapan, dan menyiapkan tas sekolah.', 'likert_5', true, false, 1, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'SCHOOL_ADAPT';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B02', 'Anak menceritakan pengalaman di sekolah dengan perasaan yang relatif nyaman.', 'Tidak harus panjang lebar, cukup menunjukkan keterbukaan.', 'likert_5', true, false, 2, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'SCHOOL_ADAPT';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B11', 'Anak mampu menjaga barang-barang pribadinya (botol minum, kotak pensil, buku) agar tidak sering tertinggal.', 'Mengamati tanggung jawab dan kemandirian barang pribadi.', 'likert_5', true, false, 3, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'SCHOOL_ADAPT';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B12', 'Anak memahami dan mau mengikuti aturan dasar yang berlaku di kelas maupun di rumah.', 'Misalnya antre, mendengarkan saat guru berbicara, atau merapikan meja.', 'likert_5', true, false, 4, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'SCHOOL_ADAPT';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B13', 'Anak berani bertanya atau meminta bantuan kepada guru ketika belum memahami tugas.', 'Menunjukkan kemandirian komunikasi di lingkungan belajar.', 'likert_5', true, false, 5, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'SCHOOL_ADAPT';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B14', 'Anak tampak sangat tertekan atau sering mengeluh sakit perut/kepala setiap kali harus berangkat sekolah.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored).', 'likert_5', true, true, 6, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'VARK_LEARN';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B03', 'Anak lebih cepat memahami materi baru bila disertai gambar, diagram, atau contoh nyata.', 'Indikator preferensi aktivitas belajar Visual.', 'likert_5', true, false, 7, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'VARK_LEARN';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B04', 'Anak senang menjelaskan kembali apa yang dipelajarinya melalui cerita lisan atau praktik langsung.', 'Indikator preferensi aktivitas belajar Auditory & Kinesthetic.', 'likert_5', true, false, 8, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'VARK_LEARN';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B15', 'Anak suka menggunakan stabilo warna-warni, peta pikiran, atau sketsa saat merangkum pelajaran.', 'Indikator preferensi aktivitas belajar Visual.', 'likert_5', true, false, 9, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'VARK_LEARN';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B16', 'Anak mudah mengingat informasi ketika mendengarkan penjelasan lisan, lagu edukatif, atau diskusi bersama.', 'Indikator preferensi aktivitas belajar Auditory.', 'likert_5', true, false, 10, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'VARK_LEARN';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B17', 'Anak senang membaca ulang catatan, buku teks, atau membuat daftar tertulis saat belajar.', 'Indikator preferensi aktivitas belajar Read/Write.', 'likert_5', true, false, 11, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'VARK_LEARN';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B18', 'Anak lebih nyaman memahami konsep baru jika langsung mencoba, menyentuh alat peraga, atau melakukan eksperimen.', 'Indikator preferensi aktivitas belajar Kinesthetic.', 'likert_5', true, false, 12, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'VARK_LEARN';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B19', 'Anak senang menulis cerita pendek, jurnal harian, atau menyalin poin penting dengan kata-katanya sendiri.', 'Indikator preferensi aktivitas belajar Read/Write.', 'likert_5', true, false, 13, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'VARK_LEARN';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B20', 'Anak lebih bersemangat belajar bila melibatkan gerakan tubuh, bermain peran, atau aktivitas luar ruangan.', 'Indikator preferensi aktivitas belajar Kinesthetic.', 'likert_5', true, false, 14, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TASK_FOCUS';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B05', 'Anak mampu menyelesaikan satu bagian tugas/PR sebelum berpindah ke aktivitas lain.', 'Amati dalam durasi belajar 15â€“25 menit.', 'likert_5', true, false, 15, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TASK_FOCUS';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B06', 'Anak sangat mudah teralihkan oleh suara kecil atau benda di sekitar sehingga sulit memulai tugas.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored).', 'likert_5', true, true, 16, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TASK_FOCUS';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B21', 'Anak dapat memulai mengerjakan PR pada waktu yang disepakati tanpa harus diingatkan berulang kali.', 'Mengamati inisiatif dan manajemen waktu awal.', 'likert_5', true, false, 17, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TASK_FOCUS';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B22', 'Anak mau memeriksa kembali pekerjaannya untuk memastikan tidak ada bagian yang terlewat.', 'Melatih ketelitian dan regulasi diri.', 'likert_5', true, false, 18, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TASK_FOCUS';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B23', 'Anak dapat mengikuti instruksi bertahap (misalnya 3 langkah sekaligus) tanpa mudah lupa di tengah jalan.', 'Mengamati daya ingat kerja dan fokus.', 'likert_5', true, false, 19, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TASK_FOCUS';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B24', 'Anak tetap tenang dan tidak langsung menyerah ketika menemui soal atau tugas yang terasa menantang.', 'Mengamati daya juang dan regulasi frustrasi.', 'likert_5', true, false, 20, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TASK_FOCUS';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B25', 'Anak sering terburu-buru mengerjakan tugas sehingga banyak kesalahan kecil karena kurang teliti.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored).', 'likert_5', true, true, 21, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'SOCIAL_PEER';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B07', 'Anak dapat bermain secara bergantian dan bekerja sama dengan teman sebaya.', 'Amati saat bermain di rumah, lingkungan sekitar, atau cerita dari guru.', 'likert_5', true, false, 22, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'SOCIAL_PEER';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B08', 'Ketika terjadi perbedaan pendapat dengan teman, anak mau mendengarkan penjelasan setelah tenang.', 'Fokus pada keterbukaan setelah emosi mereda.', 'likert_5', true, false, 23, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'SOCIAL_PEER';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B26', 'Anak menunjukkan kepedulian ketika melihat teman atau anggota keluarga sedang mengalami kesulitan.', 'Contoh: menawarkan bantuan atau menghibur.', 'likert_5', true, false, 24, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'SOCIAL_PEER';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B27', 'Anak dapat mengungkapkan ketidaksetujuan atau perasaannya dengan kata-kata yang sopan tanpa melukai.', 'Keterampilan komunikasi asertif.', 'likert_5', true, false, 25, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'SOCIAL_PEER';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B28', 'Anak merasa nyaman bekerja dalam kelompok kecil bersama teman-temannya.', 'Misalnya saat mengerjakan tugas kelompok atau bermain tim.', 'likert_5', true, false, 26, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'SOCIAL_PEER';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B29', 'Anak sangat sulit menerima kekalahan dalam permainan sehingga sering memicu pertengkaran.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored).', 'likert_5', true, true, 27, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TEMPERAMENT_SENSORY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B09', 'Anak dapat beradaptasi dengan perubahan jadwal mendadak bila diberi penjelasan singkat.', 'Misalnya perubahan rencana akhir pekan atau jadwal les.', 'likert_5', true, false, 28, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TEMPERAMENT_SENSORY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B10', 'Anak mampu mengenali kapan ia butuh jeda istirahat saat merasa lelah atau kewalahan.', 'Contoh: meminta istirahat sejenak sebelum melanjutkan tugas.', 'likert_5', true, false, 29, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TEMPERAMENT_SENSORY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B30', 'Anak tetap tenang dan dapat mengelola dirinya saat berada di tempat yang cukup ramai.', 'Contoh: pusat perbelanjaan, acara keluarga, atau aula sekolah.', 'likert_5', true, false, 30, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TEMPERAMENT_SENSORY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B31', 'Anak terbuka mencoba aktivitas atau hobi baru meskipun belum pernah melakukannya sebelumnya.', 'Mengamati dimensi pendekatan/penarikan diri (Thomas & Chess).', 'likert_5', true, false, 31, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TEMPERAMENT_SENSORY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B32', 'Anak sering merasa sangat terganggu oleh label baju, suara bising, atau cahaya terang di ruang belajar.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored).', 'likert_5', true, true, 32, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'TEMPERAMENT_SENSORY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B33', 'Setelah mengalami hari yang melelahkan, anak dapat menenangkan diri dengan aktivitas positif favoritnya.', 'Misalnya menggambar, membaca, atau mengobrol dengan orang tua.', 'likert_5', true, false, 33, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'COGNITIVE_PROBLEM';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B34', 'Anak suka mengajukan pertanyaan "mengapa" atau "bagaimana" untuk memahami cara kerja sesuatu.', 'Menunjukkan rasa ingin tahu intelektual.', 'likert_5', true, false, 34, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'COGNITIVE_PROBLEM';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B35', 'Anak dapat membandingkan dua pilihan dan menjelaskan alasan sederhana di balik pilihannya.', 'Melatih penalaran logis dalam keseharian.', 'likert_5', true, false, 35, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'COGNITIVE_PROBLEM';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B36', 'Ketika menghadapi masalah dalam permainan atau tugas, anak mencoba mencari alternatif solusi sendiri terlebih dahulu.', 'Kemampuan pemecahan masalah mandiri.', 'likert_5', true, false, 36, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'COGNITIVE_PROBLEM';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B37', 'Anak dapat menghubungkan pelajaran di sekolah dengan pengalaman nyata yang ia temui sehari-hari.', 'Contoh: menerapkan berhitung saat berbelanja bersama.', 'likert_5', true, false, 37, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'COGNITIVE_PROBLEM';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B38', 'Anak mampu menyusun urutan langkah untuk menyelesaikan proyek kecil atau kerajinan tangan.', 'Melatih kemampuan perencanaan (executive function).', 'likert_5', true, false, 38, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'COGNITIVE_PROBLEM';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B39', 'Anak dapat memahami cerita atau informasi yang cukup panjang lalu menyebutkan inti utamanya.', 'Kemampuan sintesis dan pemahaman.', 'likert_5', true, false, 39, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'LITERACY_NUMERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B40', 'Anak menunjukkan minat membaca buku cerita, komik edukasi, atau artikel anak secara sukarela.', 'Minat literasi di luar tugas wajib sekolah.', 'likert_5', true, false, 40, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'LITERACY_NUMERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B41', 'Anak dapat menuliskan ide atau pengalamannya menjadi beberapa kalimat yang runtut.', 'Sesuaikan panjang tulisan dengan tingkat kelas anak.', 'likert_5', true, false, 41, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'LITERACY_NUMERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B42', 'Anak nyaman menggunakan konsep angka dasar (penjumlahan, pengurangan, waktu, atau uang) dalam kegiatan harian.', 'Misalnya membaca jam atau menghitung kembalian jajan.', 'likert_5', true, false, 42, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'LITERACY_NUMERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B43', 'Anak senang mengekspresikan kreativitasnya melalui gambar, musik, tulisan, atau merakit sesuatu.', 'Mengamati minat dan ekspresi kreatif anak.', 'likert_5', true, false, 43, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'LITERACY_NUMERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B44', 'Anak sering menghindari aktivitas membaca atau berhitung karena merasa cepat lelah atau tidak percaya diri.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored).', 'likert_5', true, true, 44, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'LITERACY_NUMERACY';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B45', 'Anak memiliki satu atau lebih bidang minat khusus yang ingin ia pelajari lebih dalam.', 'Contoh: sains, menggambar, olahraga, atau bahasa.', 'likert_5', true, false, 45, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'NEURO_OBSERVATION';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B46', 'Anak dapat menunggu giliran berbicara dalam percakapan keluarga tanpa sering memotong pembicaraan.', 'Pengamatan regulasi impuls secara edukatif (bukan diagnosis klinis).', 'likert_5', true, false, 46, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'NEURO_OBSERVATION';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B47', 'Anak dapat duduk dengan cukup tenang saat makan bersama atau mendengarkan penjelasan singkat.', 'Sesuaikan dengan durasi wajar anak usia sekolah dasar.', 'likert_5', true, false, 47, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'NEURO_OBSERVATION';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B48', 'Anak mudah memahami maksud tersirat atau candaan sederhana dalam percakapan sehari-hari.', 'Mengamati komunikasi sosial pragmatis secara umum.', 'likert_5', true, false, 48, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'NEURO_OBSERVATION';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B49', 'Anak sering tampak sangat gelisah atau harus terus menggerakkan tangan/kaki hingga mengganggu aktivitas belajarnya.', 'Pertanyaan ini menggunakan skor terbalik (reverse scored). Bersifat observasi edukatif.', 'likert_5', true, true, 49, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  select id into v_dim_id from public.assessment_dimensions where questionnaire_version_id = v_ver_b and code = 'NEURO_OBSERVATION';
  insert into public.questions (questionnaire_version_id, dimension_id, question_code, prompt, help_text, input_type, is_required, reverse_scored, display_order, is_active)
  values (v_ver_b, v_dim_id, 'B50', 'Anak mampu menata kembali perlengkapan belajarnya setelah selesai digunakan dengan pengingat minimal.', 'Mengamati keterampilan organisasi harian anak.', 'likert_5', true, false, 50, true)
  on conflict (questionnaire_version_id, question_code) do update set dimension_id = excluded.dimension_id, prompt = excluded.prompt, help_text = excluded.help_text, reverse_scored = excluded.reverse_scored, display_order = excluded.display_order, is_active = true
  returning id into v_q_id;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '1', 'Sangat Tidak Sesuai', 1, 1) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '2', 'Tidak Sesuai', 2, 2) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '3', 'Netral / Kadang-kadang', 3, 3) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '4', 'Sesuai', 4, 4) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;
  insert into public.question_options (question_id, option_code, label, numeric_value, display_order) values (v_q_id, '5', 'Sangat Sesuai', 5, 5) on conflict (question_id, option_code) do update set label = excluded.label, numeric_value = excluded.numeric_value, display_order = excluded.display_order;

  -- 3. Publish v1 versions and update estimated minutes
  update public.questionnaire_versions set status = 'published', published_at = coalesce(published_at, now()), estimated_minutes = 15 where id = v_ver_a;
  update public.questionnaire_versions set status = 'published', published_at = coalesce(published_at, now()), estimated_minutes = 18 where id = v_ver_b;
end $$;
