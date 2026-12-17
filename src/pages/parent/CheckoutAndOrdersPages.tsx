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
        <div className="jurnal-card p-10 text-center text-[#56608A]">
          Memuat ringkasan checkout...
        </div>
      </ParentLayout>
    )
  }

  if (!detail) {
    return (
      <ParentLayout>
        <div className="jurnal-card p-10 text-center text-[#56608A]">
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
        <div className="jurnal-card border-l-[10px] border-l-[#2448C8] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="jurnal-label">Ringkasan Pesanan</div>
              <h1 className="font-display text-xl font-extrabold text-[#17234D]">
                {order.order_number}
              </h1>
            </div>
            <span
              className={`jurnal-tag ${
                order.status === 'paid' ? 'bg-[#B8F2D0]' : 'bg-[#FFF06A]'
              }`}
            >
              {order.status === 'paid' ? (
                <CheckCircle2 className="w-4 h-4 text-[#2448C8]" />
              ) : (
                <Clock className="w-4 h-4 text-[#17234D]" />
              )}
              <span>{ORDER_STATUS_LABELS[order.status] ?? order.status}</span>
            </span>
          </div>

          <div className="border-y border-[#DCE6F7] py-4 space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-4 text-sm"
              >
                <div>
                  <div className="font-bold text-[#17234D]">
                    {item.item_name_snapshot}
                  </div>
                  <div className="text-xs text-[#56608A]">
                    Qty: {item.quantity}
                  </div>
                </div>
                <div className="font-display font-extrabold text-[#17234D]">
                  {formatCurrencyIDR(item.total_price_amount)}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-base font-display font-extrabold text-[#17234D]">
            <span>Total Pembayaran</span>
            <span className="text-[#2448C8] text-xl">
              {formatCurrencyIDR(order.total_amount)}
            </span>
          </div>

          {webhookMessage && (
            <div className="bg-[#B8F2D0] border-[1.5px] border-[#17234D] text-[#17234D] text-xs sm:text-sm font-bold rounded-lg p-4">
              {webhookMessage}
            </div>
          )}

          {order.status === 'paid' ? (
            <div className="bg-[#B8F2D0]/70 border-[1.5px] border-[#17234D] rounded-xl p-5 space-y-3">
              <div className="font-display font-extrabold text-[#17234D] flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#2448C8]" />
                <span>Pembayaran Terverifikasi!</span>
              </div>
              <p className="text-xs text-[#17234D]/80">
                Hak akses telah aktif di akun Anda.
              </p>
              <div className="flex flex-wrap gap-2">
                {reportItem?.related_result_id ? (
                  <Link
                    to={`/app/reports/${reportItem.related_result_id}`}
                    className="jurnal-btn text-xs px-4 py-2.5"
                  >
                    Buka Laporan Lengkap Sekarang
                  </Link>
                ) : (
                  <Link
                    to="/app/products"
                    className="jurnal-btn text-xs px-4 py-2.5"
                  >
                    Akses Produk di Katalog
                  </Link>
                )}
                <Link
                  to="/app/orders"
                  className="jurnal-btn jurnal-btn-white text-xs px-4 py-2.5"
                >
                  Lihat Riwayat Pembelian
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-[#EEF3FF] border-[1.5px] border-[#17234D] rounded-xl p-4 text-xs text-[#17234D] flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#2448C8] shrink-0 mt-0.5" />
                <span>
                  Sesuai arsitektur keamanan, akses premium{' '}
                  <strong>tidak</strong> aktif hanya dari redirect browser.
                  Status pesanan hanya berubah menjadi <strong>Lunas</strong>{' '}
                  setelah server memverifikasi webhook resmi dari payment
                  gateway.
                </span>
              </div>

              {isDemoMode && (
                <div className="jurnal-note p-5 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-display font-extrabold text-[#17234D]">
                    <Sparkles className="w-4 h-4 text-[#2448C8]" />
                    <span>Simulasi Webhook Pembayaran (Mode Demo)</span>
                  </div>
                  <p className="text-xs text-[#17234D]">
                    Klik tombol di bawah untuk menyimulasikan webhook
                    terverifikasi dari payment gateway. Anda juga dapat
                    mengkliknya lebih dari sekali untuk menguji idempotency.
                  </p>
                  <button
                    type="button"
                    disabled={simulating}
                    onClick={() => void handleSimulateWebhook()}
                    className="jurnal-btn w-full py-3 text-sm"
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
          <div className="jurnal-label">Catatan Transaksi</div>
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Riwayat Pembelian &amp; Hak Akses
          </h1>
          <p className="text-sm text-[#56608A] mt-1">
            Daftar pesanan dan produk digital/laporan yang aktif pada akun Anda.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="font-display font-extrabold text-[#17234D]">
            Hak Akses Aktif ({entitlements.length})
          </h2>
          {entitlements.length === 0 ? (
            <div className="jurnal-card p-5 text-sm text-[#56608A]">
              Belum ada laporan premium atau produk digital aktif.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {entitlements.map((ent) => (
                <div
                  key={ent.id}
                  className="jurnal-card bg-[#B8F2D0] p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-extrabold text-[#17234D] uppercase">
                      {ent.entitlement_type.replace('_', ' ')}
                    </div>
                    <div className="text-xs text-[#17234D]/80 mt-0.5">
                      Aktif sejak {formatDateTimeID(ent.starts_at)}
                    </div>
                  </div>
                  {ent.result_id ? (
                    <Link
                      to={`/app/reports/${ent.result_id}`}
                      className="jurnal-btn text-xs px-3 py-1.5"
                    >
                      Buka Laporan
                    </Link>
                  ) : (
                    <Link
                      to="/app/products"
                      className="jurnal-btn text-xs px-3 py-1.5"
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
          <h2 className="font-display font-extrabold text-[#17234D]">
            Daftar Pesanan
          </h2>
          {orders.length === 0 ? (
            <div className="jurnal-card p-6 text-sm text-[#56608A] flex items-center gap-3">
              <Receipt className="w-5 h-5 text-[#2448C8]" />
              <span>Belum ada riwayat transaksi.</span>
            </div>
          ) : (
            orders.map(({ order, items }) => (
              <div
                key={order.id}
                className="jurnal-card p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="font-display font-extrabold text-[#17234D] text-sm">
                    {order.order_number}
                  </div>
                  <div className="text-xs text-[#56608A]">
                    {items.map((i) => i.item_name_snapshot).join(', ')}
                  </div>
                  <div className="text-xs text-[#56608A]">
                    {formatDateTimeID(order.created_at)}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-display font-extrabold text-[#2448C8] text-sm">
                      {formatCurrencyIDR(order.total_amount)}
                    </div>
                    <span
                      className={`jurnal-tag text-[11px] mt-1 ${
                        order.status === 'paid'
                          ? 'bg-[#B8F2D0]'
                          : 'bg-[#FFF06A]'
                      }`}
                    >
                      {ORDER_STATUS_LABELS[order.status] ?? order.status}
                    </span>
                  </div>
                  <Link
                    to={`/app/checkout/${order.id}`}
                    className="jurnal-btn jurnal-btn-white text-xs px-3.5 py-2"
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
