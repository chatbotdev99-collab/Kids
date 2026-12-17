# PRODUCT REQUIREMENTS DOCUMENT (PRD)
## Platform Asesmen Anak, Profil Belajar, dan Rekomendasi Produk Edukasi

**Versi:** 1.0  
**Status:** Draft kebutuhan produk untuk desain dan pengembangan MVP  
**Stack:** React + TypeScript (TSX), Supabase (PostgreSQL, Auth, Storage, RLS)  
**Pengguna utama:** Orang tua/wali anak usia 1–12 tahun  
**Nama produk:** Belum ditentukan

---

## 1. Ringkasan Produk

Platform web/app yang membantu orang tua mengisi asesmen berbasis observasi terhadap anak, memperoleh ringkasan profil dan rekomendasi awal, lalu mengakses laporan lengkap berbayar serta produk edukasi milik perusahaan.

Platform hanya satu aplikasi dengan dua jalur kuesioner berdasarkan usia anak:
- Model A: usia 1–5 tahun.
- Model B: usia 6–12 tahun.

Orang tua membuat akun, memasukkan profil dan tanggal lahir anak, kemudian sistem menghitung usia dan menentukan model kuesioner. Setelah seluruh pertanyaan dijawab, sistem menghitung hasil, menampilkan laporan dasar gratis, dan menawarkan laporan lengkap/paket edukasi berbayar.

**Batas penting:** hasil merupakan informasi edukatif berbasis jawaban orang tua, bukan diagnosis medis, psikologis, ADHD, autisme, giftedness, atau penilaian klinis. Kuesioner, rumus skor, batas interpretasi, dan bahasa hasil wajib ditinjau tenaga profesional sebelum digunakan secara publik.

## 2. Tujuan Produk

1. Memudahkan orang tua melakukan observasi terstruktur terhadap kebiasaan, temperamen, preferensi belajar, dan kebutuhan dukungan anak.
2. Menghasilkan ringkasan yang mudah dipahami dan rekomendasi aktivitas belajar/pola rutinitas yang relevan.
3. Menyediakan laporan dasar gratis sebagai pengenalan manfaat platform.
4. Menjual laporan premium dan produk edukasi digital milik perusahaan melalui platform.
5. Menyediakan dashboard bagi admin untuk mengelola kuesioner, produk, transaksi, dan konten rekomendasi.

## 3. Ruang Lingkup MVP

### Termasuk MVP
- Registrasi, login, logout, reset password.
- Profil orang tua/wali.
- Tambah dan kelola beberapa profil anak.
- Input nama panggilan, tanggal lahir, jenis kelamin (opsional), dan informasi seperlunya.
- Perhitungan umur otomatis berdasarkan tanggal lahir.
- Pemilihan Model A atau Model B berdasarkan usia.
- Kuesioner bertahap, progress, simpan draft, validasi jawaban.
- Submit asesmen dan penyimpanan jawaban.
- Perhitungan skor per dimensi berdasarkan konfigurasi versi kuesioner.
- Dashboard hasil gratis.
- Laporan premium dengan status terkunci sampai pembayaran tervalidasi.
- Katalog produk edukasi milik perusahaan.
- Checkout dan pencatatan transaksi.
- Halaman riwayat asesmen, laporan, dan pembelian.
- Admin dashboard untuk mengelola konten, pertanyaan, produk, dan transaksi.
- Supabase Row Level Security (RLS).

### Tidak termasuk MVP
- Diagnosis atau keputusan klinis otomatis.
- Konsultasi profesional/video call.
- Marketplace produk pihak ketiga.
- Pengiriman dan inventaris produk fisik.
- Aplikasi native Android/iOS.
- AI yang membuat kesimpulan klinis secara otomatis.
- Integrasi payment gateway tertentu sebelum penyedia diputuskan.

## 4. Peran Pengguna dan Hak Akses

| Peran | Hak akses |
|---|---|
| Guest | Melihat landing page, penjelasan layanan, katalog publik, FAQ |
| Parent | Mengelola profil sendiri dan anak, mengisi asesmen, melihat hasil miliknya, membeli laporan/produk |
| Admin | Mengelola pertanyaan, versi kuesioner, rekomendasi, produk, konten, dan pesanan |
| Super Admin | Seluruh akses admin, mengelola role admin dan konfigurasi sistem |

