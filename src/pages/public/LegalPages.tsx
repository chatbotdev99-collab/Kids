import { AppShell } from '../../components/common/AppShell'

export function PrivacyPage() {
  return (
    <AppShell>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div>
          <div className="jurnal-label">Dokumen Legal</div>
          <h1 className="font-display text-3xl font-extrabold text-[#17234D]">
            Kebijakan Privasi &amp; Pemrosesan Data Anak
          </h1>
          <p className="text-xs font-bold text-[#56608A] mt-1">
            Versi Kebijakan: v1.0
          </p>
        </div>
        <div className="jurnal-card p-6 sm:p-8 space-y-5 text-sm text-[#17234D] leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display font-extrabold text-base">
              1. Prinsip Minimalisasi Data
            </h2>
            <p className="text-[#56608A]">
              Kami hanya mengumpulkan data yang benar-benar diperlukan untuk
              menjalankan observasi sesuai usia anak: nama panggilan anak,
              tanggal lahir, jenis kelamin (opsional), dan jawaban kuesioner
              orang tua. Kami tidak meminta alamat lengkap, nama sekolah, atau
              foto anak.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display font-extrabold text-base">
              2. Persetujuan Orang Tua / Wali
            </h2>
            <p className="text-[#56608A]">
              Sebelum asesmen dimulai, orang tua/wali wajib menyetujui
              pemrosesan data anak. Persetujuan beserta versi kebijakan dicatat
              dalam sistem kami.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display font-extrabold text-base">
              3. Keamanan &amp; Pembatasan Akses
            </h2>
            <p className="text-[#56608A]">
              Data anak dilindungi oleh kebijakan Row Level Security (RLS)
              sehingga hanya akun orang tua pemiliknya yang dapat melihat atau
              mengubah profil anak dan hasil asesmennya. Kami tidak pernah
              menjual atau menggunakan jawaban anak untuk iklan.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display font-extrabold text-base">
              4. Hak Ekspor &amp; Penghapusan Data
            </h2>
            <p className="text-[#56608A]">
              Orang tua dapat mengunduh salinan data miliknya atau mengajukan
              penghapusan profil anak kapan saja melalui halaman{' '}
              <strong className="text-[#17234D]">Pengaturan &amp; Privasi</strong>.
            </p>
          </section>
        </div>
      </div>
    </AppShell>
  )
}

export function TermsPage() {
  return (
    <AppShell>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div>
          <div className="jurnal-label">Dokumen Legal</div>
          <h1 className="font-display text-3xl font-extrabold text-[#17234D]">
            Syarat Penggunaan
          </h1>
          <p className="text-xs font-bold text-[#56608A] mt-1">
            Versi Syarat: v1.0
          </p>
        </div>
        <div className="jurnal-card p-6 sm:p-8 space-y-5 text-sm text-[#17234D] leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display font-extrabold text-base">
              1. Sifat Layanan Edukatif
            </h2>
            <p className="text-[#56608A]">
              Platform ini menyediakan alat bantu observasi orang tua, ringkasan
              profil belajar, dan produk edukasi digital. Seluruh konten
              bersifat edukatif dan tidak menggantikan konsultasi atau diagnosis
              tenaga medis maupun psikolog klinis.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display font-extrabold text-base">
              2. Akun &amp; Tanggung Jawab Pengguna
            </h2>
            <p className="text-[#56608A]">
              Pengguna menyatakan bahwa dirinya adalah orang tua atau wali sah
              dari anak yang datanya dimasukkan ke dalam platform.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display font-extrabold text-base">
              3. Pembayaran &amp; Akses Produk Digital
            </h2>
            <p className="text-[#56608A]">
              Akses Laporan Lengkap dan produk digital aktif secara otomatis
              setelah pembayaran diverifikasi melalui sistem pembayaran resmi
              kami (webhook server-side).
            </p>
          </section>
        </div>
      </div>
    </AppShell>
  )
}
