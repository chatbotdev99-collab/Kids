import { AlertTriangle, CheckCircle2, ClipboardList, Shield } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AppShell } from '../../components/common/AppShell'

export function AboutAssessmentPage() {
  return (
    <AppShell>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        <div className="space-y-2">
          <div className="jurnal-label">Tentang Asesmen</div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#17234D]">
            Observasi Terstruktur untuk Memahami Kebutuhan Belajar Anak
          </h1>
          <p className="text-[#56608A] leading-relaxed">
            Asesmen ini membantu orang tua mencatat pola kebiasaan, temperamen,
            preferensi belajar, serta dinamika keseharian anak usia 1–12 tahun
            dalam format yang mudah dipahami dan tidak menghakimi.
          </p>
        </div>

        <div className="jurnal-note p-6 flex items-start gap-4">
          <AlertTriangle className="w-6 h-6 text-[#2448C8] shrink-0 mt-0.5" />
          <div className="space-y-1.5 text-sm text-[#17234D]">
            <h2 className="font-display font-extrabold text-base">
              Batas Penting &amp; Etika
            </h2>
            <p className="leading-relaxed">
              Hasil dari platform ini adalah <strong>informasi edukatif</strong>{' '}
              berdasarkan pengamatan orang tua,{' '}
              <strong>
                bukan diagnosis medis, psikologis, ADHD, autisme, giftedness,
                atau penilaian klinis
              </strong>
              . Kami tidak memberikan label permanen pada anak. Jika orang tua
              merasakan kekhawatiran tumbuh kembang yang menetap, kami selalu
              menganjurkan diskusi langsung dengan dokter anak atau psikolog
              profesional.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="jurnal-card p-6 border-t-[10px] border-t-[#B8F2D0] space-y-3">
            <div className="w-10 h-10 rounded-full border-2 border-[#17234D] bg-[#B8F2D0] text-[#17234D] flex items-center justify-center">
              <ClipboardList className="w-5 h-5" />
            </div>
            <h3 className="font-display font-extrabold text-lg text-[#17234D]">
              Model A — Usia 1–5 Tahun
            </h3>
            <ul className="space-y-2 text-sm text-[#56608A]">
              {[
                'Pola tidur dan kenyamanan waktu makan',
                'Eksplorasi lingkungan dan aktivitas bermain',
                'Ketertarikan pra-literasi dan bahasa',
                'Indikator sensorik & komunikasi dini',
                'Regulasi emosi dan transisi aktivitas harian',
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#2448C8] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="jurnal-card p-6 border-t-[10px] border-t-[#BFE3FF] space-y-3">
            <div className="w-10 h-10 rounded-full border-2 border-[#17234D] bg-[#BFE3FF] text-[#17234D] flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <h3 className="font-display font-extrabold text-lg text-[#17234D]">
              Model B — Usia 6–12 Tahun
            </h3>
            <ul className="space-y-2 text-sm text-[#56608A]">
              {[
                'Adaptasi rutinitas dan aturan sekolah',
                'Preferensi & metode belajar (VARK)',
                'Fokus saat mengerjakan tugas dan PR',
                'Dinamika sosial bersama teman sebaya',
                'Temperamen & kenyamanan pemrosesan sensorik',
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#2448C8] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="jurnal-card p-6 sm:p-8 bg-[#EEF3FF] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="font-display font-extrabold text-lg text-[#17234D]">
              Siap mencoba observasi pertama?
            </h3>
            <p className="text-sm text-[#56608A]">
              Daftar akun gratis, masukkan profil anak, dan dapatkan ringkasan
              awal.
            </p>
          </div>
          <Link
            to="/register"
            className="jurnal-btn px-6 py-3 text-sm shrink-0"
          >
            Mulai Asesmen
          </Link>
        </div>
      </div>
    </AppShell>
  )
}
