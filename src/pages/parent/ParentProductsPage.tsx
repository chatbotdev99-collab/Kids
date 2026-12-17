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
          <div className="jurnal-label">Perpustakaan Digital</div>
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Katalog Produk Edukasi
          </h1>
          <p className="text-sm text-[#56608A] mt-1">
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
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2448C8] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Katalog</span>
        </Link>

        {!product ? (
          <div className="jurnal-card p-8 text-sm text-[#56608A]">
            Produk tidak ditemukan.
          </div>
        ) : (
          <div className="jurnal-card p-6 sm:p-8 space-y-6 border-t-[10px] border-t-[#B8F2D0]">
            <div className="space-y-2">
              <span className="jurnal-tag bg-[#FFF06A]">
                {PRODUCT_TYPE_LABELS[product.product_type] ??
                  product.product_type}
              </span>
              <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
                {product.title}
              </h1>
              <p className="text-sm text-[#56608A] leading-relaxed">
                {product.description}
              </p>
            </div>

            {owned ? (
              <div className="bg-[#B8F2D0] border-[1.5px] border-[#17234D] rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2 font-display font-extrabold text-[#17234D]">
                  <CheckCircle2 className="w-5 h-5 text-[#2448C8]" />
                  <span>Anda Memiliki Akses Penuh ke Produk Ini</span>
                </div>
                <p className="text-xs text-[#17234D]/80">
                  Path konten digital: <code>{product.content_path}</code>
                </p>
                <button
                  type="button"
                  onClick={() =>
                    window.alert(
                      `Membuka materi digital: ${product.title}\n(Pada produksi, tautan ini mengambil Signed URL dari Supabase Storage.)`
                    )
                  }
                  className="jurnal-btn inline-flex items-center gap-2 text-xs px-4 py-2.5"
                >
                  <Download className="w-4 h-4" />
                  <span>Buka / Unduh Materi</span>
                </button>
              </div>
            ) : (
              <div className="pt-4 border-t border-[#DCE6F7] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-bold text-[#56608A]">Harga</div>
                  <div className="font-display text-2xl font-extrabold text-[#2448C8]">
                    {formatCurrencyIDR(product.price_amount)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={buying}
                  onClick={() => void handleCheckout()}
                  className="jurnal-btn inline-flex items-center gap-2 text-sm px-6 py-3"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {buying ? 'Membuat Pesanan...' : 'Lanjut ke Checkout'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </ParentLayout>
  )
}
