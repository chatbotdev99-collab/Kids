import {
  ArrowRight,
  Baby,
  CheckCircle2,
  ClipboardList,
  Clock,
  Plus,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ParentLayout } from '../../components/common/ParentLayout'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import { calculateChildAge, getModelDisplayName } from '../../lib/utils/age'
import { formatDateID } from '../../lib/utils/format'
import type {
  AssessmentAttempt,
  AssessmentResult,
  Child,
} from '../../types/database'

export function ParentDashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [children, setChildren] = useState<Child[]>([])
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([])
  const [results, setResults] = useState<AssessmentResult[]>([])
  const [hasConsent, setHasConsent] = useState(true)
  const [startingChildId, setStartingChildId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    if (!user) return
    const [ch, att, res, consent] = await Promise.all([
      dataService.listChildren(user.id),
      dataService.listAttempts(user.id),
      dataService.listResults(user.id),
      dataService.hasChildDataConsent(user.id),
    ])
    setChildren(ch)
    setAttempts(att)
    setResults(res)
    setHasConsent(consent)
  }

  useEffect(() => {
    void load()
  }, [user?.id])

  const handleAcceptConsent = async () => {
    if (!user) return
    await dataService.recordConsent(user.id, 'child_data_processing', 'v1.0')
    setHasConsent(true)
  }

  const handleStartAssessment = async (childId: string) => {
    if (!user) return
    if (!hasConsent) {
      setError('Mohon setujui pemberitahuan privasi data anak terlebih dahulu.')
      return
    }
    setError(null)
    setStartingChildId(childId)
    try {
      const attempt = await dataService.startAssessment(user.id, childId)
      navigate(`/app/assessment/${attempt.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulai asesmen.')
    } finally {
      setStartingChildId(null)
    }
  }

  const inProgressAttempts = attempts.filter((a) => a.status === 'in_progress')

  return (
    <ParentLayout>
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="jurnal-label">Catatan Harian Orang Tua</div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#17234D]">
              Halo, {user?.full_name?.split(' ')[0]} 👋
            </h1>
            <p className="text-sm text-[#56608A] mt-1">
              Kelola profil anak, lanjutkan observasi, dan lihat hasil asesmen
              Anda di sini.
            </p>
          </div>
          <Link
            to="/app/children/new"
            className="jurnal-btn inline-flex items-center gap-2 text-xs sm:text-sm px-4 py-2.5"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Profil Anak</span>
          </Link>
        </div>

        {!hasConsent && (
          <div className="jurnal-note p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#2448C8] shrink-0 mt-0.5" />
              <div className="text-sm text-[#17234D]">
                <div className="font-display font-extrabold">
                  Persetujuan Pemrosesan Data Anak Diperlukan
                </div>
                <p className="text-xs mt-0.5">
                  Sebelum memulai asesmen, mohon setujui bahwa Anda adalah orang
                  tua/wali sah dan menyetujui kebijakan privasi v1.0 kami.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleAcceptConsent()}
              className="jurnal-btn text-xs px-4 py-2.5 shrink-0"
            >
              Saya Setuju
            </button>
          </div>
        )}

        {error && (
          <div className="bg-[#FFC4DA] border-[1.5px] border-[#17234D] text-[#17234D] text-sm font-bold rounded-lg p-4">
            {error}
          </div>
        )}

        {/* Draft in progress */}
        {inProgressAttempts.length > 0 && (
          <div className="jurnal-card bg-[#EEF3FF] p-5 space-y-3 border-l-[8px] border-l-[#2448C8]">
            <div className="flex items-center gap-2 text-sm font-display font-extrabold text-[#17234D]">
              <Clock className="w-4 h-4 text-[#2448C8]" />
              <span>Asesmen yang Sedang Berlangsung (Draft Tersimpan)</span>
            </div>
            <div className="space-y-2">
              {inProgressAttempts.map((att) => (
                <div
                  key={att.id}
                  className="bg-white rounded-lg border-[1.5px] border-[#17234D] p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display font-bold text-[#17234D] text-sm">
                      {att.child_name_snapshot} •{' '}
                      {getModelDisplayName(att.questionnaire_code_snapshot)}
                    </div>
                    <div className="text-xs text-[#56608A]">
                      Dimulai {formatDateID(att.started_at)} • Umur snapshot:{' '}
                      {att.age_years_snapshot} thn {att.age_months_snapshot} bln
                    </div>
                  </div>
                  <Link
                    to={`/app/assessment/${att.id}`}
                    className="jurnal-btn jurnal-btn-yellow inline-flex items-center gap-1.5 text-xs px-4 py-2"
                  >
                    <span>Lanjutkan Draft</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Children list */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-extrabold text-xl text-[#17234D]">
              Profil Anak Anda
            </h2>
            <Link
              to="/app/children"
              className="text-xs font-extrabold text-[#2448C8] hover:underline"
            >
              Kelola Semua →
            </Link>
          </div>

          {children.length === 0 ? (
            <div className="jurnal-card p-8 text-center space-y-3">
              <Baby className="w-10 h-10 text-[#2448C8] mx-auto" />
              <h3 className="font-display font-extrabold text-[#17234D]">
                Belum ada profil anak
              </h3>
              <p className="text-sm text-[#56608A] max-w-md mx-auto">
                Tambahkan nama panggilan dan tanggal lahir anak agar sistem
                dapat menyiapkan kuesioner sesuai usianya.
              </p>
              <Link
                to="/app/children/new"
                className="jurnal-btn inline-flex items-center gap-2 text-sm px-5 py-2.5"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Anak Pertama</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {children.map((child, idx) => {
                const age = calculateChildAge(child.date_of_birth)
                const childDraft = inProgressAttempts.find(
                  (a) => a.child_id === child.id
                )
                const avatarBg =
                  age.modelCode === 'MODEL_A_1_5'
                    ? 'bg-[#B8F2D0]'
                    : age.modelCode === 'MODEL_B_6_12'
                      ? 'bg-[#BFE3FF]'
                      : 'bg-[#FFC4DA]'
                return (
                  <div
                    key={child.id}
                    className={`jurnal-card p-5 flex flex-col justify-between gap-4 border-t-[8px] ${
                      idx % 2 === 0 ? 'border-t-[#B8F2D0]' : 'border-t-[#BFE3FF]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div className={`jurnal-avatar ${avatarBg}`}>
                          {child.display_name.slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <Link
                            to={`/app/children/${child.id}`}
                            className="font-display font-extrabold text-lg text-[#17234D] hover:text-[#2448C8]"
                          >
                            {child.display_name}
                          </Link>
                          <div className="text-xs text-[#56608A] mt-0.5">
                            Usia: <strong className="text-[#17234D]">{age.label}</strong>
                          </div>
                        </div>
                      </div>
                      <span
                        className={`jurnal-tag text-[11px] ${
                          age.modelCode === 'MODEL_A_1_5'
                            ? 'bg-[#B8F2D0]'
                            : age.modelCode === 'MODEL_B_6_12'
                              ? 'bg-[#BFE3FF]'
                              : 'bg-[#EEF3FF]'
                        }`}
                      >
                        {getModelDisplayName(age.modelCode)}
                      </span>
                    </div>

                    {!age.eligible && (
                      <p className="text-xs text-[#17234D] bg-[#FFF06A] border border-[#17234D] rounded-lg p-2.5 font-medium">
                        {age.reason}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#DCE6F7]">
                      {childDraft ? (
                        <Link
                          to={`/app/assessment/${childDraft.id}`}
                          className="jurnal-btn jurnal-btn-yellow text-xs px-3.5 py-2"
                        >
                          Lanjutkan Asesmen
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled={!age.eligible || startingChildId === child.id}
                          onClick={() => void handleStartAssessment(child.id)}
                          className="jurnal-btn text-xs px-3.5 py-2"
                        >
                          {startingChildId === child.id
                            ? 'Menyiapkan...'
                            : 'Mulai Asesmen Baru'}
                        </button>
                      )}
                      <Link
                        to={`/app/children/${child.id}`}
                        className="jurnal-btn jurnal-btn-white text-xs px-3 py-2"
                      >
                        Detail &amp; Riwayat
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Recent results */}
        <section className="space-y-4">
          <h2 className="font-display font-extrabold text-xl text-[#17234D]">
            Hasil Asesmen Terakhir
          </h2>
          {results.length === 0 ? (
            <div className="jurnal-card p-6 text-sm text-[#56608A] flex items-center gap-3">
              <ClipboardList className="w-5 h-5 text-[#2448C8] shrink-0" />
              <span>
                Belum ada hasil asesmen yang selesai. Mulai asesmen untuk salah
                satu profil anak di atas.
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              {results.slice(0, 5).map((res) => (
                <div
                  key={res.id}
                  className="jurnal-card p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="font-display font-extrabold text-[#17234D] text-sm">
                      {res.summary_title}
                    </div>
                    <div className="text-xs text-[#56608A] flex flex-wrap items-center gap-2">
                      <span>{res.free_summary.age_label}</span>
                      <span>•</span>
                      <span>{formatDateID(res.generated_at)}</span>
                      {res.is_premium_unlocked && (
                        <span className="jurnal-tag bg-[#B8F2D0] text-[11px]">
                          <CheckCircle2 className="w-3 h-3 text-[#2448C8]" />
                          Laporan Lengkap Aktif
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/app/results/${res.id}`}
                      className="jurnal-btn jurnal-btn-white text-xs px-3.5 py-2"
                    >
                      Lihat Ringkasan
                    </Link>
                    {res.is_premium_unlocked && (
                      <Link
                        to={`/app/reports/${res.id}`}
                        className="jurnal-btn text-xs px-3.5 py-2"
                      >
                        Laporan Lengkap
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </ParentLayout>
  )
}
