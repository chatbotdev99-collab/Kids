import { ArrowLeft, BookOpen, CheckCircle2, ShoppingBag } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '../../components/common/AppShell'
import { ProductCard } from '../../components/products/ProductCard'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import { formatCurrencyIDR, PRODUCT_TYPE_LABELS } from '../../lib/utils/format'
import type { Product } from '../../types/database'

export function PublicProductsPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [filterType, setFilterType] = useState<string>('all')

  useEffect(() => {
    void dataService.listPublishedProducts().then(setProducts)
  }, [])

  const filtered =
    filterType === 'all'
      ? products
      : products.filter((p) => p.product_type === filterType)

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Katalog Resmi
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900 mt-1">
            Produk Edukasi Digital
          </h1>
          <p className="text-slate-600 mt-2 max-w-2xl text-sm sm:text-base">
            Seluruh modul, e-book, worksheet, dan kelas video dikelola langsung
            oleh tim kami untuk mendukung proses belajar anak di rumah.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {['all', 'report', 'ebook', 'worksheet', 'video'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                filterType === t
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-white text-slate-600 border-stone-200 hover:border-teal-300'
              }`}
            >
              {t === 'all' ? 'Semua' : PRODUCT_TYPE_LABELS[t] ?? t}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              basePath="/produk"
            />
          ))}
        </div>
      </div>
    </AppShell>
  )
}

export function PublicProductDetailPage() {
  const { slug } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [buying, setBuying] = useState(false)

  useEffect(() => {
    if (!slug) return
    void dataService
      .getProductBySlug(slug)
      .then(setProduct)
      .finally(() => setLoading(false))
  }, [slug])

  const handleBuy = async () => {
    if (!product) return
    if (!user) {
      navigate(`/login?redirect=/app/products/${product.slug}`)
      return
    }
    setBuying(true)
    try {
      const order = await dataService.createCheckoutOrder({
        parentId: user.id,
        productId: product.id,
      })
      navigate(`/app/checkout/${order.id}`)
    } finally {
      setBuying(false)
    }
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <Link
          to="/produk"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-teal-700 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Katalog</span>
        </Link>

        {loading ? (
          <div className="bg-white rounded-3xl p-10 text-center text-slate-500 border border-stone-200">
            Memuat detail produk...
          </div>
        ) : !product ? (
          <div className="bg-white rounded-3xl p-10 text-center text-slate-500 border border-stone-200">
            Produk tidak ditemukan.
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
            <div className="bg-gradient-to-br from-teal-50 via-stone-50 to-amber-50 p-8 border-b border-stone-200">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-white text-teal-800 border border-teal-100">
                  {PRODUCT_TYPE_LABELS[product.product_type] ?? product.product_type}
                </span>
                {product.age_min_years !== null && product.age_max_years !== null && (
                  <span className="text-xs font-medium px-3 py-1 rounded-full bg-amber-100/70 text-amber-900">
                    Cocok untuk usia {product.age_min_years}–{product.age_max_years} tahun
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {product.title}
              </h1>
              <p className="text-slate-600 mt-2">{product.short_description}</p>
            </div>

            <div className="p-8 grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="md:col-span-2 space-y-5">
                <div>
                  <h2 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-teal-700" />
                    <span>Deskripsi Materi</span>
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {product.description}
                  </p>
                </div>

                {product.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {product.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-xs px-2.5 py-1 rounded-lg bg-stone-100 text-slate-600"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="space-y-2 pt-2">
                  {[
                    'Akses digital langsung di dashboard setelah pembayaran terverifikasi',
                    'Disusun dengan bahasa ramah orang tua & non-diagnostik',
                    'Dapat dipelajari kapan saja dari ponsel maupun komputer',
                  ].map((item, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-slate-600">
                      <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-stone-50 rounded-2xl p-5 border border-stone-200 h-fit space-y-4">
                <div>
                  <div className="text-xs text-slate-500">Harga Produk</div>
                  <div className="text-2xl font-extrabold text-teal-800 mt-0.5">
                    {formatCurrencyIDR(product.price_amount)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={buying}
                  onClick={() => void handleBuy()}
                  className="w-full py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {buying
                      ? 'Memproses...'
                      : user
                        ? 'Beli Sekarang'
                        : 'Masuk untuk Membeli'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  )
}
