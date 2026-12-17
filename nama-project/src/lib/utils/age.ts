export type QuestionnaireModelCode = 'MODEL_A_1_5' | 'MODEL_B_6_12' | 'OUT_OF_RANGE'

export interface ChildAgeCalculation {
  years: number
  months: number
  totalMonths: number
  isFuture: boolean
  modelCode: QuestionnaireModelCode
  eligible: boolean
  label: string
  reason?: string
}

/**
 * Menghitung umur anak dalam tahun dan bulan secara akurat dari tanggal lahir
 * terhadap tanggal referensi (default: hari ini).
 *
 * Aturan PRD Section 5.1 & 5.2:
 * - Umur 1 tahun tepat (1 thn 0 bln) sampai sebelum 6 tahun (5 thn 11 bln) -> MODEL_A_1_5
 * - Umur 6 tahun tepat (6 thn 0 bln) sampai sebelum 13 tahun (12 thn 11 bln) -> MODEL_B_6_12
 * - Di bawah 1 tahun atau 13 tahun ke atas -> OUT_OF_RANGE (tidak dapat membuat attempt)
 */
export function calculateChildAge(
  dateOfBirthStr: string,
  referenceDate: Date = new Date()
): ChildAgeCalculation {
  const parts = dateOfBirthStr.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return {
      years: 0,
      months: 0,
      totalMonths: 0,
      isFuture: false,
      modelCode: 'OUT_OF_RANGE',
      eligible: false,
      label: 'Tanggal lahir tidak valid',
      reason: 'Format tanggal lahir tidak valid.',
    }
  }

  const [birthYear, birthMonth, birthDay] = parts
  const refYear = referenceDate.getFullYear()
  const refMonth = referenceDate.getMonth() + 1
  const refDay = referenceDate.getDate()

  // Compare YYYY-MM-DD in local calendar terms
  const isFuture =
    birthYear > refYear ||
    (birthYear === refYear && birthMonth > refMonth) ||
    (birthYear === refYear && birthMonth === refMonth && birthDay > refDay)

  if (isFuture) {
    return {
      years: 0,
      months: 0,
      totalMonths: 0,
      isFuture: true,
      modelCode: 'OUT_OF_RANGE',
      eligible: false,
      label: 'Tanggal di masa depan',
      reason: 'Tanggal lahir tidak boleh melebihi hari ini.',
    }
  }

  let years = refYear - birthYear
  let months = refMonth - birthMonth
  if (refDay < birthDay) {
    months -= 1
  }
  if (months < 0) {
    years -= 1
    months += 12
  }

  const totalMonths = years * 12 + months
  const label =
    years === 0
      ? `${months} bulan`
      : months === 0
        ? `${years} tahun`
        : `${years} tahun ${months} bulan`

  if (years >= 1 && years <= 5) {
    return {
      years,
      months,
      totalMonths,
      isFuture: false,
      modelCode: 'MODEL_A_1_5',
      eligible: true,
      label,
    }
  }

  if (years >= 6 && years <= 12) {
    return {
      years,
      months,
      totalMonths,
      isFuture: false,
      modelCode: 'MODEL_B_6_12',
      eligible: true,
      label,
    }
  }

  return {
    years,
    months,
    totalMonths,
    isFuture: false,
    modelCode: 'OUT_OF_RANGE',
    eligible: false,
    label,
    reason:
      years < 1
        ? 'Asesmen saat ini tersedia mulai usia 1 tahun (12 bulan).'
        : 'Asesmen saat ini tersedia untuk anak usia 1–12 tahun (sebelum ulang tahun ke-13).',
  }
}

export function getModelDisplayName(code: QuestionnaireModelCode | string): string {
  if (code === 'MODEL_A_1_5') return 'Model A (Usia 1–5 Tahun)'
  if (code === 'MODEL_B_6_12') return 'Model B (Usia 6–12 Tahun)'
  return 'Di Luar Rentang Usia'
}
