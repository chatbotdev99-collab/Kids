# TumbuhKecil — Platform Asesmen Anak, Profil Belajar & Produk Edukasi (MVP)

Implementasi MVP berdasarkan `PRD_platform_asesmen_anak.md` dan skema PostgreSQL `001_initial_schema.sql`.

## Fitur Utama

- **Website Publik**: Landing page (`/`), Tentang Asesmen (`/tentang-asesmen`), Katalog Produk (`/produk`, `/produk/:slug`), FAQ (`/faq`), Kebijakan Privasi (`/privacy`), Syarat Penggunaan (`/terms`), Auth (`/login`, `/register`, `/forgot-password`).
- **Area Orang Tua (`/app/*`)**:
  - Persetujuan privasi & pemrosesan data anak (`consents`).
  - Manajemen banyak profil anak dengan perhitungan umur otomatis (tahun & bulan) dan pemilihan jalur kuesioner:
    - **Model A**: Usia 1–5 tahun (tepat 1 thn s.d. sebelum 6 thn).
    - **Model B**: Usia 6–12 tahun (tepat 6 thn s.d. sebelum 13 thn).
    - Di luar rentang: diblokir agar tidak membuat attempt.
  - Kuesioner bertahap dengan progress bar, navigator nomor soal, autosave ("Tersimpan"), pemulihan draft, validasi pertanyaan wajib, konfirmasi kirim, dan submit idempotent.
  - Snapshot hasil gratis (non-diagnostik) + Premium Gate.
  - Laporan Lengkap Premium (`/app/reports/:resultId`) dengan grafik skor dimensi, interpretasi ramah non-diagnostik, strategi belajar, ide rutinitas, dan cetak/simpan PDF.
  - Katalog produk digital perusahaan, checkout order (`pending`), verifikasi pembayaran via webhook idempotent -> pemberian entitlement 1x, riwayat pesanan, dan ekspor data JSON.
- **Area Admin (`/admin/*`)**:
  - Ringkasan metrik, manajemen versi kuesioner (draft/publish/arsip + kloning), bank pertanyaan (`reverse_scored`, arsip tanpa hapus permanen), aturan skoring, pustaka rekomendasi, produk edukasi, pesanan, konten/FAQ, manajemen pengguna & role (khusus Super Admin), dan Audit Logs.

## Cara Menjalankan

```bash
npm install
npm run dev
```

### Mode Demo Lokal (Default jika `.env` belum diisi)
- Aplikasi langsung berjalan penuh menggunakan penyimpanan lokal (`localStorage`).
- Tersedia tombol pindah peran cepat di bar atas: **Orang Tua**, **Admin**, dan **Super Admin**.
- Pada halaman Checkout (`/app/checkout/:orderId`), tersedia tombol **Simulasikan Webhook Pembayaran Valid (Server-side)** untuk menguji verifikasi pembayaran dan idempotency entitlement.

### Mode Produksi (Supabase)
1. Salin `.env.example` menjadi `.env` lalu isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
2. Jalankan migrasi SQL secara berurutan di Supabase SQL Editor:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rpc_and_draft_seed.sql`
3. Deploy Supabase Edge Functions:
   - `supabase/functions/submit-assessment`
   - `supabase/functions/create-checkout`
   - `supabase/functions/payment-webhook` (set secret `PAYMENT_WEBHOOK_SECRET` di Supabase Secrets).

## Pengujian & Build

```bash
npm test
npm run build
```