Admin tidak otomatis berhak membaca seluruh jawaban sensitif anak. Akses ke jawaban mentah harus dibatasi, dicatat, dan hanya diberikan bila memang dibutuhkan untuk operasional yang sah.

## 5. Alur Utama Pengguna

### 5.1 Alur dari awal sampai selesai
1. Pengunjung membuka landing page.
2. Pengunjung memilih **Mulai Asesmen**.
3. Sistem meminta registrasi/login.
4. Orang tua menyetujui pemberitahuan privasi dan persetujuan pemrosesan data anak.
5. Orang tua mengisi profil anak.
6. Sistem menghitung umur anak dari tanggal lahir.
7. Sistem menentukan kuesioner:
   - Umur 1 tahun sampai sebelum 6 tahun → Model A (1–5).
   - Umur 6 tahun sampai sebelum 13 tahun → Model B (6–12).
   - Di luar rentang → tampilkan informasi bahwa asesmen belum tersedia.
8. Sistem menampilkan petunjuk dan estimasi waktu.
9. Orang tua mengisi kuesioner secara bertahap.
10. Jawaban tersimpan sebagai draft secara berkala.
11. Sistem memvalidasi semua pertanyaan wajib.
12. Orang tua menekan **Kirim Jawaban** dan mengonfirmasi submit.
13. Sistem menyimpan jawaban final, menghitung skor, membuat hasil, dan mengunci snapshot hasil agar tidak berubah jika pertanyaan diedit kemudian.
14. Dashboard hasil gratis ditampilkan.
15. Orang tua dapat membuka penawaran laporan premium dan katalog produk edukasi.
16. Jika membeli, sistem membuat pesanan pending.
17. Payment gateway mengirim webhook ke backend/server function.
18. Backend memverifikasi pembayaran melalui signature/status provider, bukan berdasarkan redirect browser.
19. Jika valid, pesanan menjadi paid dan entitlement premium/akses produk diberikan.
20. Orang tua membuka laporan premium atau konten produk dari dashboard.
21. Riwayat asesmen dan transaksi tersedia di akun.

### 5.2 Aturan usia
- Gunakan tanggal lahir dan tanggal saat asesmen dimulai untuk menghitung umur dalam tahun dan bulan.
- Jangan mengandalkan angka umur yang diketik manual.
- Simpan `age_years` dan `age_months` sebagai snapshot ketika asesmen dibuat.
- Usia 1–5 dan 6–12 adalah segmentasi produk yang diminta; batas persis perlu diuji pada ulang tahun ke-6 dan ke-13.
- Bila anak berada di luar rentang, jangan membuat attempt.

## 6. Struktur Halaman / Desain UI

### Website publik
1. `/` — Landing page: manfaat, cara kerja, usia sasaran, CTA.
2. `/tentang-asesmen` — Penjelasan tujuan, batasan, dan metode.
3. `/produk` — Katalog produk edukasi perusahaan.
4. `/produk/:slug` — Detail produk.
5. `/faq` — Pertanyaan umum.
6. `/privacy` — Kebijakan privasi dan pemrosesan data anak.
7. `/terms` — Syarat penggunaan.
8. `/login`, `/register`, `/forgot-password`.

### Area orang tua
1. `/app/dashboard` — Ringkasan akun, anak, asesmen terakhir, CTA.
2. `/app/children` — Daftar anak.
3. `/app/children/new` — Tambah profil anak.
4. `/app/children/:id` — Detail anak dan riwayat.
5. `/app/assessment/:attemptId` — Kuesioner bertahap.
6. `/app/results/:resultId` — Dashboard hasil gratis/premium.
7. `/app/reports/:resultId` — Laporan lengkap.
8. `/app/products` — Katalog produk.
9. `/app/products/:slug` — Detail produk.
10. `/app/checkout/:orderId` — Ringkasan checkout/status pembayaran.
11. `/app/orders` — Riwayat pembelian.
12. `/app/settings` — Profil, keamanan, persetujuan, permintaan penghapusan data.

### Area admin
1. `/admin` — Ringkasan.
2. `/admin/questionnaires` — Daftar model dan versi kuesioner.
3. `/admin/questions` — Bank pertanyaan, dimensi, skala, urutan.
4. `/admin/scoring` — Konfigurasi rumus dan rentang interpretasi.
5. `/admin/recommendations` — Rekomendasi berdasarkan hasil/dimensi.
6. `/admin/products` — Produk digital edukasi milik perusahaan.
7. `/admin/orders` — Pesanan dan status pembayaran.
8. `/admin/content` — Artikel, FAQ, halaman statis.
9. `/admin/users` — Pengguna dan role (super admin saja untuk perubahan role).
10. `/admin/audit-logs` — Catatan aktivitas admin.

