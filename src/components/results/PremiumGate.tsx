import { Check, Lock, Sparkles } from 'lucide-react'
import { formatCurrencyIDR } from '../../lib/utils/format'

interface PremiumGateProps {
  priceAmount: number
  loading?: boolean
  onUnlockClick: () => void
}

export function PremiumGate({
  priceAmount,
  loading,
  onUnlockClick,
}: PremiumGateProps) {
  return (
    <div className="bg-white rounded-3xl border-2 border-teal-200 overflow-hidden shadow-sm">
      <div className="bg-teal-50/80 px-6 py-5 border-b border-teal-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-teal-600 text-white flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900">
              Laporan Lengkap Personal (Premium)
            </h3>
            <p className="text-xs text-slate-600">
              Terkunci sampai pembayaran terverifikasi
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">Akses selamanya</div>
          <div className="text-xl font-extrabold text-teal-800">
            {formatCurrencyIDR(priceAmount)}
          </div>
        </div>
      </div>

      <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        <div className="space-y-3">
          <div className="text-sm font-semibold text-slate-800">
            Yang Anda dapatkan di Laporan Lengkap:
          </div>
          <ul className="space-y-2 text-sm text-slate-600">
            {[
              'Rincian skor & grafik visual seluruh dimensi observasi',
              'Penjelasan ramah dan tidak menghakimi untuk setiap dimensi',
              'Strategi belajar personal sesuai usia & profil anak',
              'Ide rutinitas harian & rekomendasi aktivitas di rumah',
              'Opsi cetak / simpan PDF untuk dibagikan dengan pasangan atau guru',
            ].map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <Check className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-stone-50 rounded-2xl p-5 border border-stone-200 text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-100 px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Rekomendasi Personal</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Buka rincian lengkap hasil observasi ini untuk mendapatkan panduan
            praktis yang terstruktur.
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={onUnlockClick}
            className="w-full py-3 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold text-sm shadow-sm transition cursor-pointer"
          >
            {loading ? 'Membuat Pesanan...' : 'Buka Laporan Lengkap Sekarang'}
          </button>
        </div>
      </div>
    </div>
  )
}
