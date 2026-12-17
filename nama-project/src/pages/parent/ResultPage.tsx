import { ArrowRight, CheckCircle2, FileText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ParentLayout } from '../../components/common/ParentLayout'
import { ProductCard } from '../../components/products/ProductCard'
import { PremiumGate } from '../../components/results/PremiumGate'
import { ResultSummary } from '../../components/results/ResultSummary'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import type {
  AssessmentAttempt,
  AssessmentResult,
  Product,
  ResultDimension,
} from '../../types/database'

export function ResultPage() {
  const { resultId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [result, setResult] = useState<AssessmentResult | null>(null)
  const [attempt, setAttempt] = useState<AssessmentAttempt | null>(null)
  const [dimensions, setDimensions] = useState<ResultDimension[]>([])
  const [hasPremium, setHasPremium] = useState(false)
  const [products, setProducts] = useState<Product[]>([])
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
        const repProd =
          allProducts.find((p) => p.product_type === 'report') ?? null
        setReportProduct(repProd)
        const ageYears = detail?.attempt?.age_years_snapshot
        const recommended = allProducts.filter((p) => {
          if (p.product_type === 'report') return false
          if (ageYears == null) return true
          if (p.age_min_years !== null && ageYears < p.age_min_years)
            return false
          if (p.age_max_years !== null && ageYears > p.age_max_years)
            return false
          return true
        })
        setProducts(recommended)
      })
      .finally(() => setLoading(false))
  }, [user?.id, resultId])

  const handleUnlockPremium = async () => {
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
          Memuat ringkasan hasil observasi...
        </div>
      </ParentLayout>
    )
  }

  if (!result) {
    return (
      <ParentLayout>
        <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-slate-500">
          Hasil asesmen tidak ditemukan.
        </div>
      </ParentLayout>
    )
  }

  return (
    <ParentLayout>
      <div className="max-w-4xl space-y-8">
        <ResultSummary
          result={result}
          childName={attempt?.child_name_snapshot ?? 'Anak'}
        />

        {/* Premium section or unlocked banner */}
        {hasPremium ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-emerald-950">
                  Laporan Lengkap Sudah Terbuka
                </h3>
                <p className="text-xs sm:text-sm text-emerald-900/80">
                  Akses rincian {dimensions.length} dimensi, grafik profil,
                  strategi belajar, dan opsi cetak PDF.
                </p>
              </div>
            </div>
            <Link
              to={`/app/reports/${result.id}`}
              className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition"
            >
              <FileText className="w-4 h-4" />
              <span>Buka Laporan Lengkap</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          reportProduct && (
            <PremiumGate
              priceAmount={reportProduct.price_amount}
              loading={creatingOrder}
              onUnlockClick={() => void handleUnlockPremium()}
            />
          )
        )}

        {/* Recommended Company Products */}
        {products.length > 0 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Rekomendasi Produk Edukasi Sesuai Usia Anak
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Materi digital resmi yang relevan dengan tahap usia{' '}
                {attempt?.child_name_snapshot}.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {products.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  basePath="/app/products"
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </ParentLayout>
  )
}