### Prinsip desain
- Mobile-first, responsif.
- Bahasa Indonesia yang ramah orang tua, tidak menghakimi.
- Satu pertanyaan per layar atau kelompok kecil yang jelas.
- Progress bar dan tombol kembali/lanjut.
- Autosave dengan indikator “Tersimpan”.
- Hindari warna/status yang memberi kesan diagnosis.
- Hasil ditampilkan sebagai ringkasan observasi dan saran praktis, bukan label permanen pada anak.

## 7. Persyaratan Kuesioner

### Model A — Usia 1–5 tahun
Sumber menyebut rancangan Model A sebanyak 28 pertanyaan. Fokus yang disebutkan:
- Pola tidur dan makan.
- Eksplorasi dan aktivitas bermain.
- Pra-literasi.
- Indikator sensorik dan komunikasi dini.
- Observasi perilaku sesuai tahap usia.

Rincian 28 butir belum tersedia lengkap pada bahan sumber. Admin/ahli harus melengkapi dan meninjau bank pertanyaan sebelum publikasi.

### Model B — Usia 6–12 tahun
Sumber menyebut rancangan Model B sebanyak 32 pertanyaan. Fokus:
- Adaptasi sekolah.
- Preferensi/metode belajar.
- Fokus saat mengerjakan tugas/PR.
- Dinamika sosial dengan teman sebaya.
- Temperamen, VARK, dan indikator observasi pemrosesan saraf.

Bahan sumber juga memuat contoh 32 butir yang terbagi menjadi:
- Temperamen (12 butir).
- VARK (8 butir).
- Indikator observasi neurodiversity (12 butir).

Contoh butir dan skoring dalam bahan sumber adalah rancangan awal, bukan instrumen tervalidasi. Jangan langsung mengaktifkan ambang skor sebagai dasar keputusan klinis.

### Komponen teknis
- Setiap kuesioner memiliki `version`.
- Pertanyaan memiliki kategori/dimensi, tipe input, urutan, status wajib, dan opsi jawaban.
- Opsi jawaban menyimpan nilai numerik.
- Pertanyaan dapat memiliki `reverse_scored`.
- Pertanyaan dapat diaktif/nonaktifkan.
- Setiap attempt mengacu pada satu versi yang tidak berubah setelah digunakan.
- Jawaban final dan hasil menyimpan snapshot agar riwayat konsisten.
- Pertanyaan yang telah dipakai pada attempt tidak boleh dihapus permanen; gunakan status arsip.

### Skala jawaban
Rancangan sumber menggunakan skala Likert 1–5:
1. Sangat Tidak Sesuai
2. Tidak Sesuai
3. Netral/Kadang-kadang
4. Sesuai
5. Sangat Sesuai

Skala final harus disesuaikan dengan bahasa dan usia anak yang diamati. Jangan memaksakan semua pertanyaan memakai skala yang sama bila ahli menilai format lain lebih tepat.

## 8. Hasil dan Dashboard

### Laporan gratis
- Nama panggilan dan umur snapshot anak.
- Ringkasan umum hasil observasi.
- Ringkasan temperamen/preferensi belajar yang aman ditampilkan.
- Satu atau beberapa saran awal yang dapat dilakukan di rumah.
- Penjelasan bahwa hasil bukan diagnosis.
- CTA untuk laporan lengkap dan produk edukasi terkait.

### Laporan premium
- Rincian hasil per dimensi yang sudah disetujui ahli.
- Visualisasi skor dengan penjelasan yang tidak menghakimi.
- Strategi belajar yang dapat dicoba.
- Rekomendasi aktivitas dan materi sesuai usia.
- Ide rutinitas/gaya hidup yang relevan dan aman.
- Rekomendasi produk edukasi milik perusahaan.
- Laporan web dan opsi PDF (PDF dapat menjadi fase berikutnya bila belum tersedia di MVP).

