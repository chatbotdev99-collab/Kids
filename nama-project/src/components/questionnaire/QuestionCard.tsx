import { CheckCircle2, Info } from 'lucide-react'
import type { Question, QuestionOption } from '../../types/database'

interface QuestionCardProps {
  question: Question
  dimensionName?: string
  index: number
  total: number
  selectedOptionId: string | null
  onSelect: (option: QuestionOption) => void
}

export function QuestionCard({
  question,
  dimensionName,
  index,
  total,
  selectedOptionId,
  onSelect,
}: QuestionCardProps) {
  const options = question.options ?? []

  return (
    <div className="bg-white rounded-3xl border border-stone-200 shadow-sm p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        {dimensionName && (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-800">
            {dimensionName}
          </span>
        )}
        <span className="text-xs font-medium text-slate-400">
          Pertanyaan {index + 1} dari {total}
          {question.is_required ? ' • Wajib' : ' • Opsional'}
        </span>
      </div>

      <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug mb-3">
        {question.prompt}
      </h2>

      {question.help_text && (
        <div className="flex items-start gap-2 text-xs sm:text-sm text-slate-500 bg-stone-50 rounded-xl p-3 mb-6">
          <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
          <span>{question.help_text}</span>
        </div>
      )}

      <div className="space-y-2.5">
        {options.map((option) => {
          const isSelected = selectedOptionId === option.id
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onSelect(option)}
              className={`w-full text-left px-4 py-3.5 rounded-2xl border-2 transition flex items-center justify-between gap-3 cursor-pointer ${
                isSelected
                  ? 'border-teal-600 bg-teal-50/70 text-teal-950 font-semibold'
                  : 'border-stone-200 hover:border-teal-300 hover:bg-stone-50 text-slate-700'
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    isSelected
                      ? 'bg-teal-600 text-white'
                      : 'bg-stone-100 text-slate-600'
                  }`}
                >
                  {option.option_code}
                </span>
                <span className="text-sm sm:text-base">{option.label}</span>
              </div>
              {isSelected && (
                <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
