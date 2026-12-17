interface ProgressBarProps {
  current: number
  total: number
  label?: string
}

export function ProgressBar({ current, total, label }: ProgressBarProps) {
  const pct = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-bold text-[#17234D]">
        <span>{label ?? 'Progres Pengisian'}</span>
        <span className="text-[#2448C8]">
          {current} / {total} terjawab ({pct}%)
        </span>
      </div>
      <div className="h-4 w-full bg-white border-[1.5px] border-[#17234D] rounded-[4px] overflow-hidden shadow-[2px_2px_0_rgba(23,35,77,0.14)]">
        <div
          className="h-full bg-[#2448C8] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
