import { describe, expect, it } from 'vitest'
import { calculateChildAge } from '../age'
import { buildRichReportAnalysis } from '../reportAnalysis'
import { computeDimensionScores } from '../scoring'
import {
  MODEL_A_VERSION_ID,
  MODEL_B_VERSION_ID,
  UPGRADED_DIMENSIONS,
  UPGRADED_QUESTION_OPTIONS,
  UPGRADED_QUESTIONS,
} from '../../questionBank'
import type {
  AssessmentAnswer,
  AssessmentDimension,
  Question,
} from '../../../types/database'

describe('calculateChildAge — Aturan Usia PRD Section 5.2', () => {
  const ref = new Date(2026, 11, 17) // 17 Desember 2026

  it('menolak anak di bawah 1 tahun (11 bulan)', () => {
    const res = calculateChildAge('2025-12-18', ref)
    expect(res.years).toBe(0)
    expect(res.months).toBe(11)
    expect(res.eligible).toBe(false)
    expect(res.modelCode).toBe('OUT_OF_RANGE')
  })

  it('mengarahkan tepat ulang tahun ke-1 ke MODEL_A_1_5', () => {
    const res = calculateChildAge('2025-12-17', ref)
    expect(res.years).toBe(1)
    expect(res.months).toBe(0)
    expect(res.eligible).toBe(true)
    expect(res.modelCode).toBe('MODEL_A_1_5')
  })

  it('mengarahkan 1 hari sebelum ulang tahun ke-6 (5 thn 11 bln) ke MODEL_A_1_5', () => {
    const res = calculateChildAge('2020-12-18', ref)
    expect(res.years).toBe(5)
    expect(res.months).toBe(11)
    expect(res.eligible).toBe(true)
    expect(res.modelCode).toBe('MODEL_A_1_5')
  })

  it('mengarahkan tepat ulang tahun ke-6 ke MODEL_B_6_12', () => {
    const res = calculateChildAge('2020-12-17', ref)
    expect(res.years).toBe(6)
    expect(res.months).toBe(0)
    expect(res.eligible).toBe(true)
    expect(res.modelCode).toBe('MODEL_B_6_12')
  })

  it('mengarahkan 1 hari sebelum ulang tahun ke-13 (12 thn 11 bln) ke MODEL_B_6_12', () => {
    const res = calculateChildAge('2013-12-18', ref)
    expect(res.years).toBe(12)
    expect(res.months).toBe(11)
    expect(res.eligible).toBe(true)
    expect(res.modelCode).toBe('MODEL_B_6_12')
  })

  it('menolak tepat ulang tahun ke-13 (OUT_OF_RANGE)', () => {
    const res = calculateChildAge('2013-12-17', ref)
    expect(res.years).toBe(13)
    expect(res.months).toBe(0)
    expect(res.eligible).toBe(false)
    expect(res.modelCode).toBe('OUT_OF_RANGE')
  })

  it('menolak tanggal lahir di masa depan', () => {
    const res = calculateChildAge('2027-01-01', ref)
    expect(res.isFuture).toBe(true)
    expect(res.eligible).toBe(false)
  })
})

describe('computeDimensionScores — Reverse Scoring & Normalisasi', () => {
  const dimensions: AssessmentDimension[] = [
    {
      id: 'd1',
      questionnaire_version_id: 'v1',
      code: 'FOCUS',
      name: 'Fokus Tugas',
      description: null,
      display_order: 1,
      created_at: '',
    },
  ]

  const questions: Question[] = [
    {
      id: 'q1',
      questionnaire_version_id: 'v1',
      dimension_id: 'd1',
      question_code: 'B01',
      prompt: 'Fokus normal',
      help_text: null,
      input_type: 'likert_5',
      is_required: true,
      reverse_scored: false,
      display_order: 1,
      is_active: true,
      created_at: '',
    },
    {
      id: 'q2',
      questionnaire_version_id: 'v1',
      dimension_id: 'd1',
      question_code: 'B02',
      prompt: 'Mudah teralihkan (reverse)',
      help_text: null,
      input_type: 'likert_5',
      is_required: true,
      reverse_scored: true,
      display_order: 2,
      is_active: true,
      created_at: '',
    },
  ]

  it('menghitung skor normal dan reverse_scored dengan benar (6 - nilai)', () => {
    const answers: AssessmentAnswer[] = [
      {
        id: 'a1',
        attempt_id: 'att1',
        question_id: 'q1',
        selected_option_id: null,
        answer_value: null,
        numeric_value: 5, // normal -> 5
        answered_at: '',
      },
      {
        id: 'a2',
        attempt_id: 'att1',
        question_id: 'q2',
        selected_option_id: null,
        answer_value: null,
        numeric_value: 1, // reverse -> 6 - 1 = 5
        answered_at: '',
      },
    ]

    const result = computeDimensionScores(dimensions, questions, answers)
    expect(result[0].raw_score).toBe(10)
    expect(result[0].normalized_score).toBe(100)
    expect(result[0].interpretation_code).toBe('strong')
  })
})

