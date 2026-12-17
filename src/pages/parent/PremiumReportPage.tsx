import {
  ArrowLeft,
  BookOpen,
  CalendarClock,
  HeartHandshake,
  Lightbulb,
  Printer,
  ShieldAlert,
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
import { formatDateID, RECOMMENDATION_TYPE_LABELS } from '../../lib/utils/format'
import type {
  AssessmentAttempt,
  AssessmentResult,
  Product,
  Recommendation,
  ResultDimension,
} from '../../types/database'

const INTERPRETATION_BADGE: Record<string, { label: string; cls: string }> = {
  strong: {
    label: 'Menonjol / Kekuatan',
    cls: 'bg-[#B8F2D0] text-[#17234D]',
  },
  balanced: {
    label: 'Berkembang Seimbang',
    cls: 'bg-[#BFE3FF] text-[#17234D]',
  },
  needs_support: {
    label: 'Perlu Dukungan Bertahap',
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
  const [recommendations, setRecommendations] = useState<Recommendation[]>([])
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
          setRecommendations(detail.recommendations)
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

  const chartData = dimensions.map((d) => ({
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
          <div className="jurnal-label">Laporan Lengkap Observasi Anak (Premium)</div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#17234D]">
            {result.summary_title}
          </h1>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="jurnal-tag bg-[#EEF3FF]">
              Anak: {attempt?.child_name_snapshot ?? '-'}
            </span>
            <span className="jurnal-tag bg-[#B8F2D0]">
              Umur Snapshot: {result.free_summary.age_label}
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

        {/* Chart */}
        <div className="print-card jurnal-card p-6 space-y-4">
          <div>
            <h2 className="font-display font-extrabold text-lg text-[#17234D]">
              Visualisasi Profil Per Dimensi
            </h2>
            <p className="text-xs text-[#56608A]">
              Skala 0–100 menggambarkan kecenderungan berdasarkan pengamatan
              orang tua saat ini (bukan nilai rapor atau label permanen).
            </p>
          </div>
          <div className="h-72 w-full">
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
                  width={150}
                  tick={{ fontSize: 12, fill: '#17234D', fontWeight: 700 }}
                />
                <Tooltip />
                <Bar dataKey="skor" fill="#2448C8" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Dimension breakdown */}
        <div className="space-y-3">
          <h2 className="font-display font-extrabold text-lg text-[#17234D]">
            Rincian Interpretasi Per Dimensi
          </h2>
          {dimensions.map((dim) => {
            const badge =
              INTERPRETATION_BADGE[dim.interpretation_code ?? 'balanced'] ??
              INTERPRETATION_BADGE.balanced
            return (
              <div
                key={dim.id}
                className="print-card jurnal-card p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display font-extrabold text-[#17234D]">
                    {dim.dimension_name}
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className={`jurnal-tag text-xs ${badge.cls}`}>
                      {badge.label}
                    </span>
                    <span className="font-display text-base font-extrabold text-[#2448C8]">
                      {dim.normalized_score}/100
                    </span>
                  </div>
                </div>
                <p className="text-sm text-[#56608A] leading-relaxed">
                  {dim.interpretation_text}
                </p>
              </div>
            )
          })}
        </div>

        {/* Strategies, routines, activities */}
        {premium && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="print-card jurnal-card border-t-[8px] border-t-[#B8F2D0] p-6 space-y-3">
              <div className="flex items-center gap-2 font-display font-extrabold text-[#17234D]">
                <BookOpen className="w-5 h-5 text-[#2448C8]" />
                <span>Strategi Belajar yang Dapat Dicoba</span>
              </div>
              <ul className="space-y-2 text-sm text-[#56608A] list-disc pl-5">
                {premium.learning_strategies.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="print-card jurnal-card border-t-[8px] border-t-[#BFE3FF] p-6 space-y-3">
              <div className="flex items-center gap-2 font-display font-extrabold text-[#17234D]">
                <CalendarClock className="w-5 h-5 text-[#2448C8]" />
                <span>Ide Rutinitas Harian</span>
              </div>
              <ul className="space-y-2 text-sm text-[#56608A] list-disc pl-5">
                {premium.daily_routines.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="print-card jurnal-card border-t-[8px] border-t-[#FFF06A] p-6 space-y-3 md:col-span-2">
              <div className="flex items-center gap-2 font-display font-extrabold text-[#17234D]">
                <Lightbulb className="w-5 h-5 text-[#2448C8]" />
                <span>Rekomendasi Aktivitas di Rumah</span>
              </div>
              <ul className="space-y-2 text-sm text-[#56608A] list-disc pl-5">
                {premium.home_activities.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Matched library recommendations */}
        {recommendations.length > 0 && (
          <div className="print-card jurnal-card p-6 space-y-4">
            <h2 className="font-display font-extrabold text-lg text-[#17234D]">
              Pustaka Rekomendasi Terpilih
            </h2>
            <div className="space-y-3">
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-[#EEF3FF] rounded-lg p-4 border-[1.5px] border-[#17234D] space-y-1"
                >
                  <div className="font-hand text-base font-bold text-[#2448C8]">
                    {RECOMMENDATION_TYPE_LABELS[rec.recommendation_type] ??
                      rec.recommendation_type}
                  </div>
                  <div className="font-display font-extrabold text-sm text-[#17234D]">
                    {rec.title}
                  </div>
                  <p className="text-xs sm:text-sm text-[#56608A] leading-relaxed">
                    {rec.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Neutral professional support note */}
        {premium?.professional_note && (
          <div className="print-card jurnal-card bg-[#BFE3FF]/60 p-5 flex items-start gap-3">
            <HeartHandshake className="w-5 h-5 text-[#2448C8] shrink-0 mt-0.5" />
            <div className="text-sm text-[#17234D]">
              <div className="font-display font-extrabold mb-1">
                Saran Dukungan Profesional (Bersifat Netral)
              </div>
              <p className="leading-relaxed">{premium.professional_note}</p>
            </div>
          </div>
        )}
      </div>
    </ParentLayout>
  )
}
