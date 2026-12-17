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

const STEP_BORDERS = [
  'border-t-[#B8F2D0]',
  'border-t-[#BFE3FF]',
  'border-t-[#FFF06A]',
  'border-t-[#FFC4DA]',
]

export function LandingPage() {
  const { user } = useAuth()
  const [products, setProducts] = useState<Product[]>([])

  useEffect(() => {
    void dataService
      .listPublishedProducts()
      .then((list) => setProducts(list.slice(0, 3)))
  }, [])

  return (
    <AppShell>
      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-16 sm:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="jurnal-tag bg-[#FFF06A]">
              <Sparkles className="w-3.5 h-3.5 text-[#2448C8]" />
              <span>Untuk Orang Tua Anak Usia 1–12 Tahun</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[#17234D] leading-[1.12] tracking-tight">
              Kenali Profil Belajar &amp; Kebiasaan Anak dengan{' '}
              <span className="bg-[#FFF06A] px-1.5 rounded">
                Observasi Terstruktur
              </span>
            </h1>
            <p className="text-base sm:text-lg text-[#56608A] leading-relaxed max-w-xl">
              Bantu Anda mengamati rutinitas, temperamen, preferensi belajar,
              serta kebutuhan dukungan anak secara tenang dan tidak menghakimi —
              lengkap dengan saran aktivitas praktis di rumah.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={user ? '/app/dashboard' : '/register'}
                className="jurnal-btn inline-flex items-center gap-2 px-6 py-3.5 text-sm"
              >
                <span>Mulai Asesmen Gratis</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/tentang-asesmen"
                className="jurnal-btn jurnal-btn-white inline-flex items-center gap-2 px-5 py-3.5 text-sm"
              >
                Pelajari Cara Kerja
              </Link>
            </div>
            <p className="text-xs font-medium text-[#56608A] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#2448C8] shrink-0" />
              <span>
                Bersifat edukatif berbasis pengamatan orang tua — bukan
                diagnosis medis atau psikologis.
              </span>
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="jurnal-card overflow-hidden">
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-hand text-2xl font-bold text-[#2448C8]">
                    Dua Jalur Sesuai Usia
                  </span>
                  <span className="jurnal-tag text-[11px] bg-[#EEF3FF]">
                    Otomatis dari Tgl Lahir
                  </span>
                </div>

                {/* 1-12 Age Circles */}
                <div className="grid grid-cols-6 gap-1.5">
                  {Array.from({ length: 12 }, (_, idx) => idx + 1).map((age) => (
                    <div
                      key={age}
                      className={`font-display font-extrabold text-sm text-center py-1.5 rounded-full border-[1.5px] border-[#17234D] ${
                        age <= 5 ? 'bg-[#B8F2D0]' : 'bg-[#BFE3FF]'
                      }`}
                    >
                      {age}
                    </div>
                  ))}
                </div>

                <div className="rounded-md bg-[#B8F2D0]/70 border-[1.5px] border-[#17234D] border-l-[6px] p-3.5 space-y-1">
                  <div className="flex items-center gap-2 font-display font-extrabold text-sm text-[#17234D]">
                    <Baby className="w-4 h-4 text-[#2448C8]" />
                    <span>Model A — Usia 1–5 Tahun</span>
                  </div>
                  <p className="text-xs text-[#17234D]/85 leading-relaxed">
                    Observasi pola tidur &amp; makan, eksplorasi bermain,
                    pra-literasi, sensorik, komunikasi dini, dan transisi harian.
                  </p>
                </div>

                <div className="rounded-md bg-[#BFE3FF]/70 border-[1.5px] border-[#17234D] border-l-[6px] p-3.5 space-y-1">
                  <div className="flex items-center gap-2 font-display font-extrabold text-sm text-[#17234D]">
                    <BookOpen className="w-4 h-4 text-[#2448C8]" />
                    <span>Model B — Usia 6–12 Tahun</span>
                  </div>
                  <p className="text-xs text-[#17234D]/85 leading-relaxed">
                    Observasi adaptasi sekolah, preferensi belajar (VARK), fokus
                    tugas/PR, dinamika sosial sebaya, dan temperamen.
                  </p>
                </div>
              </div>

              <div className="bg-[#17234D] text-white grid grid-cols-3 divide-x divide-white/15 text-center">
                <div className="py-3.5 px-2">
                  <div className="font-hand text-2xl sm:text-3xl font-bold text-[#FFF06A] leading-none">
                    8–15 mnt
                  </div>
                  <div className="text-[11px] text-blue-100 mt-1">Estimasi isi</div>
                </div>
                <div className="py-3.5 px-2">
                  <div className="font-hand text-2xl sm:text-3xl font-bold text-[#FFF06A] leading-none">
                    Autosave
                  </div>
                  <div className="text-[11px] text-blue-100 mt-1">Bisa dijeda</div>
                </div>
                <div className="py-3.5 px-2">
                  <div className="font-hand text-2xl sm:text-3xl font-bold text-[#FFF06A] leading-none">
                    Gratis
                  </div>
                  <div className="text-[11px] text-blue-100 mt-1">Ringkasan awal</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Cara Kerja */}
      <section className="bg-white border-y-2 border-[#17234D] py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="jurnal-label mb-1">Alur Pengamatan</div>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#17234D] mb-2">
              Cara Kerja dalam 4 Langkah Mudah
            </h2>
            <p className="text-sm sm:text-base text-[#56608A]">
              Dirancang ramah untuk orang tua sibuk — dapat diisi dari ponsel
              dan dilanjutkan kapan saja.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: 'Langkah 01',
                title: 'Buat Profil Anak',
                desc: 'Masukkan nama panggilan dan tanggal lahir. Sistem otomatis menentukan Model A atau B.',
                icon: Baby,
              },
              {
                step: 'Langkah 02',
                title: 'Isi Observasi Bertahap',
                desc: 'Jawab pernyataan sederhana sesuai pengamatan harian. Draft tersimpan otomatis.',
                icon: ClipboardCheck,
              },
              {
                step: 'Langkah 03',
                title: 'Lihat Ringkasan Gratis',
                desc: 'Dapatkan gambaran umum profil anak serta saran awal yang bisa langsung dicoba.',
                icon: CheckCircle2,
              },
              {
                step: 'Langkah 04',
                title: 'Laporan & Produk Edukasi',
                desc: 'Buka laporan lengkap per dimensi dan materi belajar digital milik kami sesuai kebutuhan.',
                icon: HeartHandshake,
              },
            ].map((item, idx) => {
              const Icon = item.icon
              return (
                <div
                  key={item.step}
                  className={`jurnal-card p-5 border-t-[10px] ${STEP_BORDERS[idx]} space-y-2.5`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-hand text-xl font-bold text-[#2448C8]">
                      {item.step}
                    </span>
                    <div className="w-9 h-9 rounded-full border-[1.5px] border-[#17234D] bg-[#FFFEFA] flex items-center justify-center">
                      <Icon className="w-4 h-4 text-[#17234D]" />
                    </div>
                  </div>
                  <h3 className="font-display font-extrabold text-[#17234D]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#56608A] leading-relaxed">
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
              <div className="jurnal-label">Katalog Resmi</div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#17234D]">
                Produk Edukasi untuk Orang Tua &amp; Anak
              </h2>
              <p className="text-sm text-[#56608A] mt-1">
                Materi digital resmi yang disusun untuk mendampingi rutinitas dan
                belajar di rumah.
              </p>
            </div>
            <Link
              to="/produk"
              className="jurnal-btn jurnal-btn-yellow text-xs px-4 py-2 inline-flex items-center gap-1.5"
            >
              <span>Lihat Semua Produk</span>
              <ArrowRight className="w-4 h-4" />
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
