import { describe, expect, it } from 'vitest'
import { calculateChildAge } from '../age'
import { computeDimensionScores } from '../scoring'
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
