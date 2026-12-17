import type {
  AssessmentAnswer,
  AssessmentDimension,
  Question,
  Recommendation,
  ResultDimension,
  ScoringThresholdRule,
} from '../../types/database'

export const DEFAULT_SCORING_THRESHOLDS: ScoringThresholdRule[] = [
  {
    id: 'rule-strong',
    code: 'strong',
    label: 'Menonjol / Kekuatan Saat Ini',
    min_score: 75,
    max_score: 100,
    template_text:
      'Area ini terlihat menonjol dalam pengamatan harian Anda. Anda dapat memanfaatkan kekuatan ini sebagai jembatan untuk aktivitas belajar sehari-hari.',
  },
  {
    id: 'rule-balanced',
    code: 'balanced',
    label: 'Berkembang Seimbang',
    min_score: 50,
    max_score: 74,
    template_text:
      'Area ini berkembang cukup seimbang sesuai pengamatan saat ini. Rutinitas yang konsisten dan suasana hangat akan membantu anak terus bertumbuh.',
  },
  {
    id: 'rule-needs-support',
    code: 'needs_support',
    label: 'Perlu Dukungan Bertahap',
    min_score: 0,
    max_score: 49,
    template_text:
      'Area ini dapat memperoleh manfaat dari pendampingan bertahap dan penyesuaian lingkungan belajar di rumah. Bila dirasa mengganggu keseharian anak, pertimbangkan berdiskusi dengan tenaga profesional.',
  },
]

export interface ComputedDimensionScore {
  dimension_code: string
  dimension_name: string
  raw_score: number
  normalized_score: number
  interpretation_code: 'strong' | 'balanced' | 'needs_support'
  interpretation_text: string
  is_visible_in_free_report: boolean
  answered_count: number
}

/**
 * Menghitung skor per dimensi dari daftar pertanyaan dan jawaban.
 * Mendukung `reverse_scored` pada skala Likert 1-5 (6 - nilai).
 */
export function computeDimensionScores(
  dimensions: AssessmentDimension[],
  questions: Question[],
  answers: AssessmentAnswer[],
  thresholds: ScoringThresholdRule[] = DEFAULT_SCORING_THRESHOLDS
): ComputedDimensionScore[] {
  const answerByQuestionId = new Map<string, AssessmentAnswer>()
  for (const ans of answers) {
    answerByQuestionId.set(ans.question_id, ans)
  }

  const sortedDimensions = [...dimensions].sort(
    (a, b) => a.display_order - b.display_order
  )

  return sortedDimensions.map((dim, idx) => {
    const dimQuestions = questions.filter(
      (q) => q.is_active && q.dimension_id === dim.id
    )

    let rawSum = 0
    let answeredCount = 0

    for (const q of dimQuestions) {
      const ans = answerByQuestionId.get(q.id)
      if (ans && ans.numeric_value !== null && ans.numeric_value !== undefined) {
        const val = Number(ans.numeric_value)
        const scored = q.reverse_scored ? 6 - val : val
        rawSum += scored
        answeredCount += 1
      }
    }

    const maxPossible = answeredCount * 5
    const normalized =
      maxPossible > 0 ? Math.round((rawSum / maxPossible) * 100) : 0

    const matchedRule =
      thresholds.find(
        (t) => normalized >= t.min_score && normalized <= t.max_score
      ) ?? DEFAULT_SCORING_THRESHOLDS[1]

    return {
      dimension_code: dim.code,
      dimension_name: dim.name,
      raw_score: rawSum,
      normalized_score: normalized,
      interpretation_code: matchedRule.code,
      interpretation_text: matchedRule.template_text,
      // 2 dimensi pertama aman ditampilkan pada ringkasan gratis
      is_visible_in_free_report: idx < 2,
      answered_count: answeredCount,
    }
  })
}

export function matchRecommendationsForResult(
  dimensions: ResultDimension[] | ComputedDimensionScore[],
  ageYears: number,
  allRecommendations: Recommendation[]
): Recommendation[] {
  const activeRecs = allRecommendations
    .filter((r) => r.is_active)
    .sort((a, b) => a.display_order - b.display_order)

  const dimMap = new Map(dimensions.map((d) => [d.dimension_code, d]))

  return activeRecs.filter((rec) => {
    if (rec.age_min_years !== null && ageYears < rec.age_min_years) return false
    if (rec.age_max_years !== null && ageYears > rec.age_max_years) return false
    if (!rec.dimension_code) return true
    const dim = dimMap.get(rec.dimension_code)
    if (!dim) return false

    const targetCode = rec.result_condition?.interpretation_code
    if (typeof targetCode === 'string' && dim.interpretation_code !== targetCode) {
      return false
    }
    return true
  })
}
