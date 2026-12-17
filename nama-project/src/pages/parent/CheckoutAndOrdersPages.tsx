import {
  CheckCircle2,
  Clock,
  Receipt,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ParentLayout } from '../../components/common/ParentLayout'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import {
  formatCurrencyIDR,
  formatDateTimeID,
  ORDER_STATUS_LABELS,
} from '../../lib/utils/format'
import type {
  Entitlement,
  Order,
  OrderItem,
  Payment,
} from '../../types/database'

export function CheckoutPage() {
  const { orderId } = useParams()
  const { user, isDemoMode } = useAuth()
  const [detail, setDetail] = useState<{
    order: Order
    items: OrderItem[]
    payments: Payment[]
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [simulating, setSimulating] = useState(false)
  const [webhookMessage, setWebhookMessage] = useState<string | null>(null)

  const load = async () => {
    if (!user || !orderId) return
    const res = await dataService.getOrderDetail(user.id, orderId)
    setDetail(res)
    setLoading(false)
  }

  useEffect(() => {
    void load()
  }, [user?.id, orderId])

  const handleSimulateWebhook = async () => {
    if (!detail) return
    setSimulating(true)
    setWebhookMessage(null)
    try {
      const res = await dataService.simulateVerifiedPaymentWebhook({
        orderId: detail.order.id,
      })
      if (res.status === 'already_processed') {
        setWebhookMessage(
          'Idempotent check: Event webhook ini sudah diproses sebelumnya — entitlement tidak digandakan.'
        )
      } else {
        setWebhookMessage(
          `Webhook terverifikasi! Status pesanan berubah menjadi LUNAS dan ${res.granted} hak akses (entitlement) aktif.`
        )
      }
      await load()
    } finally {
      setSimulating(false)
    }
  }

  if (loading) {
    return (
      <ParentLayout>
        <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-slate-500">
          Memuat ringkasan checkout...
        </div>
      </ParentLayout>
    )
  }

  if (!detail) {
    return (
      <ParentLayout>
        <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-slate-500">
          Pesanan tidak ditemukan.
        </div>
      </ParentLayout>
    )
  }

  const { order, items } = detail
  const reportItem = items.find((i) => i.related_result_id)

  return (
    <ParentLayout>
      <div className="max-w-2xl space-y-6">
        <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500">Nomor Pesanan</div>
              <h1 className="text-xl font-extrabold text-slate-900">
                {order.order_number}
              </h1>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full ${
                order.status === 'paid'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              {order.status === 'paid' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Clock className="w-4 h-4" />
              )}
              <span>{ORDER_STATUS_LABELS[order.status] ?? order.status}</span>
            </span>
          </div>

          <div className="border-y border-stone-100 py-4 space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-4 text-sm"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {item.item_name_snapshot}
                  </div>
                  <div className="text-xs text-slate-500">
                    Qty: {item.quantity}
                  </div>
                </div>
                <div className="font-bold text-slate-900">
                  {formatCurrencyIDR(item.total_price_amount)}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-base font-extrabold text-slate-900">
            <span>Total Pembayaran</span>
            <span className="text-teal-800">
              {formatCurrencyIDR(order.total_amount)}
            </span>
          </div>

          {webhookMessage && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm rounded-2xl p-4">
              {webhookMessage}
            </div>
          )}

          {order.status === 'paid' ? (
            <div className="bg-teal-50 border border-teal-200 rounded-2xl p-5 space-y-3">
              <div className="font-bold text-teal-950 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-teal-700" />
                <span>Pembayaran Terverifikasi!</span>
              </div>
              <p className="text-xs text-teal-900/80">
                Hak akses telah aktif di akun Anda.
              </p>
              <div className="flex flex-wrap gap-2">
                {reportItem?.related_result_id ? (
                  <Link
                    to={`/app/reports/${reportItem.related_result_id}`}
                    className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl"
                  >
                    Buka Laporan Lengkap Sekarang
                  </Link>
                ) : (
                  <Link
                    to="/app/products"
                    className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl"
                  >
                    Akses Produk di Katalog
                  </Link>
                )}
                <Link
                  to="/app/orders"
                  className="border border-teal-200 bg-white text-teal-800 text-xs font-semibold px-4 py-2.5 rounded-xl"
                >
                  Lihat Riwayat Pembelian
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 text-xs text-slate-600 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <span>
                  Sesuai arsitektur keamanan, akses premium <strong>tidak</strong>{' '}
                  aktif hanya dari redirect browser. Status pesanan hanya
                  berubah menjadi <strong>Lunas</strong> setelah server
                  memverifikasi webhook resmi dari payment gateway.
                </span>
              </div>

              {isDemoMode && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                    <Sparkles className="w-4 h-4" />
                    <span>Simulasi Webhook Pembayaran (Mode Demo)</span>
                  </div>
                  <p className="text-xs text-amber-900/80">
                    Klik tombol di bawah untuk menyimulasikan webhook
                    terverifikasi dari payment gateway. Anda juga dapat
                    mengkliknya lebih dari sekali untuk menguji idempotency.
                  </p>
                  <button
                    type="button"
                    disabled={simulating}
                    onClick={() => void handleSimulateWebhook()}
                    className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm transition cursor-pointer"
                  >
                    {simulating
                      ? 'Memverifikasi Webhook...'
                      : 'Simulasikan Webhook Pembayaran Valid (Server-side)'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </ParentLayout>
  )
}

export function OrdersPage() {
  const { user } = useAuth()
  const [orders, setOrders] = useState<
    Array<{ order: Order; items: OrderItem[]; payments: Payment[] }>
  >([])
  const [entitlements, setEntitlements] = useState<Entitlement[]>([])

  useEffect(() => {
    if (!user) return
    void Promise.all([
      dataService.listOrders(user.id),
      dataService.listEntitlements(user.id),
    ]).then(([ord, ents]) => {
      setOrders(ord)
      setEntitlements(ents)
    })
  }, [user?.id])

  return (
    <ParentLayout>
      <div className="space-y-8 max-w-4xl">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Riwayat Pembelian &amp; Hak Akses
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Daftar pesanan dan produk digital/laporan yang aktif pada akun Anda.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="font-bold text-slate-900">
            Hak Akses Aktif ({entitlements.length})
          </h2>
          {entitlements.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-5 text-sm text-slate-500">
              Belum ada laporan premium atau produk digital aktif.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {entitlements.map((ent) => (
                <div
                  key={ent.id}
                  className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-emerald-900 uppercase">
                      {ent.entitlement_type.replace('_', ' ')}
                    </div>
                    <div className="text-xs text-emerald-800/80 mt-0.5">
                      Aktif sejak {formatDateTimeID(ent.starts_at)}
                    </div>
                  </div>
                  {ent.result_id ? (
                    <Link
                      to={`/app/reports/${ent.result_id}`}
                      className="text-xs font-semibold bg-emerald-700 text-white px-3 py-1.5 rounded-lg"
                    >
                      Buka Laporan
                    </Link>
                  ) : (
                    <Link
                      to="/app/products"
                      className="text-xs font-semibold bg-emerald-700 text-white px-3 py-1.5 rounded-lg"
                    >
                      Lihat Produk
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-bold text-slate-900">Daftar Pesanan</h2>
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 text-sm text-slate-500 flex items-center gap-3">
              <Receipt className="w-5 h-5 text-slate-400" />
              <span>Belum ada riwayat transaksi.</span>
            </div>
          ) : (
            orders.map(({ order, items }) => (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="font-bold text-slate-900 text-sm">
                    {order.order_number}
                  </div>
                  <div className="text-xs text-slate-600">
                    {items.map((i) => i.item_name_snapshot).join(', ')}
                  </div>
                  <div className="text-xs text-slate-400">
                    {formatDateTimeID(order.created_at)}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-bold text-teal-800 text-sm">
                      {formatCurrencyIDR(order.total_amount)}
                    </div>
                    <span
                      className={`text-[11px] font-semibold ${
                        order.status === 'paid'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {ORDER_STATUS_LABELS[order.status] ?? order.status}
                    </span>
                  </div>
                  <Link
                    to={`/app/checkout/${order.id}`}
                    className="text-xs font-semibold px-3.5 py-2 rounded-xl border border-stone-200 hover:bg-stone-50"
                  >
                    Detail
                  </Link>
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </ParentLayout>
  )
}
