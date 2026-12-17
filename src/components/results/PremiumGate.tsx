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
    <div className="jurnal-card overflow-hidden">
      <div className="bg-[#FFF06A] px-6 py-5 border-b-[1.5px] border-[#17234D] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white border-2 border-[#17234D] text-[#17234D] flex items-center justify-center shadow-[2px_2px_0_#17234D]">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-[#17234D]">
              Laporan Lengkap Personal (Premium)
            </h3>
            <p className="text-xs font-medium text-[#17234D]/80">
              Terkunci sampai pembayaran terverifikasi
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs font-bold text-[#56608A]">Akses selamanya</div>
          <div className="font-display text-2xl font-extrabold text-[#2448C8]">
            {formatCurrencyIDR(priceAmount)}
          </div>
        </div>
      </div>

      <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 items-center bg-white">
        <div className="space-y-3">
          <div className="font-hand text-xl font-bold text-[#2448C8]">
            Isi Laporan Lengkap:
          </div>
          <ul className="space-y-2.5 text-sm text-[#17234D]">
            {[
              'Rincian skor & grafik visual seluruh dimensi observasi',
              'Penjelasan ramah dan tidak menghakimi untuk setiap dimensi',
              'Strategi belajar personal sesuai usia & profil anak',
              'Ide rutinitas harian & rekomendasi aktivitas di rumah',
              'Opsi cetak / simpan PDF untuk dibagikan dengan pasangan atau guru',
            ].map((item, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#2448C8] shrink-0 mt-0.5 stroke-[3]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-[#EEF3FF] rounded-xl p-5 border-[1.5px] border-[#17234D] text-center space-y-4">
          <div className="jurnal-tag bg-[#B8F2D0] mx-auto">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Rekomendasi Personal</span>
          </div>
          <p className="text-xs text-[#56608A] leading-relaxed">
            Buka rincian lengkap hasil observasi ini untuk mendapatkan panduan
            praktis yang terstruktur.
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={onUnlockClick}
            className="jurnal-btn w-full py-3 px-5 text-sm"
          >
            {loading ? 'Membuat Pesanan...' : 'Buka Laporan Lengkap Sekarang'}
          </button>
        </div>
      </div>
    </div>
  )
}
