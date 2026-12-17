import { BookOpen, CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatCurrencyIDR, PRODUCT_TYPE_LABELS } from '../../lib/utils/format'
import type { Product } from '../../types/database'

interface ProductCardProps {
  product: Product
  basePath: '/produk' | '/app/products'
  owned?: boolean
}

export function ProductCard({ product, basePath, owned }: ProductCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-stone-200 hover:border-teal-300 hover:shadow-md transition flex flex-col overflow-hidden">
      <div className="h-36 bg-gradient-to-br from-teal-50 via-stone-50 to-amber-50 p-5 flex flex-col justify-between border-b border-stone-100">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/90 text-teal-800 border border-teal-100">
            {PRODUCT_TYPE_LABELS[product.product_type] ?? product.product_type}
          </span>
          {owned && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Dimiliki
            </span>
          )}
        </div>
        <div className="flex items-center justify-between">
          <BookOpen className="w-7 h-7 text-teal-700/70" />
          {product.age_min_years !== null && product.age_max_years !== null && (
            <span className="text-xs font-medium text-slate-600">
              Usia {product.age_min_years}–{product.age_max_years} tahun
            </span>
          )}
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <h3 className="font-bold text-slate-900 leading-snug mb-2">
          {product.title}
        </h3>
        <p className="text-sm text-slate-600 line-clamp-3 flex-1">
          {product.short_description}
        </p>

        <div className="mt-4 pt-4 border-t border-stone-100 flex items-center justify-between gap-2">
          <div className="font-extrabold text-teal-800">
            {formatCurrencyIDR(product.price_amount)}
          </div>
          <Link
            to={`${basePath}/${product.slug}`}
            className="text-xs font-semibold px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white transition"
          >
            {owned ? 'Akses Materi' : 'Lihat Detail'}
          </Link>
        </div>
      </div>
    </div>
  )
}
