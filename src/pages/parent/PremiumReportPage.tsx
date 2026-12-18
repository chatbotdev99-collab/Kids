import {
  ArrowLeft,
  CalendarClock,
  HeartHandshake,
  Lightbulb,
  Printer,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ParentLayout } from '../../components/common/ParentLayout'
import { PremiumGate } from '../../components/results/PremiumGate'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import { formatDateID } from '../../lib/utils/format'
import { buildRichReportAnalysis } from '../../lib/utils/reportAnalysis'
import type {
  AssessmentAttempt,
  AssessmentResult,
  Product,
  ResultDimension,
} from '../../types/database'

const INTERPRETATION_BADGE: Record<string, { label: string; cls: string }> = {
  strong: {
    label: 'Kekuatan Utama',
    cls: 'bg-[#B8F2D0] text-[#17234D]',
  },
  balanced: {
    label: 'Berkembang Seimbang',
    cls: 'bg-[#BFE3FF] text-[#17234D]',
  },
  needs_support: {
    label: 'Perlu Ditemani Bertahap',
    cls: 'bg-[#FFF06A] text-[#17234D]',
  },
}

export function PremiumReportPage() {
  const { resultId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [result, setResult] = useState<AssessmentResult | null>(null)
  const [attempt, setAttempt] = useState<AssessmentAttempt | null>(null)
  const [dimensions, setDimensions] = useState<ResultDimension[]>([])
  const [hasPremium, setHasPremium] = useState(false)
  const [reportProduct, setReportProduct] = useState<Product | null>(null)
  const [creatingOrder, setCreatingOrder] = useState(false)

  useEffect(() => {
    if (!user || !resultId) return
    void Promise.all([
      dataService.getResultDetail(user.id, resultId),
      dataService.listPublishedProducts(),
    ])
      .then(([detail, allProducts]) => {
        if (detail) {
          setResult(detail.result)
          setAttempt(detail.attempt)
          setDimensions(detail.dimensions)
          setHasPremium(detail.hasPremiumEntitlement)
        }
        setReportProduct(
          allProducts.find((p) => p.product_type === 'report') ?? null
        )
      })
      .finally(() => setLoading(false))
  }, [user?.id, resultId])

  const handleUnlock = async () => {
    if (!user || !result || !reportProduct) return
    setCreatingOrder(true)
    try {
      const order = await dataService.createCheckoutOrder({
        parentId: user.id,
        productId: reportProduct.id,
        childId: result.child_id,
        relatedResultId: result.id,
      })
      navigate(`/app/checkout/${order.id}`)
    } finally {
      setCreatingOrder(false)
    }
  }

  if (loading) {
    return (
      <ParentLayout>
        <div className="jurnal-card p-10 text-center text-[#56608A]">
          Memuat laporan lengkap...
        </div>
      </ParentLayout>
    )
  }

  if (!result) {
    return (
      <ParentLayout>
        <div className="jurnal-card p-10 text-center text-[#56608A]">
          Laporan tidak ditemukan.
        </div>
      </ParentLayout>
    )
  }

  if (!hasPremium) {
    return (
      <ParentLayout>
        <div className="max-w-3xl space-y-6">
          <Link
            to={`/app/results/${result.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2448C8] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Ringkasan Gratis</span>
          </Link>
          {reportProduct && (
            <PremiumGate
              priceAmount={reportProduct.price_amount}
              loading={creatingOrder}
              onUnlockClick={() => void handleUnlock()}
            />
          )}
        </div>
      </ParentLayout>
    )
  }

  const childName = attempt?.child_name_snapshot ?? 'Anak'
  const ageLabel = result.free_summary.age_label
  const analysis = buildRichReportAnalysis(
    childName,
    ageLabel,
    attempt?.questionnaire_code_snapshot ?? 'MODEL_A_1_5',
    dimensions
  )

  const chartData = [...dimensions]
    .sort(
      (a, b) => Number(b.normalized_score ?? 0) - Number(a.normalized_score ?? 0)
    )
    .map((d) => ({
      name: d.dimension_name,
      skor: Number(d.normalized_score ?? 0),
    }))

  const premium = result.premium_report

  return (
    <ParentLayout>
      <div className="max-w-4xl space-y-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/app/results/${result.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2448C8] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Ringkasan</span>
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="jurnal-btn jurnal-btn-ink inline-flex items-center gap-2 text-xs px-4 py-2.5"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>

        {/* Report Header */}
        <div className="print-card jurnal-card border-l-[10px] border-l-[#2448C8] p-6 sm:p-8 space-y-4">
          <div className="jurnal-label">
            Panduan Pengamatan &amp; Latihan Harian: {childName}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#17234D]">
            {result.summary_title}
          </h1>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="jurnal-tag bg-[#EEF3FF]">Anak: {childName}</span>
            <span className="jurnal-tag bg-[#B8F2D0]">
              Usia Saat Diamati: {ageLabel}
            </span>
            <span className="jurnal-tag bg-[#BFE3FF]">
              Tanggal: {formatDateID(result.generated_at)}
            </span>
          </div>
          <div className="jurnal-note p-4 text-xs text-[#17234D] flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-[#2448C8] shrink-0 mt-0.5" />
            <span>{result.disclaimer}</span>
          </div>
        </div>

        {/* BAGIAN 1: Ringkasan 8 Dimensi + Grafik */}
        <div className="print-card jurnal-card p-6 space-y-5">
          <div>
            <div className="jurnal-label">Bagian 1</div>
            <h2 className="font-display font-extrabold text-lg text-[#17234D]">
              Ringkasan Hasil Pengamatan {childName} ({dimensions.length} Bidang)
            </h2>
            <p className="text-xs text-[#56608A]">
              Angka 0–100 menggambarkan kecenderungan berdasarkan pengamatan
              orang tua saat ini (bukan nilai rapor atau label permanen).
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#E4ECFD] border-b-[1.5px] border-[#17234D] font-extrabold text-[#17234D]">
                <tr>
                  <th className="px-3 py-2.5">Hal yang Diamati</th>
                  <th className="px-3 py-2.5">Skor</th>
                  <th className="px-3 py-2.5">Keterangan Saat Ini</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE6F7]">
                {[...dimensions]
                  .sort(
                    (a, b) =>
                      Number(b.normalized_score ?? 0) -
                      Number(a.normalized_score ?? 0)
                  )
                  .map((dim) => {
                    const badge =
                      INTERPRETATION_BADGE[dim.interpretation_code ?? 'balanced'] ??
                      INTERPRETATION_BADGE.balanced
                    return (
                      <tr key={dim.id}>
                        <td className="px-3 py-2.5 font-bold text-[#17234D]">
                          {dim.dimension_name}
                        </td>
                        <td className="px-3 py-2.5 font-display font-extrabold text-[#2448C8]">
                          {dim.normalized_score}/100
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`jurnal-tag text-[11px] ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>

          <div className="h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 5, right: 24, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE6F7" />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fontSize: 12, fill: '#17234D' }}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={165}
                  tick={{ fontSize: 11, fill: '#17234D', fontWeight: 700 }}
                />
                <Tooltip />
                <Bar dataKey="skor" fill="#2448C8" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* BAGIAN 2: Penjelasan Sederhana dari 5 Sudut Pandang */}
        <div className="print-card jurnal-card p-6 space-y-5">
          <div>
            <div className="jurnal-label">Bagian 2</div>
            <h2 className="font-display font-extrabold text-lg text-[#17234D]">
              Penjelasan Sederhana dari 5 Sudut Pandang
            </h2>
            <p className="text-xs text-[#56608A]">
              Membaca hasil pengamatan secara menyeluruh dalam bahasa sehari-hari
              — mana yang paling pas untuk usia anak dan mana yang tidak cocok.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#FFF06A] border-b-[1.5px] border-[#17234D] font-extrabold text-[#17234D]">
                <tr>
                  <th className="px-3 py-2.5">Sudut Pandang Pengamatan</th>
                  <th className="px-3 py-2.5">Kesesuaian Usia</th>
                  <th className="px-3 py-2.5">Ringkasan untuk {childName}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE6F7]">
                {analysis.perspectives.map((p) => (
                  <tr key={p.id}>
                    <td className="px-3 py-2.5 font-bold text-[#17234D]">
                      {p.title}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="jurnal-tag bg-[#EEF3FF] text-[11px]">
                        {p.suitability}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[#56608A]">{p.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {analysis.perspectives.map((p) => (
              <div
                key={p.id}
                className="bg-[#FFFEFA] rounded-lg border-[1.5px] border-[#17234D] p-4 space-y-2"
              >
                <h3 className="font-display font-extrabold text-sm text-[#2448C8]">
                  {p.detailTitle}
                </h3>
                {p.paragraphs.map((para, i) => (
                  <p
                    key={i}
                    className="text-xs sm:text-sm text-[#56608A] leading-relaxed"
                  >
                    {para}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* BAGIAN 3: Rekomendasi Kegiatan Berbasis Kekuatan */}
        <div className="print-card jurnal-card p-6 space-y-5">
          <div>
            <div className="jurnal-label">Bagian 3</div>
            <h2 className="font-display font-extrabold text-lg text-[#17234D] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#2448C8]" />
              <span>Rekomendasi Kegiatan untuk Melatih Area yang Dibutuhkan</span>
            </h2>
            <p className="text-xs text-[#56608A] mt-1">
              Memanfaatkan kekuatan utama {childName} (
              <strong>
                {analysis.topDimensions.map((d) => d.dimension_name).join(' & ')}
              </strong>
              ) sebagai jembatan untuk melatih area yang masih perlu ditemani
              bertahap.
            </p>
          </div>

          <div className="space-y-4">
            {analysis.actionPlans.map((plan) => (
              <div
                key={plan.dimensionCode}
                className="rounded-xl border-[1.5px] border-[#17234D] bg-[#EEF3FF]/60 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display font-extrabold text-base text-[#17234D]">
                    Melatih {plan.dimensionName}
                  </h3>
                  <span className="jurnal-tag bg-[#FFF06A]">
                    Skor: {plan.score}/100
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#2448C8]">
                  Tujuan: {plan.goal}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {plan.activities.map((act, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-lg border-[1.5px] border-[#17234D] p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-extrabold text-sm text-[#17234D]">
                          {act.name}
                        </span>
                        <span className="jurnal-tag bg-[#B8F2D0] text-[10px]">
                          {act.tag}
                        </span>
                      </div>
                      <p className="text-xs text-[#56608A] leading-relaxed">
                        {act.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* BAGIAN 4: Contoh Jadwal Harian Bergambar */}
        <div className="print-card jurnal-card border-t-[8px] border-t-[#B8F2D0] p-6 space-y-4">
          <div className="flex items-center gap-2 font-display font-extrabold text-lg text-[#17234D]">
            <CalendarClock className="w-5 h-5 text-[#2448C8]" />
            <span>Bagian 4 — Contoh Jadwal Harian Terstruktur</span>
          </div>
          <p className="text-xs text-[#56608A]">
            Menjaga urutan kegiatan serta jam tidur dan bangun yang sama setiap
            hari membantu {childName} lebih tenang mengatur perasaan.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {analysis.dailySchedule.map((step, i) => (
              <div
                key={i}
                className="bg-[#FFFEFA] rounded-lg border-[1.5px] border-[#17234D] p-3.5 space-y-1"
              >
                <div className="font-hand text-base font-bold text-[#2448C8]">
                  {i + 1}. {step.timeLabel}
                </div>
                <div className="font-display font-extrabold text-xs text-[#17234D]">
                  {step.activity}
                </div>
                <div className="text-[11px] text-[#56608A]">{step.note}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Neutral professional support note */}
        {(premium?.professional_note ||
          analysis.supportDimensions.some(
            (d) => Number(d.normalized_score ?? 0) < 50
          )) && (
          <div className="print-card jurnal-card bg-[#BFE3FF]/60 p-5 flex items-start gap-3">
            <HeartHandshake className="w-5 h-5 text-[#2448C8] shrink-0 mt-0.5" />
            <div className="text-sm text-[#17234D]">
              <div className="font-display font-extrabold mb-1 flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-[#2448C8]" />
                <span>Saran Diskusi dengan Tenaga Ahli (Bersifat Netral)</span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed">
                {premium?.professional_note ??
                  `Karena beberapa bidang masih membutuhkan pendampingan tambahan, pertimbangkan berdiskusi dengan dokter anak atau ahli tumbuh kembang bila dirasa perlu untuk memantau kemajuan ${childName} lebih lanjut.`}
              </p>
            </div>
          </div>
        )}
      </div>
    </ParentLayout>
  )
}
