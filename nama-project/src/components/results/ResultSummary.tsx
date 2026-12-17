import { ShieldAlert, Sparkles } from 'lucide-react'
import type { AssessmentResult } from '../../types/database'
import { formatDateID } from '../../lib/utils/format'

interface ResultSummaryProps {
  result: AssessmentResult
  childName: string
}

export function ResultSummary({ result, childName }: ResultSummaryProps) {
  const free = result.free_summary

  return (
    <div className="space-y-6">
      {/* Header card */}
      <div className="bg-gradient-to-br from-teal-700 to-teal-900 text-white rounded-3xl p-6 sm:p-8 shadow-sm">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium bg-white/15 px-3 py-1 rounded-full mb-3">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>{free.questionnaire_label}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold leading-tight mb-2">
          {free.headline || result.summary_title}
        </h1>
        <p className="text-teal-100 text-sm sm:text-base leading-relaxed max-w-2xl">
          {free.overview}
        </p>
        <div className="mt-5 flex flex-wrap gap-3 text-xs text-teal-100">
          <span className="bg-white/10 px-3 py-1.5 rounded-xl">
            Anak: <strong className="text-white">{childName}</strong>
          </span>
          <span className="bg-white/10 px-3 py-1.5 rounded-xl">
            Umur Snapshot: <strong className="text-white">{free.age_label}</strong>
          </span>
          <span className="bg-white/10 px-3 py-1.5 rounded-xl">
            Tanggal: <strong className="text-white">{formatDateID(result.generated_at)}</strong>
          </span>
        </div>
      </div>

      {/* Non-diagnostic disclaimer */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-amber-950 leading-relaxed">
          <strong className="block mb-0.5">Catatan Edukatif (Bukan Diagnosis)</strong>
          {result.disclaimer}
        </div>
      </div>

      {/* Free highlights */}
      {free.highlights && free.highlights.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {free.highlights.map((h) => (
            <div
              key={h.dimension_code}
              className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs"
            >
              <div className="text-xs font-semibold uppercase tracking-wide text-teal-700 mb-1">
                Ringkasan Area Observasi
              </div>
              <h3 className="font-bold text-slate-900 mb-2">
                {h.dimension_name}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {h.summary}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Starter tips */}
      {free.starter_tips && free.starter_tips.length > 0 && (
        <div className="bg-white rounded-2xl border border-stone-200 p-6">
          <h3 className="font-bold text-slate-900 mb-3">
            Saran Awal yang Dapat Dicoba di Rumah
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-700">
            {free.starter_tips.map((tip, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-teal-100 text-teal-800 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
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
