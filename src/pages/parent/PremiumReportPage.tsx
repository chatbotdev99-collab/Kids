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
    cls: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  balanced: {
    label: 'Berkembang Seimbang',
    cls: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  needs_support: {
    label: 'Perlu Dukungan Bertahap',
    cls: 'bg-amber-50 text-amber-900 border-amber-200',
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
        <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-slate-500">
          Memuat laporan lengkap...
        </div>
      </ParentLayout>
    )
  }

  if (!result) {
    return (
      <ParentLayout>
        <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-slate-500">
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
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-teal-700"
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
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-teal-700"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Ringkasan</span>
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>

        {/* Report Header */}
        <div className="print-card bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Laporan Lengkap Observasi Anak (Premium)
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {result.summary_title}
          </h1>
          <div className="flex flex-wrap gap-3 text-xs text-slate-600">
            <span>
              Anak: <strong>{attempt?.child_name_snapshot ?? '-'}</strong>
            </span>
            <span>•</span>
            <span>
              Umur Snapshot: <strong>{result.free_summary.age_label}</strong>
            </span>
            <span>•</span>
            <span>
              Tanggal: <strong>{formatDateID(result.generated_at)}</strong>
            </span>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-950 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{result.disclaimer}</span>
          </div>
        </div>

        {/* Chart */}
        <div className="print-card bg-white rounded-3xl border border-stone-200 p-6 space-y-4">
          <div>
            <h2 className="font-bold text-lg text-slate-900">
              Visualisasi Profil Per Dimensi
            </h2>
            <p className="text-xs text-slate-500">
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
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12 }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={150}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip />
                <Bar dataKey="skor" fill="#0d9488" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Dimension breakdown */}
        <div className="space-y-3">
          <h2 className="font-bold text-lg text-slate-900">
            Rincian Interpretasi Per Dimensi
          </h2>
          {dimensions.map((dim) => {
            const badge =
              INTERPRETATION_BADGE[dim.interpretation_code ?? 'balanced'] ??
              INTERPRETATION_BADGE.balanced
            return (
              <div
                key={dim.id}
                className="print-card bg-white rounded-2xl border border-stone-200 p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900">
                    {dim.dimension_name}
                  </h3>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    <span className="text-sm font-extrabold text-teal-800">
                      {dim.normalized_score}/100
                    </span>
                  </div>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {dim.interpretation_text}
                </p>
              </div>
            )
          })}
        </div>

        {/* Strategies, routines, activities */}
        {premium && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="print-card bg-white rounded-2xl border border-stone-200 p-6 space-y-3">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <BookOpen className="w-5 h-5 text-teal-700" />
                <span>Strategi Belajar yang Dapat Dicoba</span>
              </div>
              <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5">
                {premium.learning_strategies.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="print-card bg-white rounded-2xl border border-stone-200 p-6 space-y-3">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <CalendarClock className="w-5 h-5 text-teal-700" />
                <span>Ide Rutinitas Harian</span>
              </div>
              <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5">
                {premium.daily_routines.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="print-card bg-white rounded-2xl border border-stone-200 p-6 space-y-3 md:col-span-2">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Lightbulb className="w-5 h-5 text-amber-600" />
                <span>Rekomendasi Aktivitas di Rumah</span>
              </div>
              <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5">
                {premium.home_activities.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Matched library recommendations */}
        {recommendations.length > 0 && (
          <div className="print-card bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
            <h2 className="font-bold text-lg text-slate-900">
              Pustaka Rekomendasi Terpilih
            </h2>
            <div className="space-y-3">
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-stone-50 rounded-xl p-4 border border-stone-200 space-y-1"
                >
                  <div className="text-[11px] font-semibold text-teal-700 uppercase">
                    {RECOMMENDATION_TYPE_LABELS[rec.recommendation_type] ??
                      rec.recommendation_type}
                  </div>
                  <div className="font-bold text-sm text-slate-900">
                    {rec.title}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {rec.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Neutral professional support note */}
        {premium?.professional_note && (
          <div className="print-card bg-sky-50 border border-sky-200 rounded-2xl p-5 flex items-start gap-3">
            <HeartHandshake className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
            <div className="text-sm text-sky-950">
              <div className="font-bold mb-1">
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
