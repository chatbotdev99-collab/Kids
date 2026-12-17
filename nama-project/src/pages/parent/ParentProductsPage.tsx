import { ArrowLeft, CheckCircle2, Download, ShoppingBag } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ParentLayout } from '../../components/common/ParentLayout'
import { ProductCard } from '../../components/products/ProductCard'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import { formatCurrencyIDR, PRODUCT_TYPE_LABELS } from '../../lib/utils/format'
import type { Entitlement, Product } from '../../types/database'

export function ParentProductsPage() {
  const { user } = useAuth()
  const [products, setProducts] = useState<Product[]>([])
  const [entitlements, setEntitlements] = useState<Entitlement[]>([])

  useEffect(() => {
    if (!user) return
    void Promise.all([
      dataService.listPublishedProducts(),
      dataService.listEntitlements(user.id),
    ]).then(([prods, ents]) => {
      setProducts(prods)
      setEntitlements(ents)
    })
  }, [user?.id])

  const ownedProductIds = new Set(
    entitlements.map((e) => e.product_id).filter(Boolean)
  )

  return (
    <ParentLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Katalog Produk Edukasi
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Modul digital, e-book, worksheet, dan kelas video resmi milik kami.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {products.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              basePath="/app/products"
              owned={ownedProductIds.has(p.id)}
            />
          ))}
        </div>
      </div>
    </ParentLayout>
  )
}

export function ParentProductDetailPage() {
  const { slug } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [product, setProduct] = useState<Product | null>(null)
  const [owned, setOwned] = useState(false)
  const [buying, setBuying] = useState(false)

  useEffect(() => {
    if (!user || !slug) return
    void Promise.all([
      dataService.getProductBySlug(slug),
      dataService.listEntitlements(user.id),
    ]).then(([prod, ents]) => {
      setProduct(prod)
      if (prod) {
        setOwned(ents.some((e) => e.product_id === prod.id))
      }
    })
  }, [user?.id, slug])

  const handleCheckout = async () => {
    if (!user || !product) return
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
    <ParentLayout>
      <div className="max-w-3xl space-y-6">
        <Link
          to="/app/products"
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-teal-700"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Katalog</span>
        </Link>

        {!product ? (
          <div className="bg-white rounded-2xl p-8 border border-stone-200 text-sm text-slate-500">
            Produk tidak ditemukan.
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-teal-50 text-teal-800">
                {PRODUCT_TYPE_LABELS[product.product_type] ?? product.product_type}
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900">
                {product.title}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {product.description}
              </p>
            </div>

            {owned ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2 font-bold text-emerald-900">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                  <span>Anda Memiliki Akses Penuh ke Produk Ini</span>
                </div>
                <p className="text-xs text-emerald-900/80">
                  Path konten digital: <code>{product.content_path}</code>
                </p>
                <button
                  type="button"
                  onClick={() =>
                    window.alert(
                      `Membuka materi digital: ${product.title}\n(Pada produksi, tautan ini mengambil Signed URL dari Supabase Storage.)`
                    )
                  }
                  className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Buka / Unduh Materi</span>
                </button>
              </div>
            ) : (
              <div className="pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500">Harga</div>
                  <div className="text-2xl font-extrabold text-teal-800">
                    {formatCurrencyIDR(product.price_amount)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={buying}
                  onClick={() => void handleCheckout()}
                  className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold px-6 py-3 rounded-xl cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{buying ? 'Membuat Pesanan...' : 'Lanjut ke Checkout'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </ParentLayout>
  )
}
