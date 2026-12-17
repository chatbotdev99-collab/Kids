import { AlertTriangle, CheckCircle2, ClipboardList, Shield } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AppShell } from '../../components/common/AppShell'

export function AboutAssessmentPage() {
  return (
    <AppShell>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        <div className="space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Tentang Asesmen
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900">
            Observasi Terstruktur untuk Memahami Kebutuhan Belajar Anak
          </h1>
          <p className="text-slate-600 leading-relaxed">
            Asesmen ini membantu orang tua mencatat pola kebiasaan, temperamen,
            preferensi belajar, serta dinamika keseharian anak usia 1–12 tahun
            dalam format yang mudah dipahami dan tidak menghakimi.
          </p>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-3xl p-6 flex items-start gap-4">
          <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1.5 text-sm text-amber-950">
            <h2 className="font-bold text-base">Batas Penting &amp; Etika</h2>
            <p className="leading-relaxed">
              Hasil dari platform ini adalah <strong>informasi edukatif</strong>{' '}
              berdasarkan pengamatan orang tua, <strong>bukan diagnosis medis, psikologis, ADHD, autisme, giftedness, atau penilaian klinis</strong>.
              Kami tidak memberikan label permanen pada anak. Jika orang tua
              merasakan kekhawatiran tumbuh kembang yang menetap, kami selalu
              menganjurkan diskusi langsung dengan dokter anak atau psikolog
              profesional.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <ClipboardList className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-lg text-slate-900">
              Model A — Usia 1–5 Tahun
            </h3>
            <ul className="space-y-2 text-sm text-slate-600">
              {[
                'Pola tidur dan kenyamanan waktu makan',
                'Eksplorasi lingkungan dan aktivitas bermain',
                'Ketertarikan pra-literasi dan bahasa',
                'Indikator sensorik & komunikasi dini',
                'Regulasi emosi dan transisi aktivitas harian',
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-lg text-slate-900">
              Model B — Usia 6–12 Tahun
            </h3>
            <ul className="space-y-2 text-sm text-slate-600">
              {[
                'Adaptasi rutinitas dan aturan sekolah',
                'Preferensi & metode belajar (VARK)',
                'Fokus saat mengerjakan tugas dan PR',
                'Dinamika sosial bersama teman sebaya',
                'Temperamen & kenyamanan pemrosesan sensorik',
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-lg text-slate-900">
              Siap mencoba observasi pertama?
            </h3>
            <p className="text-sm text-slate-600">
              Daftar akun gratis, masukkan profil anak, dan dapatkan ringkasan
              awal.
            </p>
          </div>
          <Link
            to="/register"
            className="bg-teal-600 hover:bg-teal-700 text-white font-semibold px-6 py-3 rounded-2xl text-sm shrink-0 transition"
          >
            Mulai Asesmen
          </Link>
        </div>
      </div>
    </AppShell>
  )
}
