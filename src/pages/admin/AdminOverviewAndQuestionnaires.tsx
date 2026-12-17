import {
  Archive,
  CheckCircle2,
  ClipboardList,
  Copy,
  Package,
  Plus,
  Receipt,
  Users,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { AdminLayout } from '../../components/common/AdminLayout'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import { formatCurrencyIDR, formatDateTimeID } from '../../lib/utils/format'
import type {
  AssessmentDimension,
  Question,
  QuestionnaireTemplate,
  QuestionnaireVersion,
  ScoringThresholdRule,
} from '../../types/database'

export function AdminDashboardPage() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalChildren: 0,
    completedAssessments: 0,
    paidOrders: 0,
    totalRevenue: 0,
    activeProducts: 0,
  })

  useEffect(() => {
    void dataService.adminGetOverview().then(setStats)
  }, [])

  const cards = [
    {
      label: 'Total Pengguna',
      value: stats.totalUsers,
      icon: Users,
      bg: 'bg-[#BFE3FF]',
    },
    {
      label: 'Asesmen Selesai',
      value: stats.completedAssessments,
      icon: ClipboardList,
      bg: 'bg-[#B8F2D0]',
    },
    {
      label: 'Pesanan Lunas',
      value: stats.paidOrders,
      icon: Receipt,
      bg: 'bg-[#FFF06A]',
    },
    {
      label: 'Total Pendapatan',
      value: formatCurrencyIDR(stats.totalRevenue),
      icon: Package,
      bg: 'bg-[#FFC4DA]',
    },
  ]

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <div className="jurnal-label">Panel Operasional</div>
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Ringkasan Admin
          </h1>
          <p className="text-sm text-[#56608A]">
            Pantau operasional kuesioner, katalog produk edukasi, dan transaksi.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((c) => {
            const Icon = c.icon
            return (
              <div
                key={c.label}
                className={`${c.bg} rounded-lg border-[1.5px] border-[#17234D] shadow-[4px_4px_0_rgba(23,35,77,0.18)] p-5 space-y-2`}
              >
                <div className="flex items-center justify-between text-[#17234D]">
                  <span className="text-xs font-bold">{c.label}</span>
                  <Icon className="w-4 h-4 text-[#2448C8]" />
                </div>
                <div className="font-display text-2xl font-extrabold text-[#17234D] truncate">
                  {c.value}
                </div>
              </div>
            )
          })}
        </div>

        <div className="jurnal-note p-5 text-xs sm:text-sm text-[#17234D] space-y-1">
          <div className="font-display font-extrabold">
            Catatan Tata Kelola Privasi
          </div>
          <p>
            Sesuai PRD, admin mengelola struktur kuesioner, konten, produk, dan
            pesanan tanpa membuka jawaban mentah anak secara bebas. Semua
            perubahan penting dicatat pada Audit Logs.
          </p>
        </div>
      </div>
    </AdminLayout>
  )
}

