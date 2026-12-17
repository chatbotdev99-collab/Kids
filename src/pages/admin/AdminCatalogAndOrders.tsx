import { Plus } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { AdminLayout } from '../../components/common/AdminLayout'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import {
  formatCurrencyIDR,
  formatDateTimeID,
  ORDER_STATUS_LABELS,
  PRODUCT_TYPE_LABELS,
  RECOMMENDATION_TYPE_LABELS,
} from '../../lib/utils/format'
import type {
  Order,
  OrderItem,
  Product,
  ProductType,
  Recommendation,
  RecommendationType,
} from '../../types/database'

export function AdminRecommendationsPage() {
  const { user } = useAuth()
  const [list, setList] = useState<Recommendation[]>([])
  const [code, setCode] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<RecommendationType>('activity')
  const [isPremium, setIsPremium] = useState(true)

  const load = async () => {
    setList(await dataService.adminListRecommendations())
  }

  useEffect(() => {
    void load()
  }, [])

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    await dataService.adminSaveRecommendation(user.id, {
      code: code.trim().toUpperCase(),
      title: title.trim(),
      description: description.trim(),
      recommendation_type: type,
      age_min_years: 1,
      age_max_years: 12,
      dimension_code: null,
      result_condition: {},
      is_premium: isPremium,
      is_active: true,
      display_order: list.length + 1,
    })
    setCode('')
    setTitle('')
    setDescription('')
    await load()
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <div className="jurnal-label">Saran Praktis</div>
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Pustaka Rekomendasi
          </h1>
          <p className="text-sm text-[#56608A]">
            Kelola saran strategi belajar, rutinitas, dan aktivitas yang
            dipasangkan dengan hasil observasi.
          </p>
        </div>

        <form onSubmit={handleCreate} className="jurnal-card p-5 space-y-3">
          <div className="font-display font-extrabold text-sm text-[#17234D] flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[#2448C8]" />
            <span>Tambah Rekomendasi</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Kode (mis. REC_READ_10)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="px-3 py-2 text-sm"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as RecommendationType)}
              className="px-3 py-2 text-sm"
            >
              {Object.entries(RECOMMENDATION_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 text-xs font-bold px-2">
              <input
                type="checkbox"
                checked={isPremium}
                onChange={(e) => setIsPremium(e.target.checked)}
              />
              <span>Khusus Laporan Premium</span>
            </label>
          </div>
          <input
            type="text"
            required
            placeholder="Judul rekomendasi"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            required
            placeholder="Penjelasan praktis bagi orang tua..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 text-sm"
          />
          <button type="submit" className="jurnal-btn text-xs px-4 py-2.5">
            Simpan Rekomendasi
          </button>
        </form>

        <div className="space-y-2.5">
          {list.map((rec) => (
            <div
              key={rec.id}
              className="jurnal-card p-4 flex flex-wrap items-start justify-between gap-3"
            >
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-display font-extrabold text-[#2448C8]">
                    {rec.code}
                  </span>
                  <span className="jurnal-tag bg-[#EEF3FF] text-[11px]">
                    {RECOMMENDATION_TYPE_LABELS[rec.recommendation_type] ??
                      rec.recommendation_type}
                  </span>
                  <span
                    className={`jurnal-tag text-[11px] ${
                      rec.is_premium ? 'bg-[#FFF06A]' : 'bg-[#B8F2D0]'
                    }`}
                  >
                    {rec.is_premium ? 'Premium' : 'Gratis'}
                  </span>
                </div>
                <div className="font-display font-extrabold text-sm text-[#17234D]">
                  {rec.title}
                </div>
                <p className="text-xs text-[#56608A]">{rec.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  )
}

export function AdminProductsPage() {
  const { user } = useAuth()
  const [products, setProducts] = useState<Product[]>([])
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [shortDesc, setShortDesc] = useState('')
  const [productType, setProductType] = useState<ProductType>('ebook')
  const [price, setPrice] = useState(79000)

  const load = async () => {
    setProducts(await dataService.adminListAllProducts())
  }

  useEffect(() => {
    void load()
  }, [])

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    await dataService.adminSaveProduct(user.id, {
      slug:
        slug.trim() ||
        title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, ''),
      title: title.trim(),
      short_description: shortDesc.trim(),
      description: shortDesc.trim(),
      product_type: productType,
      price_amount: Number(price),
      age_min_years: 1,
      age_max_years: 12,
      tags: [productType],
      is_published: true,
      is_active: true,
    })
    setTitle('')
    setSlug('')
    setShortDesc('')
    await load()
  }

  const togglePublish = async (p: Product) => {
    if (!user) return
    await dataService.adminSaveProduct(user.id, {
      id: p.id,
      slug: p.slug,
      title: p.title,
      short_description: p.short_description ?? '',
      description: p.description ?? '',
      product_type: p.product_type,
      price_amount: p.price_amount,
      age_min_years: p.age_min_years,
      age_max_years: p.age_max_years,
      tags: p.tags,
      is_published: !p.is_published,
      is_active: p.is_active,
    })
    await load()
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <div className="jurnal-label">Katalog Perusahaan</div>
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Produk Edukasi Perusahaan
          </h1>
          <p className="text-sm text-[#56608A]">
            Harga dan status produk dikelola langsung dari database/admin (tidak
            di-hardcode di frontend).
          </p>
        </div>

        <form onSubmit={handleCreate} className="jurnal-card p-5 space-y-3">
          <div className="font-display font-extrabold text-sm text-[#17234D]">
            Tambah Produk Digital Baru
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Judul Produk"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3 py-2 text-sm sm:col-span-2"
            />
            <select
              value={productType}
              onChange={(e) => setProductType(e.target.value as ProductType)}
              className="px-3 py-2 text-sm"
            >
              {Object.entries(PRODUCT_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Slug URL (opsional)"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={0}
              required
              placeholder="Harga (IDR)"
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="px-3 py-2 text-sm"
            />
            <button type="submit" className="jurnal-btn text-xs px-4 py-2">
              Simpan Produk
            </button>
          </div>
          <input
            type="text"
            required
            placeholder="Deskripsi singkat produk..."
            value={shortDesc}
            onChange={(e) => setShortDesc(e.target.value)}
            className="w-full px-3 py-2 text-sm"
          />
        </form>

        <div className="space-y-3">
          {products.map((p) => (
            <div
              key={p.id}
              className="jurnal-card p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="font-display font-extrabold text-sm text-[#17234D]">
                  {p.title}
                </div>
                <div className="text-xs text-[#56608A]">
                  {PRODUCT_TYPE_LABELS[p.product_type] ?? p.product_type} •{' '}
                  <strong className="text-[#2448C8]">
                    {formatCurrencyIDR(p.price_amount)}
                  </strong>{' '}
                  • /{p.slug}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void togglePublish(p)}
                className={`jurnal-btn text-xs px-3 py-1.5 ${
                  p.is_published ? 'jurnal-btn-yellow' : 'jurnal-btn-white'
                }`}
              >
                {p.is_published ? 'Dipublikasikan' : 'Draft'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  )
}

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<
    Array<{ order: Order; items: OrderItem[]; parentName: string }>
  >([])
  const [approvingId, setApprovingId] = useState<string | null>(null)

  const loadOrders = async () => {
    setOrders(await dataService.adminListAllOrders())
  }

  useEffect(() => {
    void loadOrders()
  }, [])

  const handleApprove = async (orderId: string, orderNumber: string) => {
    if (!window.confirm(`Konfirmasi pembayaran LUNAS untuk ${orderNumber}?`)) return
    setApprovingId(orderId)
    try {
      await dataService.adminApproveOrder(orderId)
      await loadOrders()
    } finally {
      setApprovingId(null)
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <div className="jurnal-label">Keuangan &amp; Transaksi</div>
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Daftar Pesanan &amp; Pembayaran
          </h1>
          <p className="text-sm text-[#56608A]">
            Pantau pesanan laporan premium dan produk edukasi digital.
          </p>
        </div>

        {orders.length === 0 ? (
          <div className="jurnal-card p-8 text-center text-sm text-[#56608A]">
            Belum ada pesanan tercatat.
          </div>
        ) : (
          <div className="jurnal-card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#E4ECFD] border-b-[1.5px] border-[#17234D] text-xs font-extrabold text-[#17234D] uppercase">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Orang Tua</th>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE6F7]">
                {orders.map(({ order, items, parentName }) => (
                  <tr key={order.id}>
                    <td className="px-4 py-3 font-display font-extrabold text-[#17234D]">
                      {order.order_number}
                    </td>
                    <td className="px-4 py-3 text-[#56608A]">{parentName}</td>
                    <td className="px-4 py-3 text-[#56608A]">
                      {items.map((i) => i.item_name_snapshot).join(', ')}
                    </td>
                    <td className="px-4 py-3 font-display font-extrabold text-[#2448C8]">
                      {formatCurrencyIDR(order.total_amount)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`jurnal-tag text-[11px] ${
                          order.status === 'paid'
                            ? 'bg-[#B8F2D0]'
                            : 'bg-[#FFF06A]'
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.status] ?? order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#56608A]">
                      {formatDateTimeID(order.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      {order.status === 'pending' ? (
                        <button
                          type="button"
                          disabled={approvingId === order.id}
                          onClick={() =>
                            void handleApprove(order.id, order.order_number)
                          }
                          className="jurnal-btn jurnal-btn-yellow text-xs px-3 py-1.5"
                        >
                          {approvingId === order.id ? 'Memproses...' : 'ACC Lunas'}
                        </button>
                      ) : (
                        <span className="text-xs text-[#56608A]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
