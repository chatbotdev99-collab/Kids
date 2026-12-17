import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Save,
  Send,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ParentLayout } from '../../components/common/ParentLayout'
import { ProgressBar } from '../../components/questionnaire/ProgressBar'
import { QuestionCard } from '../../components/questionnaire/QuestionCard'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import { getModelDisplayName } from '../../lib/utils/age'
import type {
  AssessmentAnswer,
  AssessmentAttempt,
  AssessmentDimension,
  Question,
  QuestionOption,
  QuestionnaireVersion,
} from '../../types/database'

export function AssessmentPage() {
  const { attemptId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState<AssessmentAttempt | null>(null)
  const [version, setVersion] = useState<QuestionnaireVersion | null>(null)
  const [dimensions, setDimensions] = useState<AssessmentDimension[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [answerMap, setAnswerMap] = useState<Record<string, AssessmentAnswer>>({})
  const [showIntro, setShowIntro] = useState(true)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user || !attemptId) return
    void dataService
      .getAttemptBundle(user.id, attemptId)
      .then((bundle) => {
        if (!bundle) return
        setAttempt(bundle.attempt)
        setVersion(bundle.version)
        setDimensions(bundle.dimensions)
        setQuestions(bundle.questions)
        const map: Record<string, AssessmentAnswer> = {}
        for (const a of bundle.answers) {
          map[a.question_id] = a
        }
        setAnswerMap(map)
        // If user already started answering, jump straight to first unanswered question
        if (bundle.answers.length > 0) {
          setShowIntro(false)
          const firstUnanswered = bundle.questions.findIndex((q) => !map[q.id])
          setCurrentIdx(firstUnanswered >= 0 ? firstUnanswered : 0)
        }
      })
      .finally(() => setLoading(false))
  }, [user?.id, attemptId])

  if (loading) {
    return (
      <ParentLayout>
        <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-slate-500">
          Menyiapkan kuesioner observasi...
        </div>
      </ParentLayout>
    )
  }

  if (!attempt || !version) {
    return (
      <ParentLayout>
        <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-slate-500">
          Sesi asesmen tidak ditemukan.
        </div>
      </ParentLayout>
    )
  }

  const currentQuestion = questions[currentIdx]
  const answeredCount = questions.filter((q) => Boolean(answerMap[q.id])).length
  const unansweredRequired = questions.filter(
    (q) => q.is_required && !answerMap[q.id]
  )

  const handleSelectOption = async (option: QuestionOption) => {
    if (!currentQuestion) return
    setError(null)
    setSaveState('saving')
    try {
      const saved = await dataService.saveAnswer({
        attemptId: attempt.id,
        questionId: currentQuestion.id,
        selectedOptionId: option.id,
        numericValue: option.numeric_value,
      })
      setAnswerMap((prev) => ({ ...prev, [currentQuestion.id]: saved }))
      setSaveState('saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jawaban.')
      setSaveState('idle')
    }
  }

  const handleOpenConfirm = () => {
    if (unansweredRequired.length > 0) {
      const firstMissingIdx = questions.findIndex(
        (q) => q.id === unansweredRequired[0].id
      )
      if (firstMissingIdx >= 0) setCurrentIdx(firstMissingIdx)
      setError(
        `Masih ada ${unansweredRequired.length} pertanyaan wajib yang belum dijawab. Kami arahkan ke pertanyaan yang belum terisi.`
      )
      return
    }
    setError(null)
    setConfirmOpen(true)
  }

  const handleFinalSubmit = async () => {
    if (!user || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const resultId = await dataService.submitAssessment(user.id, attempt.id)
      navigate(`/app/results/${resultId}`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim jawaban.')
      setConfirmOpen(false)
    } finally {
      setSubmitting(false)
    }
  }

  if (showIntro) {
    return (
      <ParentLayout>
        <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-stone-200 p-6 sm:p-10 space-y-6 shadow-sm">
          <div className="inline-flex items-center gap-2 text-xs font-semibold bg-teal-50 text-teal-800 px-3 py-1 rounded-full">
            <span>{getModelDisplayName(attempt.questionnaire_code_snapshot)}</span>
            <span>•</span>
            <span>Versi {version.version_number}</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Observasi untuk {attempt.child_name_snapshot}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {version.intro_text}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200">
              <div className="text-slate-500">Umur Snapshot</div>
              <div className="font-bold text-slate-900 mt-1">
                {attempt.age_years_snapshot} tahun {attempt.age_months_snapshot} bulan
              </div>
            </div>
            <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200">
              <div className="text-slate-500">Jumlah Pernyataan</div>
              <div className="font-bold text-slate-900 mt-1">
                {questions.length} pertanyaan
              </div>
            </div>
            <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200">
              <div className="text-slate-500 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Estimasi Waktu
              </div>
              <div className="font-bold text-slate-900 mt-1">
                ~{version.estimated_minutes ?? 10} menit
              </div>
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-950 leading-relaxed">
            <strong>Pengingat Ramah:</strong> Tidak ada jawaban benar atau
            salah. Jawablah sesuai kebiasaan yang paling sering Anda amati.
            Progres Anda tersimpan otomatis sehingga dapat dijeda kapan saja.
          </div>

          <button
            type="button"
            onClick={() => setShowIntro(false)}
            className="w-full py-3.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <span>Mulai Mengisi Kuesioner</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </ParentLayout>
    )
  }

  const currentDim = dimensions.find(
    (d) => d.id === currentQuestion?.dimension_id
  )

  return (
    <ParentLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-teal-700">
              {attempt.child_name_snapshot} ({attempt.age_years_snapshot} thn{' '}
              {attempt.age_months_snapshot} bln)
            </div>
            <div className="text-xs text-slate-500">{version.title}</div>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 bg-white px-3 py-1.5 rounded-full border border-stone-200">
            {saveState === 'saving' ? (
              <>
                <Save className="w-3.5 h-3.5 animate-pulse text-teal-600" />
                <span>Menyimpan...</span>
              </>
            ) : saveState === 'saved' ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">Tersimpan</span>
              </>
            ) : (
              <span>Autosave aktif</span>
            )}
          </div>
        </div>

        <ProgressBar current={answeredCount} total={questions.length} />

        {/* Question number pills */}
        <div className="flex flex-wrap gap-1.5">
          {questions.map((q, idx) => {
            const isAnswered = Boolean(answerMap[q.id])
            const isCurrent = idx === currentIdx
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                className={`w-8 h-8 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  isCurrent
                    ? 'bg-teal-600 text-white ring-2 ring-teal-300'
                    : isAnswered
                      ? 'bg-teal-100 text-teal-900 hover:bg-teal-200'
                      : 'bg-white border border-stone-200 text-slate-500 hover:border-teal-300'
                }`}
              >
                {idx + 1}
              </button>
            )
          })}
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm rounded-2xl p-4 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {currentQuestion && (
          <QuestionCard
            question={currentQuestion}
            dimensionName={currentDim?.name}
            index={currentIdx}
            total={questions.length}
            selectedOptionId={
              answerMap[currentQuestion.id]?.selected_option_id ?? null
            }
            onSelect={(opt) => void handleSelectOption(opt)}
          />
        )}

        {/* Navigation buttons */}
        <div className="flex items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-stone-300 bg-white text-sm font-medium text-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>

          {currentIdx < questions.length - 1 ? (
            <button
              type="button"
              onClick={() =>
                setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))
              }
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
            >
              <span>Lanjut</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleOpenConfirm}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Kirim Jawaban</span>
            </button>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900">
              Konfirmasi Kirim Jawaban
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Semua {questions.length} pertanyaan telah dijawab. Setelah
              dikirim, sistem akan menghitung skor dan mengunci snapshot hasil
              observasi untuk <strong>{attempt.child_name_snapshot}</strong>.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-stone-200 text-sm font-medium text-slate-700 cursor-pointer"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinalSubmit()}
                className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
              >
                {submitting ? 'Menghitung Hasil...' : 'Ya, Kirim Sekarang'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ParentLayout>
  )
}