export function AdminQuestionnairesPage() {
  const { user } = useAuth()
  const [templates, setTemplates] = useState<QuestionnaireTemplate[]>([])
  const [versions, setVersions] = useState<QuestionnaireVersion[]>([])
  const [questions, setQuestions] = useState<Question[]>([])

  const load = async () => {
    const data = await dataService.adminListQuestionnaires()
    setTemplates(data.templates)
    setVersions(data.versions)
    setQuestions(data.questions)
  }

  useEffect(() => {
    void load()
  }, [])

  const handleCreateDraft = async (
    templateId: string,
    cloneFromVersionId?: string
  ) => {
    if (!user) return
    await dataService.adminCreateDraftVersion(
      user.id,
      templateId,
      cloneFromVersionId
    )
    await load()
  }

  const handleStatus = async (
    versionId: string,
    status: 'draft' | 'published' | 'archived'
  ) => {
    if (!user) return
    await dataService.adminUpdateVersionStatus(user.id, versionId, status)
    await load()
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <div className="jurnal-label">Manajemen Instrumen</div>
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Kuesioner &amp; Versi
          </h1>
          <p className="text-sm text-[#56608A]">
            Kelola Model A (1–5 thn) dan Model B (6–12 thn). Menerbitkan versi
            baru tidak akan mengubah snapshot hasil asesmen lama.
          </p>
        </div>

        <div className="space-y-6">
          {templates.map((tpl) => {
            const tplVersions = versions.filter((v) => v.template_id === tpl.id)
            const latestVer = tplVersions[0]
            return (
              <div
                key={tpl.id}
                className={`jurnal-card p-6 space-y-4 border-t-[8px] ${
                  tpl.code === 'MODEL_A_1_5'
                    ? 'border-t-[#B8F2D0]'
                    : 'border-t-[#BFE3FF]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="jurnal-tag bg-[#EEF3FF] text-[11px] mb-1.5">
                      {tpl.code} • Usia {tpl.age_min_years}–{tpl.age_max_years}{' '}
                      Tahun
                    </div>
                    <h2 className="font-display text-lg font-extrabold text-[#17234D]">
                      {tpl.name}
                    </h2>
                    <p className="text-xs text-[#56608A] mt-0.5">
                      {tpl.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCreateDraft(tpl.id, latestVer?.id)
                    }
                    className="jurnal-btn inline-flex items-center gap-1.5 text-xs px-3.5 py-2"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Buat Versi Draft Baru (Kloning)</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {tplVersions.map((ver) => {
                    const qCount = questions.filter(
                      (q) => q.questionnaire_version_id === ver.id && q.is_active
                    ).length
                    return (
                      <div
                        key={ver.id}
                        className="rounded-lg border-[1.5px] border-[#17234D] bg-[#FFFEFA] p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-display font-bold text-sm text-[#17234D]">
                            v{ver.version_number} — {ver.title}
                          </div>
                          <div className="text-xs text-[#56608A]">
                            {qCount} pertanyaan aktif • Status:{' '}
                            <strong className="uppercase text-[#2448C8]">
                              {ver.status}
                            </strong>
                            {ver.published_at
                              ? ` • Dipublikasikan ${formatDateTimeID(
                                  ver.published_at
                                )}`
                              : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {ver.status !== 'published' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleStatus(ver.id, 'published')
                              }
                              className="jurnal-btn jurnal-btn-yellow inline-flex items-center gap-1 text-xs px-3 py-1.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Publish</span>
                            </button>
                          )}
                          {ver.status !== 'archived' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleStatus(ver.id, 'archived')
                              }
                              className="jurnal-btn jurnal-btn-white inline-flex items-center gap-1 text-xs px-3 py-1.5"
                            >
                              <Archive className="w-3.5 h-3.5" />
                              <span>Arsipkan</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </AdminLayout>
  )
}

export function AdminQuestionsPage() {
  const { user } = useAuth()
  const [versions, setVersions] = useState<QuestionnaireVersion[]>([])
  const [dimensions, setDimensions] = useState<AssessmentDimension[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [selectedVersionId, setSelectedVersionId] = useState<string>('')

  const [code, setCode] = useState('')
  const [prompt, setPrompt] = useState('')
  const [helpText, setHelpText] = useState('')
  const [dimId, setDimId] = useState('')
  const [reverseScored, setReverseScored] = useState(false)

  const load = async () => {
    const data = await dataService.adminListQuestionnaires()
    setVersions(data.versions)
    setDimensions(data.dimensions)
    setQuestions(data.questions)
    if (!selectedVersionId && data.versions[0]) {
      setSelectedVersionId(data.versions[0].id)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const verDimensions = dimensions.filter(
    (d) => d.questionnaire_version_id === selectedVersionId
  )
  const verQuestions = questions
    .filter((q) => q.questionnaire_version_id === selectedVersionId)
    .sort((a, b) => a.display_order - b.display_order)

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    if (!user || !selectedVersionId) return
    await dataService.adminSaveQuestion(user.id, {
      questionnaire_version_id: selectedVersionId,
      dimension_id: dimId || verDimensions[0]?.id || null,
      question_code: code.trim().toUpperCase(),
      prompt: prompt.trim(),
      help_text: helpText.trim() || null,
      reverse_scored: reverseScored,
      is_required: true,
      display_order: verQuestions.length + 1,
      is_active: true,
    })
    setCode('')
    setPrompt('')
    setHelpText('')
    setReverseScored(false)
    await load()
  }

  const handleToggleActive = async (q: Question) => {
    if (!user) return
    await dataService.adminSaveQuestion(user.id, {
      id: q.id,
      questionnaire_version_id: q.questionnaire_version_id,
      dimension_id: q.dimension_id,
      question_code: q.question_code,
      prompt: q.prompt,
      help_text: q.help_text,
      reverse_scored: q.reverse_scored,
      is_required: q.is_required,
      display_order: q.display_order,
      is_active: !q.is_active,
    })
    await load()
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="jurnal-label">Daftar Butir Observasi</div>
            <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
              Bank Pertanyaan
            </h1>
            <p className="text-sm text-[#56608A]">
              Pertanyaan yang pernah dipakai tidak dihapus permanen; gunakan
              tombol Arsip/Aktif.
            </p>
          </div>
          <select
            value={selectedVersionId}
            onChange={(e) => setSelectedVersionId(e.target.value)}
            className="px-3.5 py-2 text-sm font-bold"
          >
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                v{v.version_number} — {v.title} ({v.status})
              </option>
            ))}
          </select>
        </div>

        {/* Add form */}
        <form onSubmit={handleAdd} className="jurnal-card p-5 space-y-4">
          <div className="font-display font-extrabold text-sm text-[#17234D] flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[#2448C8]" />
            <span>Tambah Pertanyaan Baru (Skala Likert 1–5)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Kode (mis. A11)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="px-3 py-2 text-sm"
            />
            <select
              value={dimId}
              onChange={(e) => setDimId(e.target.value)}
              className="px-3 py-2 text-sm sm:col-span-2"
            >
              {verDimensions.map((d) => (
                <option key={d.id} value={d.id}>
                  Dimensi: {d.name} ({d.code})
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            required
            placeholder="Teks pernyataan observasi yang ramah orang tua..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="w-full px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              placeholder="Teks bantuan/contoh (opsional)"
              value={helpText}
              onChange={(e) => setHelpText(e.target.value)}
              className="flex-1 min-w-[220px] px-3 py-2 text-sm"
            />
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#17234D]">
              <input
                type="checkbox"
                checked={reverseScored}
                onChange={(e) => setReverseScored(e.target.checked)}
              />
              <span>Reverse Scored (6 - nilai)</span>
            </label>
            <button type="submit" className="jurnal-btn text-xs px-4 py-2.5">
              Simpan Pertanyaan
            </button>
          </div>
        </form>

        {/* List */}
        <div className="space-y-2.5">
          {verQuestions.map((q) => {
            const dim = verDimensions.find((d) => d.id === q.dimension_id)
            return (
              <div
                key={q.id}
                className={`jurnal-card p-4 flex flex-wrap items-center justify-between gap-3 ${
                  q.is_active ? '' : 'opacity-60 bg-[#EEF3FF]'
                }`}
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-display font-extrabold text-[#2448C8]">
                      #{q.display_order} [{q.question_code}]
                    </span>
                    {dim && (
                      <span className="jurnal-tag bg-[#BFE3FF] text-[11px]">
                        {dim.name}
                      </span>
                    )}
                    {q.reverse_scored && (
                      <span className="jurnal-tag bg-[#FFF06A] text-[11px]">
                        Reverse Scored
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-[#17234D]">
                    {q.prompt}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleActive(q)}
                  className="jurnal-btn jurnal-btn-white text-xs px-3 py-1.5"
                >
                  {q.is_active ? 'Arsipkan' : 'Aktifkan Kembali'}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </AdminLayout>
  )
}

export function AdminScoringPage() {
  const { user } = useAuth()
  const [rules, setRules] = useState<ScoringThresholdRule[]>([])
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    void dataService.adminGetScoringThresholds().then(setRules)
  }, [])

  const handleSave = async () => {
    if (!user) return
    await dataService.adminSaveScoringThresholds(user.id, rules)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-3xl">
        <div>
          <div className="jurnal-label">Rumus &amp; Interpretasi</div>
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Konfigurasi Aturan Skoring &amp; Interpretasi
          </h1>
          <p className="text-sm text-[#56608A]">
            Rentang skor ter-normalisasi (0–100) untuk bahasa interpretasi
            non-diagnostik. Wajib ditinjau ahli sebelum go-live.
          </p>
        </div>

        {saved && (
          <div className="bg-[#B8F2D0] border-[1.5px] border-[#17234D] text-[#17234D] text-xs font-bold rounded-lg p-3">
            Konfigurasi skoring berhasil disimpan.
          </div>
        )}

        <div className="space-y-4">
          {rules.map((rule, idx) => (
            <div key={rule.id} className="jurnal-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display font-extrabold text-[#17234D] text-sm">
                  {rule.label} ({rule.code})
                </span>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span>Min:</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={rule.min_score}
                    onChange={(e) => {
                      const next = [...rules]
                      next[idx] = { ...rule, min_score: Number(e.target.value) }
                      setRules(next)
                    }}
                    className="w-16 px-2 py-1"
                  />
                  <span>Max:</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={rule.max_score}
                    onChange={(e) => {
                      const next = [...rules]
                      next[idx] = { ...rule, max_score: Number(e.target.value) }
                      setRules(next)
                    }}
                    className="w-16 px-2 py-1"
                  />
                </div>
              </div>
              <textarea
                rows={3}
                value={rule.template_text}
                onChange={(e) => {
                  const next = [...rules]
                  next[idx] = { ...rule, template_text: e.target.value }
                  setRules(next)
                }}
                className="w-full px-3 py-2 text-sm"
              />
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          className="jurnal-btn text-sm px-5 py-2.5"
        >
          Simpan Konfigurasi Skoring
        </button>
      </div>
    </AdminLayout>
  )
}
