export function formatCurrencyIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDateID(isoDate: string | null | undefined): string {
  if (!isoDate) return '-'
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return isoDate
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function formatDateTimeID(isoDate: string | null | undefined): string {
  if (!isoDate) return '-'
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return isoDate
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function generateOrderNumber(): string {
  const now = new Date()
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `ORD-${ymd}-${rand}`
}

export const PRODUCT_TYPE_LABELS: Record<string, string> = {
  report: 'Laporan Premium',
  ebook: 'E-Book',
  video: 'Kelas Video',
  course: 'Kelas Online',
  worksheet: 'Worksheet Cetak',
  digital_bundle: 'Paket Digital',
  physical: 'Produk Fisik',
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Menunggu Pembayaran',
  paid: 'Lunas',
  failed: 'Gagal',
  cancelled: 'Dibatalkan',
  refunded: 'Dikembalikan',
}

export const RECOMMENDATION_TYPE_LABELS: Record<string, string> = {
  learning_strategy: 'Strategi Belajar',
  activity: 'Aktivitas Rumah',
  routine: 'Ide Rutinitas',
  parenting_tip: 'Tips Orang Tua',
  professional_support: 'Diskusi Profesional',
  learning_material: 'Materi Belajar',
}