describe('Upgraded Question Bank — 50 Model A + 50 Model B (Total 100)', () => {
  const modelAQuestions = UPGRADED_QUESTIONS.filter(
    (q) => q.questionnaire_version_id === MODEL_A_VERSION_ID && q.is_active
  )
  const modelBQuestions = UPGRADED_QUESTIONS.filter(
    (q) => q.questionnaire_version_id === MODEL_B_VERSION_ID && q.is_active
  )

  it('memiliki tepat 50 pertanyaan Model A dan 50 pertanyaan Model B (total 100)', () => {
    expect(modelAQuestions).toHaveLength(50)
    expect(modelBQuestions).toHaveLength(50)
    expect(UPGRADED_QUESTIONS).toHaveLength(100)
  })

  it('tidak ada kode soal atau teks pertanyaan duplikat', () => {
    const codes = new Set(UPGRADED_QUESTIONS.map((q) => q.question_code))
    const prompts = new Set(
      UPGRADED_QUESTIONS.map((q) => q.prompt.trim().toLowerCase())
    )
    expect(codes.size).toBe(100)
    expect(prompts.size).toBe(100)
  })

  it('setiap pertanyaan memiliki 5 pilihan jawaban Likert dan dimensi yang valid', () => {
    const dimIds = new Set(UPGRADED_DIMENSIONS.map((d) => d.id))
    for (const q of UPGRADED_QUESTIONS) {
      expect(dimIds.has(q.dimension_id ?? '')).toBe(true)
      const opts = UPGRADED_QUESTION_OPTIONS.filter((o) => o.question_id === q.id)
      expect(opts).toHaveLength(5)
    }
  })

  it('scoring 50 soal Model A dan 50 soal Model B berjalan benar', () => {
    const modelADims = UPGRADED_DIMENSIONS.filter(
      (d) => d.questionnaire_version_id === MODEL_A_VERSION_ID
    )
    const answersA: AssessmentAnswer[] = modelAQuestions.map((q, idx) => ({
      id: `ans-a-${idx}`,
      attempt_id: 'att-a',
      question_id: q.id,
      selected_option_id: null,
      answer_value: null,
      numeric_value: q.reverse_scored ? 1 : 5, // skor maksimal = 5 setelah reverse
      answered_at: '',
    }))
    const scoresA = computeDimensionScores(modelADims, modelAQuestions, answersA)
    expect(scoresA).toHaveLength(8)
    for (const s of scoresA) {
      expect(s.normalized_score).toBe(100)
      expect(s.interpretation_code).toBe('strong')
    }

    const modelBDims = UPGRADED_DIMENSIONS.filter(
      (d) => d.questionnaire_version_id === MODEL_B_VERSION_ID
    )
    const answersB: AssessmentAnswer[] = modelBQuestions.map((q, idx) => ({
      id: `ans-b-${idx}`,
      attempt_id: 'att-b',
      question_id: q.id,
      selected_option_id: null,
      answer_value: null,
      numeric_value: q.reverse_scored ? 1 : 5,
      answered_at: '',
    }))
    const scoresB = computeDimensionScores(modelBDims, modelBQuestions, answersB)
    expect(scoresB).toHaveLength(8)
    for (const s of scoresB) {
      expect(s.normalized_score).toBe(100)
      expect(s.interpretation_code).toBe('strong')
    }
  })

  it('menghasilkan analisis 5 sudut pandang & rencana stimulasi berbasis kekuatan', () => {
    const sampleDims = [
      {
        id: '1',
        result_id: 'r1',
        dimension_code: 'SENSORY_COMM',
        dimension_name: 'Pemrosesan Sensorik & Komunikasi Dini',
        raw_score: 21,
        normalized_score: 70,
        interpretation_code: 'balanced',
        interpretation_text: '',
        is_visible_in_free_report: true,
        created_at: '',
      },
      {
        id: '2',
        result_id: 'r1',
        dimension_code: 'COGNITIVE_EARLY',
        dimension_name: 'Perkembangan Kognitif Dini',
        raw_score: 12,
        normalized_score: 40,
        interpretation_code: 'needs_support',
        interpretation_text: '',
        is_visible_in_free_report: false,
        created_at: '',
      },
    ]
    const analysis = buildRichReportAnalysis(
      'Arka',
      '1 tahun 10 bulan',
      'MODEL_A_1_5',
      sampleDims
    )
    expect(analysis.perspectives).toHaveLength(5)
    expect(analysis.topDimensions[0].dimension_code).toBe('SENSORY_COMM')
    expect(analysis.actionPlans[0].dimensionCode).toBe('COGNITIVE_EARLY')
    expect(analysis.dailySchedule).toHaveLength(5)
  })
})
