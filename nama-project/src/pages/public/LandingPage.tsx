import {
  ArrowRight,
  Baby,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '../../components/common/AppShell'
import { ProductCard } from '../../components/products/ProductCard'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import type { Product } from '../../types/database'

export function LandingPage() {
  const { user } = useAuth()
  const [products, setProducts] = useState<Product[]>([])

  useEffect(() => {
    void dataService.listPublishedProducts().then((list) => setProducts(list.slice(0, 3)))
  }, [])

  return (
    <AppShell>
      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-20 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Untuk Orang Tua Anak Usia 1–12 Tahun</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 leading-[1.15] tracking-tight">
              Kenali Profil Belajar &amp; Kebiasaan Anak dengan Observasi Terstruktur
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Bantu Anda mengamati rutinitas, temperamen, preferensi belajar,
              serta kebutuhan dukungan anak secara tenang dan tidak menghakimi —
              lengkap dengan saran aktivitas praktis di rumah.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={user ? '/app/dashboard' : '/register'}
                className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white font-semibold px-6 py-3.5 rounded-2xl shadow-sm transition"
              >
                <span>Mulai Asesmen Gratis</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/tentang-asesmen"
                className="inline-flex items-center gap-2 bg-white hover:bg-stone-50 text-slate-700 font-semibold px-5 py-3.5 rounded-2xl border border-stone-200 transition"
              >
                Pelajari Cara Kerja
              </Link>
            </div>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
              <span>
                Bersifat edukatif berbasis pengamatan orang tua — bukan
                diagnosis medis atau psikologis.
              </span>
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl border border-stone-200 shadow-sm p-6 sm:p-7 space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                  Dua Jalur Sesuai Usia
                </span>
                <span className="text-xs text-slate-400">Otomatis dari Tgl Lahir</span>
              </div>

              <div className="rounded-2xl bg-teal-50/70 border border-teal-100 p-4 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-teal-950">
                  <Baby className="w-5 h-5 text-teal-700" />
                  <span>Model A — Usia 1–5 Tahun</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Observasi pola tidur &amp; makan, eksplorasi bermain,
                  pra-literasi, sensorik, komunikasi dini, dan transisi harian.
                </p>
              </div>

              <div className="rounded-2xl bg-amber-50/70 border border-amber-100 p-4 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-amber-950">
                  <BookOpen className="w-5 h-5 text-amber-700" />
                  <span>Model B — Usia 6–12 Tahun</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Observasi adaptasi sekolah, preferensi belajar (VARK), fokus
                  tugas/PR, dinamika sosial sebaya, dan temperamen.
                </p>
              </div>

              <div className="pt-2 border-t border-stone-100 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="font-extrabold text-teal-800 text-lg">8–15 mnt</div>
                  <div className="text-[11px] text-slate-500">Estimasi isi</div>
                </div>
                <div>
                  <div className="font-extrabold text-teal-800 text-lg">Autosave</div>
                  <div className="text-[11px] text-slate-500">Bisa dijeda</div>
                </div>
                <div>
                  <div className="font-extrabold text-teal-800 text-lg">Gratis</div>
                  <div className="text-[11px] text-slate-500">Ringkasan awal</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Cara Kerja */}
      <section className="bg-white border-y border-stone-200 py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-3">
              Cara Kerja dalam 4 Langkah Mudah
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Dirancang ramah untuk orang tua sibuk — dapat diisi dari ponsel
              dan dilanjutkan kapan saja.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: '01',
                title: 'Buat Profil Anak',
                desc: 'Masukkan nama panggilan dan tanggal lahir. Sistem otomatis menentukan Model A atau B.',
                icon: Baby,
              },
              {
                step: '02',
                title: 'Isi Observasi Bertahap',
                desc: 'Jawab pernyataan sederhana sesuai pengamatan harian. Draft tersimpan otomatis.',
                icon: ClipboardCheck,
              },
              {
                step: '03',
                title: 'Lihat Ringkasan Gratis',
                desc: 'Dapatkan gambaran umum profil anak serta saran awal yang bisa langsung dicoba.',
                icon: CheckCircle2,
              },
              {
                step: '04',
                title: 'Laporan & Produk Edukasi',
                desc: 'Buka laporan lengkap per dimensi dan materi belajar digital milik kami sesuai kebutuhan.',
                icon: HeartHandshake,
              },
            ].map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.step}
                  className="rounded-2xl bg-[#FAF8F4] border border-stone-200 p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full">
                      Langkah {item.step}
                    </span>
                    <Icon className="w-5 h-5 text-teal-700" />
                  </div>
                  <h3 className="font-bold text-slate-900">{item.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Produk Edukasi Preview */}
      {products.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Produk Edukasi untuk Orang Tua &amp; Anak
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Materi digital resmi yang disusun untuk mendampingi rutinitas dan
                belajar di rumah.
              </p>
            </div>
            <Link
              to="/produk"
              className="text-sm font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1"
            >
              Lihat Semua Produk <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} basePath="/produk" />
            ))}
          </div>
        </section>
      )}
    </AppShell>
  )
}
