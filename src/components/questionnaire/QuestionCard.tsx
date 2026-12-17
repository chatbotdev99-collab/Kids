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
    <div className="jurnal-card p-6 sm:p-8 border-l-[10px] border-l-[#2448C8]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        {dimensionName && (
          <span className="jurnal-tag bg-[#BFE3FF]">{dimensionName}</span>
        )}
        <span className="font-hand text-lg font-bold text-[#2448C8]">
          Pertanyaan {index + 1} dari {total}
          {question.is_required ? ' • Wajib' : ' • Opsional'}
        </span>
      </div>

      <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#17234D] leading-snug mb-3">
        {question.prompt}
      </h2>

      {question.help_text && (
        <div className="flex items-start gap-2 text-xs sm:text-sm text-[#56608A] bg-[#EEF3FF] border border-[#DCE6F7] rounded-lg p-3 mb-6">
          <Info className="w-4 h-4 text-[#2448C8] shrink-0 mt-0.5" />
          <span>{question.help_text}</span>
        </div>
      )}

      <div className="divide-y divide-[#DCE6F7] border-t border-b border-[#DCE6F7]">
        {options.map((option) => {
          const isSelected = selectedOptionId === option.id
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onSelect(option)}
              className={`w-full text-left py-3.5 transition flex items-center justify-between gap-3 cursor-pointer ${
                isSelected
                  ? 'bg-[#FFF06A] px-3.5 font-extrabold text-[#17234D] border-y-[1.5px] border-[#17234D]'
                  : 'px-1.5 hover:bg-[#EEF3FF]/70 text-[#17234D] font-semibold'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <span
                  className={`w-8 h-8 rounded-full border-2 border-[#17234D] flex items-center justify-center text-xs font-extrabold shrink-0 ${
                    isSelected
                      ? 'bg-[#2448C8] text-white'
                      : 'bg-white text-[#17234D]'
                  }`}
                >
                  {option.option_code}
                </span>
                <span className="text-sm sm:text-base">{option.label}</span>
              </div>
              {isSelected && (
                <CheckCircle2 className="w-5 h-5 text-[#2448C8] shrink-0" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
