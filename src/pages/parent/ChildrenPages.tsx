import {
  AlertCircle,
  ArrowLeft,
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

const TODAY_STR = new Date().toISOString().split('T')[0]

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
            <div className="jurnal-label">Buku Profil</div>
            <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
              Profil Anak
            </h1>
            <p className="text-sm text-[#56608A]">
              Anda dapat mengelola lebih dari satu profil anak dalam satu akun
              orang tua.
            </p>
          </div>
          <Link
            to="/app/children/new"
            className="jurnal-btn inline-flex items-center gap-2 text-xs sm:text-sm px-4 py-2.5"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Anak</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {children.map((child) => {
            const age = calculateChildAge(child.date_of_birth)
            const avatarBg =
              age.modelCode === 'MODEL_A_1_5'
                ? 'bg-[#B8F2D0]'
                : age.modelCode === 'MODEL_B_6_12'
                  ? 'bg-[#BFE3FF]'
                  : 'bg-[#FFC4DA]'
            return (
              <Link
                key={child.id}
                to={`/app/children/${child.id}`}
                className="jurnal-card p-5 hover:-translate-y-0.5 transition block space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className={`jurnal-avatar ${avatarBg}`}>
                      {child.display_name.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-display font-extrabold text-lg text-[#17234D]">
                        {child.display_name}
                      </div>
                      <div className="text-xs text-[#56608A]">
                        Lahir {formatDateID(child.date_of_birth)} ({age.label})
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
                {child.notes && (
                  <p className="text-xs text-[#56608A] line-clamp-2 pt-1 border-t border-[#DCE6F7]">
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
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2448C8] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Daftar Anak</span>
        </Link>

        <div className="jurnal-card p-6 sm:p-8 border-l-[10px] border-l-[#2448C8] space-y-5">
          <div>
            <div className="jurnal-label">Lembar Profil Baru</div>
            <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
              Tambah Profil Anak
            </h1>
            <p className="text-xs text-[#56608A] mt-1">
              Kami menerapkan prinsip minimalisasi data: cukup masukkan nama
              panggilan dan tanggal lahir anak.
            </p>
          </div>

          {error && (
            <div className="bg-[#FFC4DA] border-[1.5px] border-[#17234D] text-[#17234D] text-xs font-bold rounded-lg p-3">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="jurnal-label block mb-1">
                Nama Panggilan Anak *
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Arka"
                className="w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="jurnal-label block mb-1">
                Tanggal Lahir *
              </label>
              <input
                type="date"
                required
                max={TODAY_STR}
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            {agePreview && (
              <div
                className={`rounded-lg p-4 text-xs border-[1.5px] border-[#17234D] flex items-start gap-2.5 ${
                  agePreview.eligible ? 'bg-[#B8F2D0]' : 'bg-[#FFF06A]'
                }`}
              >
                {agePreview.eligible ? (
                  <CheckCircle2 className="w-4 h-4 text-[#2448C8] shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-[#17234D] shrink-0 mt-0.5" />
                )}
                <div className="text-[#17234D]">
                  <div className="font-display font-extrabold">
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
              <label className="jurnal-label block mb-1">
                Jenis Kelamin (Opsional)
              </label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as ChildSex | '')}
                className="w-full px-3.5 py-2.5 text-sm"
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
              <label className="jurnal-label block mb-1">
                Catatan Singkat Minat/Kebiasaan (Opsional)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Suka menggambar dan bermain balok"
                className="w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="jurnal-btn w-full py-3 text-sm"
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
        <div className="jurnal-card p-8 text-sm text-[#56608A]">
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
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2448C8] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Daftar Anak</span>
        </Link>

        {error && (
          <div className="bg-[#FFC4DA] border-[1.5px] border-[#17234D] text-[#17234D] text-sm font-bold rounded-lg p-4">
            {error}
          </div>
        )}

        <div className="jurnal-card p-6 space-y-4">
          {editing ? (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <h2 className="font-display font-extrabold text-lg text-[#17234D]">
                Ubah Profil Anak
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="jurnal-label block mb-1">
                    Nama Panggilan
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="jurnal-label block mb-1">
                    Tanggal Lahir
                  </label>
                  <input
                    type="date"
                    required
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="jurnal-label block mb-1">Catatan</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="jurnal-btn text-xs px-4 py-2">
                  Simpan Perubahan
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="jurnal-btn jurnal-btn-white text-xs px-4 py-2"
                >
                  Batal
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div
                    className={`jurnal-avatar ${
                      age.modelCode === 'MODEL_A_1_5'
                        ? 'bg-[#B8F2D0]'
                        : 'bg-[#BFE3FF]'
                    }`}
                  >
                    {child.display_name.slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
                      {child.display_name}
                    </h1>
                    <p className="text-sm text-[#56608A] mt-0.5">
                      Tanggal Lahir: {formatDateID(child.date_of_birth)} • Usia:{' '}
                      <strong className="text-[#17234D]">{age.label}</strong>
                    </p>
                    {child.notes && (
                      <p className="text-xs text-[#56608A] mt-1.5">
                        {child.notes}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="jurnal-btn jurnal-btn-white text-xs px-3 py-2"
                  >
                    Ubah Profil
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    className="jurnal-btn jurnal-btn-white text-xs px-3 py-2 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-[#F06A9C]" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-[#DCE6F7] flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#56608A]">
                  Model Kuesioner:{' '}
                  <span className="jurnal-tag bg-[#B8F2D0] ml-1">
                    {getModelDisplayName(age.modelCode)}
                  </span>
                </div>
                {age.eligible ? (
                  <button
                    type="button"
                    disabled={starting}
                    onClick={() => void handleStart()}
                    className="jurnal-btn text-sm px-5 py-2.5"
                  >
                    {starting ? 'Menyiapkan...' : 'Mulai Asesmen Baru'}
                  </button>
                ) : (
                  <span className="jurnal-tag bg-[#FFF06A] text-xs">
                    {age.reason}
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* History */}
        <div className="space-y-3">
          <h2 className="font-display font-extrabold text-lg text-[#17234D]">
            Riwayat Asesmen {child.display_name}
          </h2>
          {attempts.length === 0 ? (
            <div className="jurnal-card p-6 text-sm text-[#56608A]">
              Belum ada sesi asesmen untuk {child.display_name}.
            </div>
          ) : (
            attempts.map((att) => {
              const linkedResult = results.find((r) => r.attempt_id === att.id)
              return (
                <div
                  key={att.id}
                  className="jurnal-card p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display font-bold text-sm text-[#17234D]">
                      {getModelDisplayName(att.questionnaire_code_snapshot)}
                    </div>
                    <div className="text-xs text-[#56608A]">
                      {formatDateID(att.started_at)} • Umur snapshot:{' '}
                      {att.age_years_snapshot} thn {att.age_months_snapshot} bln
                      • Status:{' '}
                      <strong className="capitalize text-[#17234D]">
                        {att.status}
                      </strong>
                    </div>
                  </div>
                  {att.status === 'in_progress' ? (
                    <Link
                      to={`/app/assessment/${att.id}`}
                      className="jurnal-btn jurnal-btn-yellow text-xs px-4 py-2"
                    >
                      Lanjutkan Draft
                    </Link>
                  ) : linkedResult ? (
                    <Link
                      to={`/app/results/${linkedResult.id}`}
                      className="jurnal-btn jurnal-btn-white text-xs px-4 py-2"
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
