import { ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AppShell } from '../../components/common/AppShell'
import { dataService } from '../../lib/dataService'
import type { CmsContent } from '../../types/database'

export function FaqPage() {
  const [faqs, setFaqs] = useState<CmsContent[]>([])
  const [openId, setOpenId] = useState<string | null>(null)

  useEffect(() => {
    void dataService.listPublicFaq().then((list) => {
      setFaqs(list)
      if (list[0]) setOpenId(list[0].id)
    })
  }, [])

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Bantuan
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900 mt-1">
            Pertanyaan Umum (FAQ)
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Jawaban atas hal-hal yang sering ditanyakan orang tua mengenai
            asesmen, privasi data anak, dan laporan premium.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((item) => {
            const isOpen = openId === item.id
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-stone-200 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="font-semibold text-slate-900 text-sm sm:text-base">
                    {item.title}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-sm text-slate-600 leading-relaxed border-t border-stone-100 pt-3">
                    {item.body}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </AppShell>
  )
}
