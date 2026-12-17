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
  const [answerMap, setAnswerMap] = useState<Record<string, AssessmentAnswer>>(
    {}
  )
  const [showIntro, setShowIntro] = useState(true)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>(
    'idle'
  )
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
        <div className="jurnal-card p-10 text-center text-[#56608A]">
          Menyiapkan kuesioner observasi...
        </div>
      </ParentLayout>
    )
  }

  if (!attempt || !version) {
    return (
      <ParentLayout>
        <div className="jurnal-card p-10 text-center text-[#56608A]">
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
        <div className="max-w-2xl mx-auto jurnal-card border-l-[10px] border-l-[#2448C8] p-6 sm:p-10 space-y-6">
          <div className="jurnal-tag bg-[#B8F2D0]">
            <span>{getModelDisplayName(attempt.questionnaire_code_snapshot)}</span>
            <span>•</span>
            <span>Versi {version.version_number}</span>
          </div>

          <div className="space-y-2">
            <div className="jurnal-label">Lembar Pengamatan</div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#17234D]">
              Observasi untuk {attempt.child_name_snapshot}
            </h1>
            <p className="text-sm text-[#56608A] leading-relaxed">
              {version.intro_text}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-[#EEF3FF] rounded-lg p-4 border-[1.5px] border-[#17234D]">
              <div className="text-[#56608A] font-bold">Umur Snapshot</div>
              <div className="font-display font-extrabold text-[#17234D] text-sm mt-1">
                {attempt.age_years_snapshot} tahun {attempt.age_months_snapshot}{' '}
                bulan
              </div>
            </div>
            <div className="bg-[#B8F2D0]/60 rounded-lg p-4 border-[1.5px] border-[#17234D]">
              <div className="text-[#56608A] font-bold">Jumlah Pernyataan</div>
              <div className="font-display font-extrabold text-[#17234D] text-sm mt-1">
                {questions.length} pertanyaan
              </div>
            </div>
            <div className="bg-[#BFE3FF]/60 rounded-lg p-4 border-[1.5px] border-[#17234D]">
              <div className="text-[#56608A] font-bold flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Estimasi Waktu
              </div>
              <div className="font-display font-extrabold text-[#17234D] text-sm mt-1">
                ~{version.estimated_minutes ?? 10} menit
              </div>
            </div>
          </div>

          <div className="jurnal-note p-4 text-xs text-[#17234D] leading-relaxed">
            <strong>Pengingat Ramah:</strong> Tidak ada jawaban benar atau
            salah. Jawablah sesuai kebiasaan yang paling sering Anda amati.
            Progres Anda tersimpan otomatis sehingga dapat dijeda kapan saja.
          </div>

          <button
            type="button"
            onClick={() => setShowIntro(false)}
            className="jurnal-btn w-full py-3.5 text-sm flex items-center justify-center gap-2"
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
            <div className="font-display font-extrabold text-sm text-[#17234D]">
              {attempt.child_name_snapshot} ({attempt.age_years_snapshot} thn{' '}
              {attempt.age_months_snapshot} bln)
            </div>
            <div className="text-xs text-[#56608A]">{version.title}</div>
          </div>

          <div className="jurnal-tag bg-white">
            {saveState === 'saving' ? (
              <>
                <Save className="w-3.5 h-3.5 animate-pulse text-[#2448C8]" />
                <span>Menyimpan...</span>
              </>
            ) : saveState === 'saved' ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2FBF8F]" />
                <span>Tersimpan</span>
              </>
            ) : (
              <span>Autosave aktif</span>
            )}
          </div>
        </div>

        <ProgressBar current={answeredCount} total={questions.length} />

        {/* Question number pills (Jurnal Tumbuh style) */}
        <div className="flex flex-wrap gap-1.5">
          {questions.map((q, idx) => {
            const isAnswered = Boolean(answerMap[q.id])
            const isCurrent = idx === currentIdx
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                className={`w-9 h-9 rounded-md border-[1.5px] border-[#17234D] text-xs font-extrabold transition cursor-pointer ${
                  isCurrent
                    ? 'bg-[#FFF06A] text-[#17234D] shadow-[3px_3px_0_#17234D]'
                    : isAnswered
                      ? 'bg-[#B8F2D0] text-[#17234D]'
                      : 'bg-white text-[#56608A] hover:bg-[#EEF3FF]'
                }`}
              >
                {idx + 1}
              </button>
            )
          })}
        </div>

        {error && (
          <div className="bg-[#FFC4DA] border-[1.5px] border-[#17234D] text-[#17234D] text-xs sm:text-sm font-bold rounded-lg p-4 flex items-start gap-2.5">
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
            className="jurnal-btn jurnal-btn-white inline-flex items-center gap-1.5 px-4 py-2.5 text-sm"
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
              className="jurnal-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-sm"
            >
              <span>Lanjut</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleOpenConfirm}
              className="jurnal-btn jurnal-btn-yellow inline-flex items-center gap-1.5 px-6 py-2.5 text-sm"
            >
              <Send className="w-4 h-4" />
              <span>Kirim Jawaban</span>
            </button>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-[#17234D]/60 flex items-center justify-center p-4">
          <div className="jurnal-card max-w-md w-full p-6 space-y-4">
            <div className="jurnal-label">Langkah Terakhir</div>
            <h3 className="font-display text-xl font-extrabold text-[#17234D]">
              Konfirmasi Kirim Jawaban
            </h3>
            <p className="text-sm text-[#56608A] leading-relaxed">
              Semua {questions.length} pertanyaan telah dijawab. Setelah
              dikirim, sistem akan menghitung skor dan mengunci snapshot hasil
              observasi untuk{' '}
              <strong className="text-[#17234D]">
                {attempt.child_name_snapshot}
              </strong>
              .
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="jurnal-btn jurnal-btn-white px-4 py-2 text-xs"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinalSubmit()}
                className="jurnal-btn px-5 py-2 text-xs"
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
