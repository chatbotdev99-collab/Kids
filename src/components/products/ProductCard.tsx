import { BookOpen, CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatCurrencyIDR, PRODUCT_TYPE_LABELS } from '../../lib/utils/format'
import type { Product } from '../../types/database'

interface ProductCardProps {
  product: Product
  basePath: '/produk' | '/app/products'
  owned?: boolean
}

const COVER_BG: Record<string, string> = {
  report: 'bg-[#FFF06A]',
  digital_bundle: 'bg-[#FFF06A]',
  ebook: 'bg-[#B8F2D0]',
  worksheet: 'bg-[#BFE3FF]',
  video: 'bg-[#FFC4DA]',
}

export function ProductCard({ product, basePath, owned }: ProductCardProps) {
  const coverClass = COVER_BG[product.product_type] ?? 'bg-[#B8F2D0]'

  return (
    <div className="jurnal-card flex flex-col overflow-hidden hover:-translate-y-0.5 transition">
      <div
        className={`h-36 ${coverClass} p-4 flex flex-col justify-between border-b-[1.5px] border-[#17234D] relative`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="jurnal-tag text-[11px]">
            {PRODUCT_TYPE_LABELS[product.product_type] ?? product.product_type}
          </span>
          {owned && (
            <span className="jurnal-tag bg-[#B8F2D0] text-[11px]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#2448C8]" />
              Dimiliki
            </span>
          )}
        </div>

        <div className="flex items-end justify-between">
          {product.age_min_years !== null && product.age_max_years !== null ? (
            <span className="text-xs font-extrabold text-[#17234D]">
              Usia {product.age_min_years}–{product.age_max_years} tahun
            </span>
          ) : (
            <span />
          )}
          <div className="jurnal-stamp">
            <BookOpen className="w-6 h-6 text-[#17234D]" />
          </div>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col bg-white">
        <h3 className="font-display font-extrabold text-[#17234D] leading-snug mb-2">
          {product.title}
        </h3>
        <p className="text-sm text-[#56608A] line-clamp-3 flex-1">
          {product.short_description}
        </p>

        <div className="mt-4 pt-4 border-t border-[#DCE6F7] flex items-center justify-between gap-2">
          <div className="font-display text-lg font-extrabold text-[#2448C8]">
            {formatCurrencyIDR(product.price_amount)}
          </div>
          <Link
            to={`${basePath}/${product.slug}`}
            className={`jurnal-btn text-xs px-3.5 py-2 ${
              owned ? 'jurnal-btn-yellow' : ''
            }`}
          >
            {owned ? 'Akses Materi' : 'Lihat Detail'}
          </Link>
        </div>
      </div>
    </div>
  )
}
