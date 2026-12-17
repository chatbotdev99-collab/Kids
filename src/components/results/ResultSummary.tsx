import { ShieldAlert, Sparkles } from 'lucide-react'
import { formatDateID } from '../../lib/utils/format'
import type { AssessmentResult } from '../../types/database'

interface ResultSummaryProps {
  result: AssessmentResult
  childName: string
}

export function ResultSummary({ result, childName }: ResultSummaryProps) {
  const free = result.free_summary

  return (
    <div className="space-y-6">
      {/* Header card — Jurnal Tumbuh Ink & Pen */}
      <div className="bg-[#2448C8] text-white rounded-xl border-2 border-[#17234D] shadow-[6px_6px_0_#17234D] p-6 sm:p-8">
        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-[#FFF06A] text-[#17234D] border-[1.5px] border-[#17234D] px-3 py-1 rounded mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{free.questionnaire_label}</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight mb-2">
          {free.headline || result.summary_title}
        </h1>
        <p className="text-blue-100 text-sm sm:text-base leading-relaxed max-w-2xl">
          {free.overview}
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5 text-xs">
          <span className="bg-white text-[#17234D] border-[1.5px] border-[#17234D] px-3 py-1.5 rounded-md font-bold">
            Anak: {childName}
          </span>
          <span className="bg-[#B8F2D0] text-[#17234D] border-[1.5px] border-[#17234D] px-3 py-1.5 rounded-md font-bold">
            Umur Snapshot: {free.age_label}
          </span>
          <span className="bg-[#BFE3FF] text-[#17234D] border-[1.5px] border-[#17234D] px-3 py-1.5 rounded-md font-bold">
            Tanggal: {formatDateID(result.generated_at)}
          </span>
        </div>
      </div>

      {/* Non-diagnostic sticky note disclaimer */}
      <div className="jurnal-note p-5 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-[#2448C8] shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-[#17234D] leading-relaxed">
          <strong className="font-display block mb-0.5">
            Catatan Edukatif (Bukan Diagnosis)
          </strong>
          {result.disclaimer}
        </div>
      </div>

      {/* Free highlights */}
      {free.highlights && free.highlights.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {free.highlights.map((h, idx) => (
            <div
              key={h.dimension_code}
              className={`jurnal-card p-5 border-t-[8px] ${
                idx % 2 === 0 ? 'border-t-[#B8F2D0]' : 'border-t-[#BFE3FF]'
              }`}
            >
              <div className="font-hand text-lg font-bold text-[#2448C8] mb-0.5">
                Ringkasan Area Observasi
              </div>
              <h3 className="font-display font-extrabold text-[#17234D] mb-2">
                {h.dimension_name}
              </h3>
              <p className="text-sm text-[#56608A] leading-relaxed">
                {h.summary}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Starter tips */}
      {free.starter_tips && free.starter_tips.length > 0 && (
        <div className="jurnal-card p-6">
          <div className="font-hand text-xl font-bold text-[#2448C8]">
            Bisa dicoba hari ini
          </div>
          <h3 className="font-display font-extrabold text-lg text-[#17234D] mb-3">
            Saran Awal yang Dapat Dicoba di Rumah
          </h3>
          <ul className="space-y-2.5 text-sm text-[#17234D]">
            {free.starter_tips.map((tip, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#FFF06A] border-[1.5px] border-[#17234D] text-[#17234D] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
