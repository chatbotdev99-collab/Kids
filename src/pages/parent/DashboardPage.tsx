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
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Halo, {user?.full_name?.split(' ')[0]} 👋
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Kelola profil anak, lanjutkan observasi, dan lihat hasil asesmen
              Anda di sini.
            </p>
          </div>
          <Link
            to="/app/children/new"
            className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Profil Anak</span>
          </Link>
        </div>

        {!hasConsent && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-950">
                <div className="font-bold">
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
              className="bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shrink-0 cursor-pointer"
            >
              Saya Setuju
            </button>
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-2xl p-4">
            {error}
          </div>
        )}

        {/* Draft in progress */}
        {inProgressAttempts.length > 0 && (
          <div className="bg-teal-50/70 border border-teal-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-teal-900">
              <Clock className="w-4 h-4 text-teal-700" />
              <span>Asesmen yang Sedang Berlangsung (Draft Tersimpan)</span>
            </div>
            <div className="space-y-2">
              {inProgressAttempts.map((att) => (
                <div
                  key={att.id}
                  className="bg-white rounded-xl border border-teal-100 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-slate-900 text-sm">
                      {att.child_name_snapshot} •{' '}
                      {getModelDisplayName(att.questionnaire_code_snapshot)}
                    </div>
                    <div className="text-xs text-slate-500">
                      Dimulai {formatDateID(att.started_at)} • Umur snapshot:{' '}
                      {att.age_years_snapshot} thn {att.age_months_snapshot} bln
                    </div>
                  </div>
                  <Link
                    to={`/app/assessment/${att.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl"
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
            <h2 className="font-bold text-lg text-slate-900">Profil Anak Anda</h2>
            <Link
              to="/app/children"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Kelola Semua
            </Link>
          </div>

          {children.length === 0 ? (
            <div className="bg-white rounded-3xl border border-stone-200 p-8 text-center space-y-3">
              <Baby className="w-10 h-10 text-teal-600 mx-auto" />
              <h3 className="font-bold text-slate-900">
                Belum ada profil anak
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Tambahkan nama panggilan dan tanggal lahir anak agar sistem
                dapat menyiapkan kuesioner sesuai usianya.
              </p>
              <Link
                to="/app/children/new"
                className="inline-flex items-center gap-2 bg-teal-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Anak Pertama</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {children.map((child) => {
                const age = calculateChildAge(child.date_of_birth)
                const childDraft = inProgressAttempts.find(
                  (a) => a.child_id === child.id
                )
                return (
                  <div
                    key={child.id}
                    className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link
                          to={`/app/children/${child.id}`}
                          className="font-bold text-lg text-slate-900 hover:text-teal-700"
                        >
                          {child.display_name}
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Usia: <strong>{age.label}</strong>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                          age.eligible
                            ? 'bg-teal-50 text-teal-800'
                            : 'bg-stone-100 text-slate-500'
                        }`}
                      >
                        {getModelDisplayName(age.modelCode)}
                      </span>
                    </div>

                    {!age.eligible && (
                      <p className="text-xs text-amber-800 bg-amber-50 rounded-xl p-2.5">
                        {age.reason}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
                      {childDraft ? (
                        <Link
                          to={`/app/assessment/${childDraft.id}`}
                          className="text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white px-3.5 py-2 rounded-xl"
                        >
                          Lanjutkan Asesmen
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled={!age.eligible || startingChildId === child.id}
                          onClick={() => void handleStartAssessment(child.id)}
                          className="text-xs font-semibold bg-teal-600 hover:bg-teal-700 disabled:bg-stone-200 disabled:text-slate-500 text-white px-3.5 py-2 rounded-xl transition cursor-pointer"
                        >
                          {startingChildId === child.id
                            ? 'Menyiapkan...'
                            : 'Mulai Asesmen Baru'}
                        </button>
                      )}
                      <Link
                        to={`/app/children/${child.id}`}
                        className="text-xs font-medium text-slate-600 hover:text-slate-900 px-3 py-2 rounded-xl border border-stone-200"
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
          <h2 className="font-bold text-lg text-slate-900">
            Hasil Asesmen Terakhir
          </h2>
          {results.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 text-sm text-slate-500 flex items-center gap-3">
              <ClipboardList className="w-5 h-5 text-slate-400 shrink-0" />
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
                  className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold text-slate-900 text-sm">
                      {res.summary_title}
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                      <span>{res.free_summary.age_label}</span>
                      <span>•</span>
                      <span>{formatDateID(res.generated_at)}</span>
                      {res.is_premium_unlocked && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Laporan Lengkap Aktif
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/app/results/${res.id}`}
                      className="text-xs font-semibold px-3.5 py-2 rounded-xl border border-teal-200 text-teal-800 hover:bg-teal-50"
                    >
                      Lihat Ringkasan
                    </Link>
                    {res.is_premium_unlocked && (
                      <Link
                        to={`/app/reports/${res.id}`}
                        className="text-xs font-semibold px-3.5 py-2 rounded-xl bg-teal-600 text-white hover:bg-teal-700"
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
