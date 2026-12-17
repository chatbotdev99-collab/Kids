import {
  AlertCircle,
  ArrowLeft,
  Baby,
  CheckCircle2,
  Plus,
  Trash2,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ParentLayout } from '../../components/common/ParentLayout'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import { calculateChildAge, getModelDisplayName } from '../../lib/utils/age'
import { formatDateID } from '../../lib/utils/format'
import type {
  AssessmentAttempt,
  AssessmentResult,
  Child,
  ChildSex,
} from '../../types/database'

export function ChildrenListPage() {
  const { user } = useAuth()
  const [children, setChildren] = useState<Child[]>([])

  useEffect(() => {
    if (!user) return
    void dataService.listChildren(user.id).then(setChildren)
  }, [user?.id])

  return (
    <ParentLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Profil Anak
            </h1>
            <p className="text-sm text-slate-600">
              Anda dapat mengelola lebih dari satu profil anak dalam satu akun
              orang tua.
            </p>
          </div>
          <Link
            to="/app/children/new"
            className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Anak</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {children.map((child) => {
            const age = calculateChildAge(child.date_of_birth)
            return (
              <Link
                key={child.id}
                to={`/app/children/${child.id}`}
                className="bg-white rounded-2xl border border-stone-200 hover:border-teal-300 p-5 transition block space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center">
                      <Baby className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">
                        {child.display_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        Lahir {formatDateID(child.date_of_birth)} ({age.label})
                      </div>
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
                {child.notes && (
                  <p className="text-xs text-slate-600 line-clamp-2 pt-1">
                    {child.notes}
                  </p>
                )}
              </Link>
            )
          })}
        </div>
      </div>
    </ParentLayout>
  )
}

export function NewChildPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState('')
  const [dob, setDob] = useState('')
  const [sex, setSex] = useState<ChildSex | ''>('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const agePreview = dob ? calculateChildAge(dob) : null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    setError(null)
    setSaving(true)
    try {
      const child = await dataService.createChild(user.id, {
        display_name: displayName,
        date_of_birth: dob,
        sex: sex || null,
        notes: notes || null,
      })
      navigate(`/app/children/${child.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ParentLayout>
      <div className="max-w-xl space-y-6">
        <Link
          to="/app/children"
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-teal-700"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Daftar Anak</span>
        </Link>

        <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Tambah Profil Anak
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Kami menerapkan prinsip minimalisasi data: cukup masukkan nama
              panggilan dan tanggal lahir anak.
            </p>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl p-3">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Panggilan Anak *
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Arka"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tanggal Lahir *
              </label>
              <input
                type="date"
                required
                max={new Date().toISOString().split('T')[0]}
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            {agePreview && (
              <div
                className={`rounded-2xl p-4 text-xs border flex items-start gap-2.5 ${
                  agePreview.eligible
                    ? 'bg-teal-50 border-teal-200 text-teal-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {agePreview.eligible ? (
                  <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold">
                    Perhitungan Umur Otomatis: {agePreview.label}
                  </div>
                  <div className="mt-0.5">
                    {agePreview.eligible
                      ? `Jalur kuesioner yang akan digunakan: ${getModelDisplayName(
                          agePreview.modelCode
                        )}.`
                      : agePreview.reason}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Jenis Kelamin (Opsional)
              </label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as ChildSex | '')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
              >
                <option value="">Pilih (Opsional)</option>
                <option value="male">Laki-laki</option>
                <option value="female">Perempuan</option>
                <option value="prefer_not_to_say">
                  Memilih tidak menyebutkan
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Catatan Singkat Minat/Kebiasaan (Opsional)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Suka menggambar dan bermain balok"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil Anak'}
            </button>
          </form>
        </div>
      </div>
    </ParentLayout>
  )
}

export function ChildDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [child, setChild] = useState<Child | null>(null)
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([])
  const [results, setResults] = useState<AssessmentResult[]>([])
  const [editing, setEditing] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [dob, setDob] = useState('')
  const [sex, setSex] = useState<ChildSex | ''>('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    if (!user || !id) return
    void Promise.all([
      dataService.getChild(user.id, id),
      dataService.listAttempts(user.id, id),
      dataService.listResults(user.id),
    ]).then(([ch, atts, ress]) => {
      setChild(ch)
      if (ch) {
        setDisplayName(ch.display_name)
        setDob(ch.date_of_birth)
        setSex(ch.sex ?? '')
        setNotes(ch.notes ?? '')
      }
      setAttempts(atts)
      setResults(ress.filter((r) => r.child_id === id))
    })
  }, [user?.id, id])

  if (!child) {
    return (
      <ParentLayout>
        <div className="bg-white rounded-2xl p-8 border border-stone-200 text-sm text-slate-500">
          Profil anak tidak ditemukan.
        </div>
      </ParentLayout>
    )
  }

  const age = calculateChildAge(child.date_of_birth)

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    setError(null)
    try {
      const updated = await dataService.updateChild(user.id, child.id, {
        display_name: displayName,
        date_of_birth: dob,
        sex: sex || null,
        notes: notes || null,
      })
      setChild(updated)
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui profil.')
    }
  }

  const handleStart = async () => {
    if (!user) return
    setError(null)
    setStarting(true)
    try {
      const attempt = await dataService.startAssessment(user.id, child.id)
      navigate(`/app/assessment/${attempt.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulai asesmen.')
    } finally {
      setStarting(false)
    }
  }

  const handleDelete = async () => {
    if (!user) return
    if (!window.confirm(`Hapus profil ${child.display_name}?`)) return
    await dataService.deleteChild(user.id, child.id)
    navigate('/app/children')
  }

  return (
    <ParentLayout>
      <div className="space-y-6 max-w-4xl">
        <Link
          to="/app/children"
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-teal-700"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Daftar Anak</span>
        </Link>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-2xl p-4">
            {error}
          </div>
        )}

        <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4">
          {editing ? (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <h2 className="font-bold text-lg text-slate-900">
                Ubah Profil Anak
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Nama Panggilan
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Tanggal Lahir
                  </label>
                  <input
                    type="date"
                    required
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Catatan
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="bg-teal-600 text-white text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Simpan Perubahan
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="border border-stone-200 text-xs px-4 py-2 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-extrabold text-slate-900">
                    {child.display_name}
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Tanggal Lahir: {formatDateID(child.date_of_birth)} • Usia:{' '}
                    <strong>{age.label}</strong>
                  </p>
                  {child.notes && (
                    <p className="text-xs text-slate-500 mt-2">{child.notes}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="text-xs font-medium px-3 py-2 rounded-xl border border-stone-200 hover:bg-stone-50 cursor-pointer"
                  >
                    Ubah Profil
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    className="text-xs font-medium px-3 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  Model Kuesioner:{' '}
                  <strong className="text-teal-800">
                    {getModelDisplayName(age.modelCode)}
                  </strong>
                </div>
                {age.eligible ? (
                  <button
                    type="button"
                    disabled={starting}
                    onClick={() => void handleStart()}
                    className="bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl cursor-pointer"
                  >
                    {starting ? 'Menyiapkan...' : 'Mulai Asesmen Baru'}
                  </button>
                ) : (
                  <span className="text-xs text-amber-800 bg-amber-50 px-3 py-1.5 rounded-xl">
                    {age.reason}
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* History */}
        <div className="space-y-3">
          <h2 className="font-bold text-lg text-slate-900">
            Riwayat Asesmen {child.display_name}
          </h2>
          {attempts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 text-sm text-slate-500">
              Belum ada sesi asesmen untuk {child.display_name}.
            </div>
          ) : (
            attempts.map((att) => {
              const linkedResult = results.find((r) => r.attempt_id === att.id)
              return (
                <div
                  key={att.id}
                  className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-sm text-slate-900">
                      {getModelDisplayName(att.questionnaire_code_snapshot)}
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatDateID(att.started_at)} • Umur snapshot:{' '}
                      {att.age_years_snapshot} thn {att.age_months_snapshot} bln
                      • Status:{' '}
                      <strong className="capitalize">{att.status}</strong>
                    </div>
                  </div>
                  {att.status === 'in_progress' ? (
                    <Link
                      to={`/app/assessment/${att.id}`}
                      className="text-xs font-semibold bg-teal-600 text-white px-4 py-2 rounded-xl"
                    >
                      Lanjutkan Draft
                    </Link>
                  ) : linkedResult ? (
                    <Link
                      to={`/app/results/${linkedResult.id}`}
                      className="text-xs font-semibold border border-teal-200 text-teal-800 px-4 py-2 rounded-xl hover:bg-teal-50"
                    >
                      Lihat Hasil
                    </Link>
                  ) : null}
                </div>
              )
            })
          )}
        </div>
      </div>
    </ParentLayout>
  )
}
