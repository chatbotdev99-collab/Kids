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
          <div className="jurnal-label">Bantuan</div>
          <h1 className="font-display text-3xl font-extrabold text-[#17234D]">
            Pertanyaan Umum (FAQ)
          </h1>
          <p className="text-sm text-[#56608A] mt-2">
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
                className="jurnal-card overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className={`w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer transition ${
                    isOpen ? 'bg-[#FFF06A]' : 'bg-white hover:bg-[#EEF3FF]/60'
                  }`}
                >
                  <span className="font-display font-bold text-[#17234D] text-sm sm:text-base">
                    {item.title}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-[#17234D] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-sm text-[#56608A] leading-relaxed border-t-[1.5px] border-[#17234D] pt-4 bg-white">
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
