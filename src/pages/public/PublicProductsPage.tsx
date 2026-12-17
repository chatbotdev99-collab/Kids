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
          <div className="jurnal-label">Katalog Resmi</div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#17234D]">
            Produk Edukasi Digital
          </h1>
          <p className="text-[#56608A] mt-2 max-w-2xl text-sm sm:text-base">
            Seluruh modul, e-book, worksheet, dan kelas video dikelola langsung
            oleh tim kami untuk mendukung proses belajar anak di rumah.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {['all', 'report', 'digital_bundle', 'ebook', 'worksheet', 'video'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`jurnal-btn text-xs px-4 py-2 ${
                filterType === t ? 'jurnal-btn-yellow' : 'jurnal-btn-white'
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
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2448C8] hover:underline mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Katalog</span>
        </Link>

        {loading ? (
          <div className="jurnal-card p-10 text-center text-[#56608A]">
            Memuat detail produk...
          </div>
        ) : !product ? (
          <div className="jurnal-card p-10 text-center text-[#56608A]">
            Produk tidak ditemukan.
          </div>
        ) : (
          <div className="jurnal-card overflow-hidden">
            <div className="bg-[#B8F2D0] p-8 border-b-[1.5px] border-[#17234D]">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="jurnal-tag">
                  {PRODUCT_TYPE_LABELS[product.product_type] ??
                    product.product_type}
                </span>
                {product.age_min_years !== null &&
                  product.age_max_years !== null && (
                    <span className="jurnal-tag bg-[#FFF06A]">
                      Cocok untuk usia {product.age_min_years}–
                      {product.age_max_years} tahun
                    </span>
                  )}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#17234D]">
                {product.title}
              </h1>
              <p className="text-[#17234D]/80 mt-2">{product.short_description}</p>
            </div>

            <div className="p-8 grid grid-cols-1 md:grid-cols-3 gap-8 bg-white">
              <div className="md:col-span-2 space-y-5">
                <div>
                  <h2 className="font-display font-extrabold text-[#17234D] mb-2 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#2448C8]" />
                    <span>Deskripsi Materi</span>
                  </h2>
                  <p className="text-sm text-[#56608A] leading-relaxed">
                    {product.description}
                  </p>
                </div>

                {product.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {product.tags.map((tag) => (
                      <span
                        key={tag}
                        className="jurnal-tag text-[11px] bg-[#EEF3FF]"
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
                    <div
                      key={i}
                      className="flex items-start gap-2 text-xs text-[#17234D]"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#2448C8] shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#EEF3FF] rounded-xl p-5 border-[1.5px] border-[#17234D] h-fit space-y-4">
                <div>
                  <div className="text-xs font-bold text-[#56608A]">
                    Harga Produk
                  </div>
                  <div className="font-display text-2xl font-extrabold text-[#2448C8] mt-0.5">
                    {formatCurrencyIDR(product.price_amount)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={buying}
                  onClick={() => void handleBuy()}
                  className="jurnal-btn w-full py-3 px-4 text-sm flex items-center justify-center gap-2"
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