Laporan premium tidak boleh menjanjikan diagnosis atau memastikan kondisi tertentu. Jika ada jawaban yang mengindikasikan perlunya perhatian, gunakan bahasa netral seperti “pertimbangkan berdiskusi dengan tenaga profesional”, setelah ditinjau ahli.

## 9. Monetisasi dan Produk

Model awal:
- Gratis: ringkasan hasil dasar.
- Premium digital: laporan lengkap personal.
- Produk digital perusahaan: video edukasi, modul/e-book/worksheet, atau kelas online.
- Produk fisik: fase berikutnya setelah katalog, biaya, stok, dan pengiriman siap.

Harga belum ditetapkan. Angka harga pada riset awal merupakan hipotesis bisnis dan harus diuji; jangan hard-code harga di frontend. Harga dan status produk harus dikelola melalui database/admin.

Satu produk dapat direkomendasikan berdasarkan usia, dimensi, tag, dan hasil asesmen. Produk harus dimiliki/dikelola perusahaan, bukan listing marketplace pihak ketiga.

## 10. Pembayaran

- Buat order dengan status `pending` saat checkout.
- Simpan provider, reference ID, amount, currency, dan status.
- Pembayaran hanya dianggap sukses setelah webhook diverifikasi server-side.
- Jangan pernah mengaktifkan premium hanya karena user kembali ke halaman sukses.
- Webhook harus idempotent: event yang sama tidak boleh menggandakan entitlement.
- Simpan payload webhook minimum yang dibutuhkan untuk rekonsiliasi, tanpa data kartu.
- Kunci rahasia provider hanya di Supabase Edge Function/secrets, bukan React.

## 11. Data dan Entitas Database

- `profiles`: data akun orang tua.
- `children`: profil anak milik orang tua.
- `consents`: catatan persetujuan dan versi kebijakan.
- `questionnaire_templates`: Model A/Model B.
- `questionnaire_versions`: versi publikasi kuesioner.
- `questions`: bank pertanyaan.
- `question_options`: pilihan jawaban dan nilai.
- `assessment_attempts`: sesi asesmen.
- `assessment_answers`: jawaban per pertanyaan.
- `assessment_results`: snapshot hasil.
- `result_dimensions`: skor per dimensi.
- `recommendations`: pustaka rekomendasi.
- `result_recommendations`: rekomendasi yang dipilih untuk hasil.
- `products`: katalog produk perusahaan.
- `product_recommendations`: pemetaan produk ke kriteria hasil.
- `orders`: pesanan.
- `order_items`: item pesanan.
- `payments`: catatan pembayaran.
- `entitlements`: hak akses laporan/produk.
- `audit_logs`: catatan tindakan penting.

## 12. Arsitektur Teknis

### Frontend
- React + TypeScript + TSX.
- React Router untuk routing.
- Supabase JS client untuk Auth dan query yang aman melalui RLS.
- React Hook Form/Zod (opsional) untuk validasi.
- TanStack Query (opsional) untuk cache dan status request.
- Chart library untuk grafik hasil.
- Komponen UI reusable: `AppShell`, `ParentLayout`, `AdminLayout`, `QuestionCard`, `ProgressBar`, `ResultSummary`, `PremiumGate`, `ProductCard`.

### Backend
- Supabase Auth.
- Supabase PostgreSQL.
- RLS untuk semua tabel yang mengandung data pengguna.
- Supabase Storage untuk cover produk dan file laporan bila diperlukan.
- Supabase Edge Functions untuk webhook pembayaran, pembuatan entitlement, dan operasi server-only.
- Jangan menaruh service-role key di browser.

### Struktur folder yang disarankan
```text
src/
  app/
    router.tsx
    providers.tsx
  components/
    common/
    questionnaire/
    results/
    products/
  features/
    auth/
    children/
    assessments/
    reports/
    checkout/
    orders/
    admin/
  lib/
    supabase.ts
    validators/
    utils/
  types/
  pages/
supabase/
  migrations/
    001_initial_schema.sql
  functions/
    payment-webhook/
```

## 13. Persyaratan Keamanan dan Privasi

- Data anak hanya dapat diakses oleh akun orang tua pemiliknya.
- Persetujuan orang tua/wali wajib dicatat sebelum asesmen dimulai.
- Kumpulkan data seminimal mungkin; hindari meminta alamat lengkap, sekolah, foto, atau informasi sensitif yang tidak diperlukan.
- RLS aktif untuk tabel privat.
- Admin menggunakan role yang dikelola server, bukan metadata yang dapat diubah user.
- Perubahan role hanya oleh super admin melalui proses server-side.
- Pembayaran dan entitlement diverifikasi server-side.
- Sediakan mekanisme ekspor/penghapusan data sesuai kebijakan yang berlaku.
- Catat akses/perubahan admin pada audit log.
- Terapkan kebijakan retensi data dan backup.
- Jangan gunakan jawaban anak untuk iklan atau tujuan sekunder tanpa dasar persetujuan yang jelas.

## 14. Kriteria Penerimaan (Acceptance Criteria)

### Akun dan profil
- User dapat daftar/login/logout.
- User dapat membuat lebih dari satu profil anak.
- User hanya dapat membaca/mengubah profil anak miliknya.

### Pemilihan asesmen
- Tanggal lahir valid menghasilkan umur tahun/bulan.
- Anak usia 1–5 diarahkan ke Model A.
- Anak usia 6–12 diarahkan ke Model B.
- Anak di luar rentang tidak dapat memulai asesmen.
- Attempt menyimpan versi kuesioner dan snapshot umur.

### Kuesioner
- Pertanyaan tampil sesuai urutan dan kelompok.
- Progress berubah sesuai jawaban.
- Draft tersimpan dan dapat dilanjutkan.
- Submit ditolak jika ada pertanyaan wajib belum dijawab.
- Submit ganda tidak membuat hasil duplikat.

### Hasil
- Setelah submit, jawaban dan hasil tersimpan.
- Dashboard gratis dapat dibuka oleh pemilik anak.
- Konten premium tetap terkunci sebelum entitlement aktif.
- Hasil lama tidak berubah saat admin menerbitkan versi kuesioner baru.

### Produk dan pembayaran
- Produk aktif dapat dilihat.
- Checkout membuat order pending.
- Redirect sukses tidak otomatis memberi akses.
- Webhook valid mengubah status pembayaran dan memberi entitlement satu kali.
- User hanya dapat melihat order dan entitlement miliknya.

### Admin
- Admin dapat membuat draft dan menerbitkan versi kuesioner.
- Admin dapat mengelola pertanyaan, opsi, skor, rekomendasi, dan produk.
- Perubahan pada versi yang sudah dipakai tidak mengubah attempt lama.
- Akses admin dibatasi berdasarkan role.

## 15. Tahapan Pengerjaan

**Tahap 1 — Fondasi**
- Setup React TSX dan Supabase.
- Auth, profil orang tua, profil anak.
- SQL migration, RLS, role.

**Tahap 2 — Kuesioner**
- Template Model A/B.
- Bank pertanyaan dan opsi.
- Pemilihan model berdasarkan umur.
- Draft, autosave, validasi, submit.

**Tahap 3 — Mesin hasil**
- Perhitungan skor sesuai konfigurasi yang telah ditinjau.
- Snapshot hasil.
- Dashboard gratis dan premium gate.

**Tahap 4 — Produk dan pembayaran**
- Katalog produk digital perusahaan.
- Checkout dan order.
- Payment webhook.
- Entitlement dan akses konten.

**Tahap 5 — Admin dan QA**
- Admin dashboard.
- Audit log.
- Pengujian RLS, akses lintas akun, alur pembayaran, responsif, dan pemulihan draft.

## 16. Keputusan yang Masih Dibutuhkan Sebelum Go-Live

1. Nama/brand final aplikasi.
2. Daftar final 28 pertanyaan Model A dan 32 pertanyaan Model B.
3. Validasi pertanyaan, skoring, dan interpretasi oleh psikolog anak/ahli tumbuh kembang.
4. Produk digital yang benar-benar tersedia saat peluncuran.
5. Payment gateway yang dipilih.
6. Harga laporan dan produk.
7. Kebijakan privasi, retensi, dan penghapusan data.
8. Apakah laporan PDF masuk MVP atau fase berikutnya.

---

# Catatan Implementasi

SQL terlampir membuat struktur database dan kebijakan RLS awal. SQL tersebut **tidak** mengisi 28/32 pertanyaan atau menetapkan rumus klinis final. Pertanyaan, opsi, dimensi, scoring, dan rekomendasi perlu dimasukkan setelah kontennya disahkan. Untuk produksi, webhook pembayaran wajib dibuat sebagai Supabase Edge Function dan memakai secret server-side.
