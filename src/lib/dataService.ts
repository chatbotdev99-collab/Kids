import type {
  AppRole,
  AssessmentAnswer,
  AssessmentAttempt,
  AssessmentDimension,
  AssessmentResult,
  AuditLog,
  Child,
  ChildSex,
  CmsContent,
  Consent,
  ConsentType,
  Entitlement,
  Order,
  OrderItem,
  Payment,
  Product,
  ProductType,
  Profile,
  Question,
  QuestionnaireStatus,
  QuestionnaireTemplate,
  QuestionnaireVersion,
  Recommendation,
  ResultDimension,
  ScoringThresholdRule,
} from '../types/database'
import { createInitialSeedState, type LocalDbState } from './seedData'
import { isSupabaseConfigured, supabase } from './supabase'
import { calculateChildAge, getModelDisplayName } from './utils/age'
import { generateId, generateOrderNumber } from './utils/format'
import { computeDimensionScores, matchRecommendationsForResult } from './utils/scoring'

const STORAGE_KEY = 'tumbuhkecil_mvp_state_v2'

function loadState(): LocalDbState {
  if (typeof window === 'undefined') return createInitialSeedState()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const seed = createInitialSeedState()
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed))
      return seed
    }
    return JSON.parse(raw) as LocalDbState
  } catch {
    const seed = createInitialSeedState()
    return seed
  }
}

function saveState(state: LocalDbState): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function nowIso(): string {
  return new Date().toISOString()
}

function addAudit(
  state: LocalDbState,
  actorId: string | null,
  action: string,
  entityTable: string,
  entityId: string | null,
  metadata: Record<string, unknown> = {}
) {
  const actor = state.profiles.find((p) => p.id === actorId)
  state.audit_logs.unshift({
    id: generateId('audit'),
    actor_id: actorId,
    actor_name: actor?.full_name ?? 'Sistem',
    action,
    entity_table: entityTable,
    entity_id: entityId,
    metadata,
    created_at: nowIso(),
  })
}

function mapAuthError(message?: string): string {
  const msg = (message ?? '').toLowerCase()
  if (msg.includes('rate limit')) {
    return 'Batas pengiriman email Supabase tercapai (rate limit). Tunggu beberapa menit, atau matikan "Confirm email" di Supabase Dashboard → Authentication → Providers → Email.'
  }
  if (msg.includes('already registered') || msg.includes('already exists')) {
    return 'Email ini sudah terdaftar. Silakan masuk melalui halaman Login.'
  }
  if (msg.includes('invalid login credentials')) {
    return 'Email atau kata sandi salah.'
  }
  if (msg.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Silakan cek kotak masuk email Anda atau matikan Confirm email di Supabase.'
  }
  return message ?? 'Terjadi kendala autentikasi.'
}

export const dataService = {
  isDemoMode: !isSupabaseConfigured,

  resetDemoData(): void {
    const seed = createInitialSeedState()
    saveState(seed)
  },

  // ---------------- AUTH & PROFILE ----------------
  async getCurrentProfile(): Promise<Profile | null> {
    if (isSupabaseConfigured && supabase) {
      const { data: authData } = await supabase.auth.getUser()
      if (!authData.user) return null
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single()
      if (!data) return null
      return { ...data, email: authData.user.email ?? '' } as Profile
    }

    const state = loadState()
    if (!state.currentUserId) return null
    return state.profiles.find((p) => p.id === state.currentUserId) ?? null
  },

  async login(email: string, password: string): Promise<Profile> {
    const normalizedEmail = email.trim().toLowerCase()
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      })
      if (error || !data.user) {
        throw new Error(mapAuthError(error?.message))
      }
      const profile = await this.getCurrentProfile()
      if (!profile) throw new Error('Profil pengguna tidak ditemukan.')
      return profile
    }

    const state = loadState()
    const profile = state.profiles.find(
      (p) => p.email.toLowerCase() === normalizedEmail
    )
    if (!profile) {
      throw new Error('Akun dengan email tersebut belum terdaftar.')
    }
    const savedPass = state.passwords[normalizedEmail]
    if (savedPass && savedPass !== password) {
      throw new Error('Kata sandi tidak sesuai.')
    }
    state.currentUserId = profile.id
    saveState(state)
    return profile
  },

  async register(params: {
    email: string
    password: string
    fullName: string
    phone?: string
  }): Promise<Profile> {
    const normalizedEmail = params.email.trim().toLowerCase()
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password: params.password,
        options: {
          data: { full_name: params.fullName.trim() },
        },
      })
      if (error || !data.user) {
        throw new Error(mapAuthError(error?.message))
      }
      if (!data.session) {
        throw new Error(
          'Akun berhasil dibuat, namun memerlukan konfirmasi email. Silakan cek kotak masuk Anda (atau matikan "Confirm email" di Supabase Auth agar bisa langsung masuk).'
        )
      }
      const profile = await this.getCurrentProfile()
      if (profile) return profile
      return {
        id: data.user.id,
        email: normalizedEmail,
        full_name: params.fullName.trim(),
        phone: params.phone ?? null,
        role: 'parent',
        created_at: nowIso(),
        updated_at: nowIso(),
      }
    }

    const state = loadState()
    if (state.profiles.some((p) => p.email.toLowerCase() === normalizedEmail)) {
      throw new Error('Email ini sudah terdaftar. Silakan masuk.')
    }
    const newProfile: Profile = {
      id: generateId('user'),
      email: normalizedEmail,
      full_name: params.fullName.trim(),
      phone: params.phone?.trim() || null,
      role: 'parent',
      created_at: nowIso(),
      updated_at: nowIso(),
    }
    state.profiles.push(newProfile)
    state.passwords[normalizedEmail] = params.password
    state.currentUserId = newProfile.id
    saveState(state)
    return newProfile
  },

  async logout(): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut()
      return
    }
    const state = loadState()
    state.currentUserId = null
    saveState(state)
  },

  async requestPasswordReset(email: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim())
      if (error) throw new Error(error.message)
      return
    }
    // Demo mode succeeds silently
  },

  async switchDemoRole(role: AppRole): Promise<Profile> {
    const state = loadState()
    const target = state.profiles.find((p) => p.role === role)
    if (!target) throw new Error('Akun demo untuk role tersebut tidak ditemukan.')
    state.currentUserId = target.id
    saveState(state)
    return target
  },

  async updateProfile(
    userId: string,
    updates: { full_name: string; phone: string | null }
  ): Promise<Profile> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('profiles')
        .update({ full_name: updates.full_name, phone: updates.phone })
        .eq('id', userId)
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      const current = await this.getCurrentProfile()
      return { ...data, email: current?.email ?? '' } as Profile
    }
    const state = loadState()
    const idx = state.profiles.findIndex((p) => p.id === userId)
    if (idx === -1) throw new Error('Profil tidak ditemukan.')
    state.profiles[idx] = {
      ...state.profiles[idx],
      full_name: updates.full_name,
      phone: updates.phone,
      updated_at: nowIso(),
    }
    saveState(state)
    return state.profiles[idx]
  },

  // ---------------- CONSENTS ----------------
  async getConsents(userId: string): Promise<Consent[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('consents')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
      if (error) throw new Error(error.message)
      return (data ?? []) as Consent[]
    }
    const state = loadState()
    return state.consents.filter((c) => c.user_id === userId)
  },

  async hasChildDataConsent(userId: string): Promise<boolean> {
    const consents = await this.getConsents(userId)
    return consents.some(
      (c) =>
        c.consent_type === 'child_data_processing' &&
        c.accepted &&
        !c.withdrawn_at
    )
  },

  async recordConsent(
    userId: string,
    consentType: ConsentType,
    policyVersion = 'v1.0'
  ): Promise<Consent> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('consents')
        .insert({
          user_id: userId,
          consent_type: consentType,
          policy_version: policyVersion,
          accepted: true,
          accepted_at: nowIso(),
        })
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      return data as Consent
    }
    const state = loadState()
    const consent: Consent = {
      id: generateId('consent'),
      user_id: userId,
      consent_type: consentType,
      policy_version: policyVersion,
      accepted: true,
      accepted_at: nowIso(),
      withdrawn_at: null,
      created_at: nowIso(),
    }
    state.consents.unshift(consent)
    saveState(state)
    return consent
  },

  // ---------------- CHILDREN ----------------
  async listChildren(parentId: string): Promise<Child[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('children')
        .select('*')
        .eq('parent_id', parentId)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
      if (error) throw new Error(error.message)
      return (data ?? []) as Child[]
    }
    const state = loadState()
    return state.children.filter(
      (c) => c.parent_id === parentId && c.is_active
    )
  },

  async getChild(parentId: string, childId: string): Promise<Child | null> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('children')
        .select('*')
        .eq('id', childId)
        .eq('parent_id', parentId)
        .maybeSingle()
      return (data as Child | null) ?? null
    }
    const state = loadState()
    return (
      state.children.find(
        (c) => c.id === childId && c.parent_id === parentId && c.is_active
      ) ?? null
    )
  },

  async createChild(
    parentId: string,
    input: {
      display_name: string
      date_of_birth: string
      sex: ChildSex | null
      notes: string | null
    }
  ): Promise<Child> {
    const ageCheck = calculateChildAge(input.date_of_birth)
    if (ageCheck.isFuture) {
      throw new Error('Tanggal lahir anak tidak boleh di masa depan.')
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('children')
        .insert({
          parent_id: parentId,
          display_name: input.display_name.trim(),
          date_of_birth: input.date_of_birth,
          sex: input.sex,
          notes: input.notes?.trim() || null,
        })
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      return data as Child
    }

    const state = loadState()
    const child: Child = {
      id: generateId('child'),
      parent_id: parentId,
      display_name: input.display_name.trim(),
      date_of_birth: input.date_of_birth,
      sex: input.sex,
      notes: input.notes?.trim() || null,
      is_active: true,
      created_at: nowIso(),
      updated_at: nowIso(),
    }
    state.children.unshift(child)
    saveState(state)
    return child
  },

  async updateChild(
    parentId: string,
    childId: string,
    input: {
      display_name: string
      date_of_birth: string
      sex: ChildSex | null
      notes: string | null
    }
  ): Promise<Child> {
    const ageCheck = calculateChildAge(input.date_of_birth)
    if (ageCheck.isFuture) {
      throw new Error('Tanggal lahir anak tidak boleh di masa depan.')
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('children')
        .update({
          display_name: input.display_name.trim(),
          date_of_birth: input.date_of_birth,
          sex: input.sex,
          notes: input.notes?.trim() || null,
        })
        .eq('id', childId)
        .eq('parent_id', parentId)
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      return data as Child
    }

    const state = loadState()
    const idx = state.children.findIndex(
      (c) => c.id === childId && c.parent_id === parentId
    )
    if (idx === -1) throw new Error('Profil anak tidak ditemukan.')
    state.children[idx] = {
      ...state.children[idx],
      display_name: input.display_name.trim(),
      date_of_birth: input.date_of_birth,
      sex: input.sex,
      notes: input.notes?.trim() || null,
      updated_at: nowIso(),
    }
    saveState(state)
    return state.children[idx]
  },

  async deleteChild(parentId: string, childId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('children')
        .delete()
        .eq('id', childId)
        .eq('parent_id', parentId)
      if (error) throw new Error(error.message)
      return
    }
    const state = loadState()
    state.children = state.children.filter(
      (c) => !(c.id === childId && c.parent_id === parentId)
    )
    saveState(state)
  },

  // ---------------- ASSESSMENTS ----------------
  async startAssessment(
    parentId: string,
    childId: string
  ): Promise<AssessmentAttempt> {
    const child = await this.getChild(parentId, childId)
    if (!child) throw new Error('Profil anak tidak ditemukan.')

    const age = calculateChildAge(child.date_of_birth)
    if (!age.eligible || age.modelCode === 'OUT_OF_RANGE') {
      throw new Error(
        age.reason ?? 'Usia anak berada di luar rentang asesmen (1–12 tahun).'
      )
    }

    if (isSupabaseConfigured && supabase) {
      const { data: tpl } = await supabase
        .from('questionnaire_templates')
        .select('id, code')
        .eq('code', age.modelCode)
        .eq('is_active', true)
        .single()
      if (!tpl) throw new Error('Template kuesioner tidak ditemukan.')

      const { data: ver } = await supabase
        .from('questionnaire_versions')
        .select('*')
        .eq('template_id', tpl.id)
        .eq('status', 'published')
        .order('version_number', { ascending: false })
        .limit(1)
        .single()
      if (!ver) {
        throw new Error(
          'Belum ada versi kuesioner yang dipublikasikan untuk kelompok usia ini.'
        )
      }

      const { data: attempt, error } = await supabase
        .from('assessment_attempts')
        .insert({
          parent_id: parentId,
          child_id: child.id,
          questionnaire_version_id: ver.id,
          status: 'in_progress',
          age_years_snapshot: age.years,
          age_months_snapshot: age.months,
          child_name_snapshot: child.display_name,
          questionnaire_code_snapshot: tpl.code,
        })
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      return attempt as AssessmentAttempt
    }

    const state = loadState()
    const tpl = state.questionnaire_templates.find(
      (t) => t.code === age.modelCode && t.is_active
    )
    if (!tpl) throw new Error('Template kuesioner tidak ditemukan.')

    const publishedVersions = state.questionnaire_versions
      .filter((v) => v.template_id === tpl.id && v.status === 'published')
      .sort((a, b) => b.version_number - a.version_number)

    const ver = publishedVersions[0]
    if (!ver) {
      throw new Error(
        'Belum ada versi kuesioner yang dipublikasikan untuk kelompok usia ini.'
      )
    }

    const attempt: AssessmentAttempt = {
      id: generateId('attempt'),
      parent_id: parentId,
      child_id: child.id,
      questionnaire_version_id: ver.id,
      status: 'in_progress',
      started_at: nowIso(),
      submitted_at: null,
      scored_at: null,
      age_years_snapshot: age.years,
      age_months_snapshot: age.months,
      child_name_snapshot: child.display_name,
      questionnaire_code_snapshot: tpl.code,
      created_at: nowIso(),
      updated_at: nowIso(),
    }
    state.assessment_attempts.unshift(attempt)
    saveState(state)
    return attempt
  },

  async listAttempts(parentId: string, childId?: string): Promise<AssessmentAttempt[]> {
    if (isSupabaseConfigured && supabase) {
      let query = supabase
        .from('assessment_attempts')
        .select('*')
        .eq('parent_id', parentId)
        .order('created_at', { ascending: false })
      if (childId) query = query.eq('child_id', childId)
      const { data, error } = await query
      if (error) throw new Error(error.message)
      return (data ?? []) as AssessmentAttempt[]
    }
    const state = loadState()
    return state.assessment_attempts.filter(
      (a) => a.parent_id === parentId && (!childId || a.child_id === childId)
    )
  },

  async getAttemptBundle(parentId: string, attemptId: string): Promise<{
    attempt: AssessmentAttempt
    version: QuestionnaireVersion
    dimensions: AssessmentDimension[]
    questions: Question[]
    answers: AssessmentAnswer[]
  } | null> {
    if (isSupabaseConfigured && supabase) {
      const { data: attempt } = await supabase
        .from('assessment_attempts')
        .select('*')
        .eq('id', attemptId)
        .eq('parent_id', parentId)
        .maybeSingle()
      if (!attempt) return null

      const [{ data: version }, { data: dimensions }, { data: questions }, { data: answers }] =
        await Promise.all([
          supabase
            .from('questionnaire_versions')
            .select('*')
            .eq('id', attempt.questionnaire_version_id)
            .single(),
          supabase
            .from('assessment_dimensions')
            .select('*')
            .eq('questionnaire_version_id', attempt.questionnaire_version_id)
            .order('display_order'),
          supabase
            .from('questions')
            .select('*, options:question_options(*)')
            .eq('questionnaire_version_id', attempt.questionnaire_version_id)
            .eq('is_active', true)
            .order('display_order'),
          supabase
            .from('assessment_answers')
            .select('*')
            .eq('attempt_id', attemptId),
        ])

      return {
        attempt: attempt as AssessmentAttempt,
        version: version as QuestionnaireVersion,
        dimensions: (dimensions ?? []) as AssessmentDimension[],
        questions: (questions ?? []) as Question[],
        answers: (answers ?? []) as AssessmentAnswer[],
      }
    }

    const state = loadState()
    const attempt = state.assessment_attempts.find(
      (a) => a.id === attemptId && a.parent_id === parentId
    )
    if (!attempt) return null

    const version = state.questionnaire_versions.find(
      (v) => v.id === attempt.questionnaire_version_id
    )
    if (!version) return null

    const dimensions = state.assessment_dimensions
      .filter((d) => d.questionnaire_version_id === version.id)
      .sort((a, b) => a.display_order - b.display_order)

    const questions = state.questions
      .filter((q) => q.questionnaire_version_id === version.id && q.is_active)
      .sort((a, b) => a.display_order - b.display_order)
      .map((q) => ({
        ...q,
        options: state.question_options
          .filter((o) => o.question_id === q.id)
          .sort((a, b) => a.display_order - b.display_order),
      }))

    const answers = state.assessment_answers.filter(
      (a) => a.attempt_id === attemptId
    )

    return { attempt, version, dimensions, questions, answers }
  },

  async saveAnswer(params: {
    attemptId: string
    questionId: string
    selectedOptionId: string | null
    numericValue: number | null
    answerValue?: unknown
  }): Promise<AssessmentAnswer> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('assessment_answers')
        .upsert(
          {
            attempt_id: params.attemptId,
            question_id: params.questionId,
            selected_option_id: params.selectedOptionId,
            numeric_value: params.numericValue,
            answer_value: params.answerValue ?? null,
            answered_at: nowIso(),
          },
          { onConflict: 'attempt_id,question_id' }
        )
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      return data as AssessmentAnswer
    }

    const state = loadState()
    const attempt = state.assessment_attempts.find(
      (a) => a.id === params.attemptId
    )
    if (!attempt || attempt.status !== 'in_progress') {
      throw new Error('Sesi asesmen sudah dikirim dan tidak dapat diubah.')
    }

    const existingIdx = state.assessment_answers.findIndex(
      (a) =>
        a.attempt_id === params.attemptId && a.question_id === params.questionId
    )
    const answer: AssessmentAnswer = {
      id:
        existingIdx >= 0
          ? state.assessment_answers[existingIdx].id
          : generateId('ans'),
      attempt_id: params.attemptId,
      question_id: params.questionId,
      selected_option_id: params.selectedOptionId,
      numeric_value: params.numericValue,
      answer_value: params.answerValue ?? null,
      answered_at: nowIso(),
    }

    if (existingIdx >= 0) {
      state.assessment_answers[existingIdx] = answer
    } else {
      state.assessment_answers.push(answer)
    }
    attempt.updated_at = nowIso()
    saveState(state)
    return answer
  },

  async submitAssessment(parentId: string, attemptId: string): Promise<string> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('submit_assessment_rpc', {
        _attempt_id: attemptId,
      })
      if (error) throw new Error(error.message)
      return data as string
    }

    const state = loadState()
    const attempt = state.assessment_attempts.find(
      (a) => a.id === attemptId && a.parent_id === parentId
    )
    if (!attempt) throw new Error('Sesi asesmen tidak ditemukan.')

    // Idempotent check: never create duplicate results on double submit
    const existingResult = state.assessment_results.find(
      (r) => r.attempt_id === attemptId
    )
    if (existingResult) {
      return existingResult.id
    }

    const version = state.questionnaire_versions.find(
      (v) => v.id === attempt.questionnaire_version_id
    )
    const dimensions = state.assessment_dimensions.filter(
      (d) => d.questionnaire_version_id === attempt.questionnaire_version_id
    )
    const questions = state.questions.filter(
      (q) =>
        q.questionnaire_version_id === attempt.questionnaire_version_id &&
        q.is_active
    )
    const answers = state.assessment_answers.filter(
      (a) => a.attempt_id === attemptId
    )

    const answerIds = new Set(answers.map((a) => a.question_id))
    const missingRequired = questions.filter(
      (q) => q.is_required && !answerIds.has(q.id)
    )
    if (missingRequired.length > 0) {
      throw new Error(
        `Masih ada ${missingRequired.length} pertanyaan wajib yang belum dijawab.`
      )
    }

    const computedDims = computeDimensionScores(
      dimensions,
      questions,
      answers,
      state.scoring_thresholds
    )
    const sortedByScore = [...computedDims].sort(
      (a, b) => b.normalized_score - a.normalized_score
    )
    const strongest = sortedByScore[0]
    const needsSupport = computedDims.some(
      (d) => d.interpretation_code === 'needs_support'
    )

    const resultId = generateId('result')
    const ageLabel =
      attempt.age_months_snapshot > 0
        ? `${attempt.age_years_snapshot} tahun ${attempt.age_months_snapshot} bulan`
        : `${attempt.age_years_snapshot} tahun`

    const summaryTitle = strongest
      ? `Profil Observasi ${attempt.child_name_snapshot}: Menonjol di ${strongest.dimension_name}`
      : `Ringkasan Observasi ${attempt.child_name_snapshot}`

    const matchedRecs = matchRecommendationsForResult(
      computedDims,
      attempt.age_years_snapshot,
      state.recommendations
    )

    const newResult: AssessmentResult = {
      id: resultId,
      attempt_id: attempt.id,
      parent_id: parentId,
      child_id: attempt.child_id,
      summary_title: summaryTitle,
      free_summary: {
        headline: summaryTitle,
        overview: `Berdasarkan pengamatan Anda terhadap ${attempt.child_name_snapshot} (${ageLabel}), terlihat pola kebiasaan dan preferensi belajar yang unik. Ringkasan ini membantu orang tua memilih aktivitas harian yang suportif.`,
        age_label: ageLabel,
        questionnaire_label: getModelDisplayName(
          attempt.questionnaire_code_snapshot
        ),
        highlights: computedDims
          .filter((d) => d.is_visible_in_free_report)
          .map((d) => ({
            dimension_code: d.dimension_code,
            dimension_name: d.dimension_name,
            summary: d.interpretation_text,
          })),
        starter_tips: [
          'Luangkan 15 menit setiap hari untuk berinteraksi penuh perhatian bersama anak tanpa distraksi gawai.',
          'Gunakan pujian yang menghargai usaha anak agar rasa percaya dirinya bertumbuh secara alami.',
          'Berikan pengingat transisi 5 menit sebelum berpindah aktivitas agar anak lebih siap.',
        ],
      },
      premium_report: {
        questionnaire_version_id: attempt.questionnaire_version_id,
        questionnaire_title: version?.title ?? 'Kuesioner Observasi',
        learning_strategies:
          attempt.questionnaire_code_snapshot === 'MODEL_A_1_5'
            ? [
                'Libatkan anak dalam permainan eksplorasi sensori sederhana setiap hari untuk merangsang rasa ingin tahu.',
                'Bacakan buku bergambar secara interaktif sambil menunjuk objek dan menirukan bunyi bersama.',
                'Berikan pilihan terbatas (misalnya dua pilihan baju atau buku) untuk melatih kemandirian dini.',
              ]
            : [
                'Gabungkan penjelasan visual (gambar/diagram) dengan contoh praktik nyata saat mendampingi belajar.',
                'Bagi waktu pengerjaan PR menjadi sesi pendek 15–20 menit diselingi jeda peregangan 5 menit.',
                'Ajak anak menceritakan kembali materi dengan bahasanya sendiri untuk memperkuat pemahaman.',
              ],
        daily_routines: [
          'Susun jadwal visual sederhana di dinding rumah agar anak mengetahui urutan aktivitas harian.',
          'Jaga konsistensi jam tidur dan bangun untuk mendukung kestabilan emosi dan energi belajar.',
          'Sediakan sudut belajar atau bermain yang tenang dengan pencahayaan nyaman dan minim gangguan.',
        ],
        home_activities:
          attempt.questionnaire_code_snapshot === 'MODEL_A_1_5'
            ? [
                'Permainan menyortir warna dan bentuk dengan benda aman di rumah.',
                'Bermain peran sederhana (masak-masakan, dokter-dokteran) untuk memperkaya kosakata.',
                'Aktivitas motorik kasar ringan seperti berjalan di atas garis lakban atau menari bersama.',
              ]
            : [
                'Membuat peta pikiran warna-warni untuk merangkum pelajaran favorit anak.',
                'Permainan papan (board game) keluarga untuk melatih giliran, fokus, dan kerja sama.',
                'Proyek akhir pekan kecil (memasak sederhana atau eksperimen sains rumah).',
              ],
        professional_note: needsSupport
          ? 'Beberapa dimensi menunjukkan area yang dapat memperoleh manfaat dari dukungan tambahan. Bila tantangan tersebut terasa menetap di rumah maupun sekolah, pertimbangkan berdiskusi dengan psikolog anak atau tenaga profesional tumbuh kembang.'
          : null,
      },
      is_premium_unlocked: false,
      disclaimer:
        'Hasil ini merupakan ringkasan observasi edukatif berbasis jawaban orang tua dan bukan diagnosis medis, psikologis, ADHD, autisme, atau penilaian klinis.',
      scoring_version: 'v1.0-draft',
      generated_at: nowIso(),
      created_at: nowIso(),
    }

    state.assessment_results.unshift(newResult)

    for (const d of computedDims) {
      state.result_dimensions.push({
        id: generateId('rdim'),
        result_id: resultId,
        dimension_code: d.dimension_code,
        dimension_name: d.dimension_name,
        raw_score: d.raw_score,
        normalized_score: d.normalized_score,
        interpretation_code: d.interpretation_code,
        interpretation_text: d.interpretation_text,
        is_visible_in_free_report: d.is_visible_in_free_report,
        created_at: nowIso(),
      })
    }

    matchedRecs.forEach((rec, idx) => {
      state.result_recommendations.push({
        id: generateId('rrec'),
        result_id: resultId,
        recommendation_id: rec.id,
        rationale: rec.dimension_code
          ? `Relevan dengan dimensi ${rec.dimension_code}`
          : 'Sesuai rentang usia anak',
        display_order: idx + 1,
      })
    })

    attempt.status = 'scored'
    attempt.submitted_at = nowIso()
    attempt.scored_at = nowIso()
    attempt.updated_at = nowIso()

    saveState(state)
    return resultId
  },

  // ---------------- RESULTS & REPORTS ----------------
  async listResults(parentId: string): Promise<AssessmentResult[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('assessment_results')
        .select('*')
        .eq('parent_id', parentId)
        .order('created_at', { ascending: false })
      if (error) throw new Error(error.message)
      return (data ?? []) as AssessmentResult[]
    }
    const state = loadState()
    return state.assessment_results.filter((r) => r.parent_id === parentId)
  },

  async getResultDetail(parentId: string, resultId: string): Promise<{
    result: AssessmentResult
    attempt: AssessmentAttempt | null
    dimensions: ResultDimension[]
    recommendations: Recommendation[]
    hasPremiumEntitlement: boolean
  } | null> {
    if (isSupabaseConfigured && supabase) {
      const { data: result } = await supabase
        .from('assessment_results')
        .select('*')
        .eq('id', resultId)
        .eq('parent_id', parentId)
        .maybeSingle()
      if (!result) return null

      const [{ data: attempt }, { data: dims }, { data: rrecs }, { data: ents }] =
        await Promise.all([
          supabase
            .from('assessment_attempts')
            .select('*')
            .eq('id', result.attempt_id)
            .maybeSingle(),
          supabase
            .from('result_dimensions')
            .select('*')
            .eq('result_id', resultId),
          supabase
            .from('result_recommendations')
            .select('recommendation:recommendations(*)')
            .eq('result_id', resultId)
            .order('display_order'),
          supabase
            .from('entitlements')
            .select('*')
            .eq('parent_id', parentId)
            .eq('result_id', resultId)
            .eq('entitlement_type', 'premium_report')
            .is('revoked_at', null),
        ])

      const hasPremiumEntitlement =
        Boolean(result.is_premium_unlocked) || (ents ?? []).length > 0
      const recs = (rrecs ?? [])
        .map((row: { recommendation?: unknown }) => row.recommendation)
        .filter(Boolean) as Recommendation[]

      return {
        result: result as AssessmentResult,
        attempt: (attempt as AssessmentAttempt | null) ?? null,
        dimensions: (dims ?? []) as ResultDimension[],
        recommendations: recs,
        hasPremiumEntitlement,
      }
    }

    const state = loadState()
    const result = state.assessment_results.find(
      (r) => r.id === resultId && r.parent_id === parentId
    )
    if (!result) return null

    const attempt =
      state.assessment_attempts.find((a) => a.id === result.attempt_id) ?? null
    const dimensions = state.result_dimensions.filter(
      (d) => d.result_id === resultId
    )
    const recLinks = state.result_recommendations
      .filter((rr) => rr.result_id === resultId)
      .sort((a, b) => a.display_order - b.display_order)
    const recommendations = recLinks
      .map((rr) =>
        state.recommendations.find((r) => r.id === rr.recommendation_id)
      )
      .filter((r): r is Recommendation => Boolean(r))

    const hasPremiumEntitlement =
      result.is_premium_unlocked ||
      state.entitlements.some(
        (e) =>
          e.parent_id === parentId &&
          e.result_id === resultId &&
          e.entitlement_type === 'premium_report' &&
          !e.revoked_at
      )

    return {
      result,
      attempt,
      dimensions,
      recommendations,
      hasPremiumEntitlement,
    }
  },

  // ---------------- PRODUCTS ----------------
  async listPublishedProducts(): Promise<Product[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('is_published', true)
        .eq('is_active', true)
        .order('created_at', { ascending: true })
      if (error) throw new Error(error.message)
      return (data ?? []) as Product[]
    }
    const state = loadState()
    return state.products.filter((p) => p.is_published && p.is_active)
  },

  async getProductBySlug(slug: string): Promise<Product | null> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('products')
        .select('*')
        .eq('slug', slug)
        .eq('is_published', true)
        .eq('is_active', true)
        .maybeSingle()
      return (data as Product | null) ?? null
    }
    const state = loadState()
    return (
      state.products.find(
        (p) => p.slug === slug && p.is_published && p.is_active
      ) ?? null
    )
  },

  // ---------------- ORDERS, CHECKOUT, WEBHOOK & ENTITLEMENTS ----------------
  async createCheckoutOrder(params: {
    parentId: string
    productId: string
    childId?: string | null
    relatedResultId?: string | null
  }): Promise<Order> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('create_checkout_order_rpc', {
        _product_id: params.productId,
        _child_id: params.childId ?? null,
        _related_result_id: params.relatedResultId ?? null,
      })
      if (error) throw new Error(error.message)
      return data as Order
    }

    const state = loadState()
    const product = state.products.find(
      (p) => p.id === params.productId && p.is_published && p.is_active
    )
    if (!product) throw new Error('Produk tidak ditemukan atau tidak aktif.')

    const order: Order = {
      id: generateId('order'),
      parent_id: params.parentId,
      child_id: params.childId ?? null,
      order_number: generateOrderNumber(),
      status: 'pending',
      subtotal_amount: product.price_amount,
      discount_amount: 0,
      total_amount: product.price_amount,
      currency: product.currency,
      notes: null,
      paid_at: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    }

    const item: OrderItem = {
      id: generateId('oitem'),
      order_id: order.id,
      product_id: product.id,
      item_name_snapshot: product.title,
      product_type_snapshot: product.product_type,
      quantity: 1,
      unit_price_amount: product.price_amount,
      total_price_amount: product.price_amount,
      related_result_id: params.relatedResultId ?? null,
      created_at: nowIso(),
    }

    state.orders.unshift(order)
    state.order_items.push(item)
    saveState(state)
    return order
  },

  async listOrders(parentId: string): Promise<
    Array<{ order: Order; items: OrderItem[]; payments: Payment[] }>
  > {
    if (isSupabaseConfigured && supabase) {
      const { data: orders, error } = await supabase
        .from('orders')
        .select('*')
        .eq('parent_id', parentId)
        .order('created_at', { ascending: false })
      if (error) throw new Error(error.message)
      const orderIds = (orders ?? []).map((o) => o.id)
      if (orderIds.length === 0) return []
      const [{ data: items }, { data: payments }] = await Promise.all([
        supabase.from('order_items').select('*').in('order_id', orderIds),
        supabase.from('payments').select('*').in('order_id', orderIds),
      ])
      return (orders ?? []).map((order) => ({
        order: order as Order,
        items: ((items ?? []) as OrderItem[]).filter(
          (i) => i.order_id === order.id
        ),
        payments: ((payments ?? []) as Payment[]).filter(
          (p) => p.order_id === order.id
        ),
      }))
    }

    const state = loadState()
    return state.orders
      .filter((o) => o.parent_id === parentId)
      .map((order) => ({
        order,
        items: state.order_items.filter((i) => i.order_id === order.id),
        payments: state.payments.filter((p) => p.order_id === order.id),
      }))
  },

  async getOrderDetail(parentId: string, orderId: string): Promise<{
    order: Order
    items: OrderItem[]
    payments: Payment[]
  } | null> {
    const all = await this.listOrders(parentId)
    return all.find((x) => x.order.id === orderId) ?? null
  },

  /**
   * Simulasi verifikasi webhook server-side di Mode Demo.
   * Idempotent: event_id yang sama atau order_item yang sama tidak akan
   * pernah menggandakan entitlement (sesuai PRD Section 10 & 14).
   */
  async simulateVerifiedPaymentWebhook(params: {
    orderId: string
    provider?: string
    eventId?: string
  }): Promise<{ status: 'processed' | 'already_processed'; granted: number }> {
    if (isSupabaseConfigured) {
      throw new Error(
        'Pada mode produksi, pembayaran hanya diverifikasi melalui Edge Function payment-webhook.'
      )
    }

    const state = loadState()
    const order = state.orders.find((o) => o.id === params.orderId)
    if (!order) throw new Error('Pesanan tidak ditemukan.')

    const provider = params.provider ?? 'demo_gateway'
    const eventId = params.eventId ?? `evt_${order.order_number}`

    const existingPayment = state.payments.find(
      (p) => p.provider === provider && p.provider_event_id === eventId
    )
    if (existingPayment) {
      return { status: 'already_processed', granted: 0 }
    }

    const payment: Payment = {
      id: generateId('pay'),
      order_id: order.id,
      provider,
      provider_reference: `REF-${order.order_number}`,
      provider_event_id: eventId,
      status: 'succeeded',
      amount: order.total_amount,
      currency: order.currency,
      payment_url: null,
      paid_at: nowIso(),
      verified_at: nowIso(),
      provider_payload: {
        verified_signature: true,
        event_id: eventId,
        amount: order.total_amount,
      },
      created_at: nowIso(),
      updated_at: nowIso(),
    }
    state.payments.unshift(payment)

    order.status = 'paid'
    order.paid_at = order.paid_at ?? nowIso()
    order.updated_at = nowIso()

    const items = state.order_items.filter((i) => i.order_id === order.id)
    let granted = 0
    for (const item of items) {
      const alreadyEntitled = state.entitlements.some(
        (e) => e.order_item_id === item.id
      )
      if (!alreadyEntitled) {
        const entitlement: Entitlement = {
          id: generateId('ent'),
          parent_id: order.parent_id,
          child_id: order.child_id,
          result_id: item.related_result_id,
          product_id: item.product_id,
          order_item_id: item.id,
          entitlement_type:
            item.product_type_snapshot === 'report'
              ? 'premium_report'
              : item.product_type_snapshot === 'course'
                ? 'course_access'
                : 'digital_product',
          starts_at: nowIso(),
          expires_at: null,
          revoked_at: null,
          created_at: nowIso(),
        }
        state.entitlements.unshift(entitlement)
        granted += 1
      }

      if (item.related_result_id && item.product_type_snapshot === 'report') {
        const res = state.assessment_results.find(
          (r) =>
            r.id === item.related_result_id && r.parent_id === order.parent_id
        )
        if (res) res.is_premium_unlocked = true
      }
    }

    saveState(state)
    return { status: 'processed', granted }
  },

  async listEntitlements(parentId: string): Promise<Entitlement[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('entitlements')
        .select('*')
        .eq('parent_id', parentId)
        .is('revoked_at', null)
      if (error) throw new Error(error.message)
      return (data ?? []) as Entitlement[]
    }
    const state = loadState()
    return state.entitlements.filter(
      (e) => e.parent_id === parentId && !e.revoked_at
    )
  },

  // ---------------- CMS / FAQ ----------------
  async listPublicFaq(): Promise<CmsContent[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('cms_contents')
        .select('*')
        .eq('content_type', 'faq')
        .eq('is_published', true)
        .order('display_order')
      return (data ?? []) as CmsContent[]
    }
    const state = loadState()
    return state.cms_contents
      .filter((c) => c.content_type === 'faq' && c.is_published)
      .sort((a, b) => a.display_order - b.display_order)
  },

  // ---------------- DATA EXPORT (PRIVACY) ----------------
  async exportParentData(parentId: string): Promise<Record<string, unknown>> {
    const [profile, consents, children, attempts, results, orders, entitlements] =
      await Promise.all([
        this.getCurrentProfile(),
        this.getConsents(parentId),
        this.listChildren(parentId),
        this.listAttempts(parentId),
        this.listResults(parentId),
        this.listOrders(parentId),
        this.listEntitlements(parentId),
      ])
    return {
      exported_at: nowIso(),
      profile,
      consents,
      children,
      attempts,
      results,
      orders,
      entitlements,
    }
  },

  // ============================================================
  // ADMIN OPERATIONS (Role-gated in UI + RLS in Supabase)
  // ============================================================
  async adminGetOverview(): Promise<{
    totalUsers: number
    totalChildren: number
    completedAssessments: number
    paidOrders: number
    totalRevenue: number
    activeProducts: number
  }> {
    if (isSupabaseConfigured && supabase) {
      const [
        { count: usersCount },
        { count: productsCount },
        { data: paidOrders },
      ] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }),
        supabase
          .from('products')
          .select('*', { count: 'exact', head: true })
          .eq('is_published', true)
          .eq('is_active', true),
        supabase.from('orders').select('total_amount').eq('status', 'paid'),
      ])
      return {
        totalUsers: usersCount ?? 0,
        totalChildren: 0,
        completedAssessments: 0,
        paidOrders: (paidOrders ?? []).length,
        totalRevenue: (paidOrders ?? []).reduce(
          (acc, o) => acc + Number(o.total_amount ?? 0),
          0
        ),
        activeProducts: productsCount ?? 0,
      }
    }

    const state = loadState()
    const paidOrders = state.orders.filter((o) => o.status === 'paid')
    return {
      totalUsers: state.profiles.length,
      totalChildren: state.children.filter((c) => c.is_active).length,
      completedAssessments: state.assessment_attempts.filter(
        (a) => a.status === 'scored'
      ).length,
      paidOrders: paidOrders.length,
      totalRevenue: paidOrders.reduce((sum, o) => sum + o.total_amount, 0),
      activeProducts: state.products.filter((p) => p.is_published && p.is_active)
        .length,
    }
  },

  async adminListQuestionnaires(): Promise<{
    templates: QuestionnaireTemplate[]
    versions: QuestionnaireVersion[]
    dimensions: AssessmentDimension[]
    questions: Question[]
  }> {
    if (isSupabaseConfigured && supabase) {
      const [{ data: templates }, { data: versions }, { data: dimensions }, { data: questions }] =
        await Promise.all([
          supabase.from('questionnaire_templates').select('*').order('age_min_years'),
          supabase
            .from('questionnaire_versions')
            .select('*')
            .order('version_number', { ascending: false }),
          supabase.from('assessment_dimensions').select('*').order('display_order'),
          supabase.from('questions').select('*').order('display_order'),
        ])
      return {
        templates: (templates ?? []) as QuestionnaireTemplate[],
        versions: (versions ?? []) as QuestionnaireVersion[],
        dimensions: (dimensions ?? []) as AssessmentDimension[],
        questions: (questions ?? []) as Question[],
      }
    }

    const state = loadState()
    return {
      templates: state.questionnaire_templates,
      versions: state.questionnaire_versions,
      dimensions: state.assessment_dimensions,
      questions: state.questions.map((q) => ({
        ...q,
        options: state.question_options.filter((o) => o.question_id === q.id),
      })),
    }
  },

  async adminCreateDraftVersion(
    actorId: string,
    templateId: string,
    cloneFromVersionId?: string
  ): Promise<QuestionnaireVersion> {
    if (isSupabaseConfigured && supabase) {
      const { data: existing } = await supabase
        .from('questionnaire_versions')
        .select('version_number')
        .eq('template_id', templateId)
        .order('version_number', { ascending: false })
        .limit(1)
      const nextNum = ((existing?.[0]?.version_number as number) ?? 0) + 1
      const { data: tpl } = await supabase
        .from('questionnaire_templates')
        .select('name')
        .eq('id', templateId)
        .single()
      const { data, error } = await supabase
        .from('questionnaire_versions')
        .insert({
          template_id: templateId,
          version_number: nextNum,
          status: 'draft',
          title: `${tpl?.name ?? 'Kuesioner'} v${nextNum} (Draft)`,
          intro_text:
            'Jawablah berdasarkan pengamatan keseharian anak. Hasil bersifat edukatif dan bukan diagnosis.',
          estimated_minutes: 10,
          created_by: actorId,
        })
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      return data as QuestionnaireVersion
    }

    const state = loadState()
    const tpl = state.questionnaire_templates.find((t) => t.id === templateId)
    if (!tpl) throw new Error('Template tidak ditemukan.')
    const existingNums = state.questionnaire_versions
      .filter((v) => v.template_id === templateId)
      .map((v) => v.version_number)
    const nextNum = (existingNums.length ? Math.max(...existingNums) : 0) + 1

    const newVersion: QuestionnaireVersion = {
      id: generateId('ver'),
      template_id: templateId,
      version_number: nextNum,
      status: 'draft',
      title: `${tpl.name} v${nextNum} (Draft)`,
      intro_text:
        'Jawablah berdasarkan pengamatan keseharian anak. Hasil bersifat edukatif dan bukan diagnosis.',
      estimated_minutes: tpl.code === 'MODEL_A_1_5' ? 10 : 15,
      published_at: null,
      created_by: actorId,
      created_at: nowIso(),
    }
    state.questionnaire_versions.unshift(newVersion)

    if (cloneFromVersionId) {
      const dimIdMap = new Map<string, string>()
      const srcDims = state.assessment_dimensions.filter(
        (d) => d.questionnaire_version_id === cloneFromVersionId
      )
      for (const d of srcDims) {
        const newDimId = generateId('dim')
        dimIdMap.set(d.id, newDimId)
        state.assessment_dimensions.push({
          ...d,
          id: newDimId,
          questionnaire_version_id: newVersion.id,
          created_at: nowIso(),
        })
      }

      const srcQuestions = state.questions.filter(
        (q) => q.questionnaire_version_id === cloneFromVersionId && q.is_active
      )
      for (const q of srcQuestions) {
        const newQId = generateId('q')
        state.questions.push({
          ...q,
          id: newQId,
          questionnaire_version_id: newVersion.id,
          dimension_id: q.dimension_id ? dimIdMap.get(q.dimension_id) ?? null : null,
          created_at: nowIso(),
        })
        const opts = state.question_options.filter((o) => o.question_id === q.id)
        for (const o of opts) {
          state.question_options.push({
            ...o,
            id: generateId('opt'),
            question_id: newQId,
          })
        }
      }
    }

    addAudit(
      state,
      actorId,
      'CREATE_QUESTIONNAIRE_DRAFT',
      'questionnaire_versions',
      newVersion.id,
      { template_code: tpl.code, version_number: nextNum }
    )
    saveState(state)
    return newVersion
  },

  async adminUpdateVersionStatus(
    actorId: string,
    versionId: string,
    status: QuestionnaireStatus
  ): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('questionnaire_versions')
        .update({
          status,
          published_at: status === 'published' ? nowIso() : undefined,
        })
        .eq('id', versionId)
      if (error) throw new Error(error.message)
      return
    }

    const state = loadState()
    const ver = state.questionnaire_versions.find((v) => v.id === versionId)
    if (!ver) throw new Error('Versi kuesioner tidak ditemukan.')
    ver.status = status
    if (status === 'published') ver.published_at = nowIso()

    addAudit(
      state,
      actorId,
      `SET_VERSION_${status.toUpperCase()}`,
      'questionnaire_versions',
      versionId,
      { title: ver.title }
    )
    saveState(state)
  },

  async adminSaveQuestion(
    actorId: string,
    input: {
      id?: string
      questionnaire_version_id: string
      dimension_id: string | null
      question_code: string
      prompt: string
      help_text: string | null
      reverse_scored: boolean
      is_required: boolean
      display_order: number
      is_active: boolean
    }
  ): Promise<Question> {
    if (isSupabaseConfigured && supabase) {
      if (input.id) {
        const { data, error } = await supabase
          .from('questions')
          .update({
            dimension_id: input.dimension_id,
            question_code: input.question_code,
            prompt: input.prompt,
            help_text: input.help_text,
            reverse_scored: input.reverse_scored,
            is_required: input.is_required,
            display_order: input.display_order,
            is_active: input.is_active,
          })
          .eq('id', input.id)
          .select('*')
          .single()
        if (error) throw new Error(error.message)
        return data as Question
      }
      const { data, error } = await supabase
        .from('questions')
        .insert({
          questionnaire_version_id: input.questionnaire_version_id,
          dimension_id: input.dimension_id,
          question_code: input.question_code,
          prompt: input.prompt,
          help_text: input.help_text,
          input_type: 'likert_5',
          reverse_scored: input.reverse_scored,
          is_required: input.is_required,
          display_order: input.display_order,
          is_active: input.is_active,
        })
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      return data as Question
    }

    const state = loadState()
    if (input.id) {
      const idx = state.questions.findIndex((q) => q.id === input.id)
      if (idx === -1) throw new Error('Pertanyaan tidak ditemukan.')
      state.questions[idx] = { ...state.questions[idx], ...input }
      addAudit(state, actorId, 'UPDATE_QUESTION', 'questions', input.id, {
        code: input.question_code,
      })
      saveState(state)
      return state.questions[idx]
    }

    const newId = generateId('q')
    const created: Question = {
      id: newId,
      questionnaire_version_id: input.questionnaire_version_id,
      dimension_id: input.dimension_id,
      question_code: input.question_code,
      prompt: input.prompt,
      help_text: input.help_text,
      input_type: 'likert_5',
      is_required: input.is_required,
      reverse_scored: input.reverse_scored,
      display_order: input.display_order,
      is_active: input.is_active,
      created_at: nowIso(),
    }
    state.questions.push(created)

    const defaultLabels = [
      'Sangat Tidak Sesuai',
      'Tidak Sesuai',
      'Netral / Kadang-kadang',
      'Sesuai',
      'Sangat Sesuai',
    ]
    defaultLabels.forEach((label, idx) => {
      state.question_options.push({
        id: generateId('opt'),
        question_id: newId,
        option_code: String(idx + 1),
        label,
        numeric_value: idx + 1,
        display_order: idx + 1,
      })
    })

    addAudit(state, actorId, 'CREATE_QUESTION', 'questions', newId, {
      code: input.question_code,
    })
    saveState(state)
    return created
  },

  async adminGetScoringThresholds(): Promise<ScoringThresholdRule[]> {
    const state = loadState()
    return state.scoring_thresholds
  },

  async adminSaveScoringThresholds(
    actorId: string,
    rules: ScoringThresholdRule[]
  ): Promise<void> {
    const state = loadState()
    state.scoring_thresholds = rules
    addAudit(state, actorId, 'UPDATE_SCORING_RULES', 'scoring_thresholds', null, {
      count: rules.length,
    })
    saveState(state)
  },

  async adminListRecommendations(): Promise<Recommendation[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('recommendations')
        .select('*')
        .order('display_order')
      return (data ?? []) as Recommendation[]
    }
    const state = loadState()
    return [...state.recommendations].sort(
      (a, b) => a.display_order - b.display_order
    )
  },

  async adminSaveRecommendation(
    actorId: string,
    input: Omit<Recommendation, 'id' | 'created_at'> & { id?: string }
  ): Promise<Recommendation> {
    if (isSupabaseConfigured && supabase) {
      if (input.id) {
        const { data, error } = await supabase
          .from('recommendations')
          .update(input)
          .eq('id', input.id)
          .select('*')
          .single()
        if (error) throw new Error(error.message)
        return data as Recommendation
      }
      const { data, error } = await supabase
        .from('recommendations')
        .insert(input)
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      return data as Recommendation
    }

    const state = loadState()
    if (input.id) {
      const idx = state.recommendations.findIndex((r) => r.id === input.id)
      if (idx === -1) throw new Error('Rekomendasi tidak ditemukan.')
      state.recommendations[idx] = { ...state.recommendations[idx], ...input }
      addAudit(
        state,
        actorId,
        'UPDATE_RECOMMENDATION',
        'recommendations',
        input.id,
        { code: input.code }
      )
      saveState(state)
      return state.recommendations[idx]
    }

    const created: Recommendation = {
      ...input,
      id: generateId('rec'),
      created_at: nowIso(),
    }
    state.recommendations.push(created)
    addAudit(
      state,
      actorId,
      'CREATE_RECOMMENDATION',
      'recommendations',
      created.id,
      { code: created.code }
    )
    saveState(state)
    return created
  },

  async adminListAllProducts(): Promise<Product[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false })
      return (data ?? []) as Product[]
    }
    const state = loadState()
    return state.products
  },

  async adminSaveProduct(
    actorId: string,
    input: {
      id?: string
      slug: string
      title: string
      short_description: string
      description: string
      product_type: ProductType
      price_amount: number
      age_min_years: number | null
      age_max_years: number | null
      tags: string[]
      is_published: boolean
      is_active: boolean
    }
  ): Promise<Product> {
    if (isSupabaseConfigured && supabase) {
      if (input.id) {
        const { data, error } = await supabase
          .from('products')
          .update(input)
          .eq('id', input.id)
          .select('*')
          .single()
        if (error) throw new Error(error.message)
        return data as Product
      }
      const { data, error } = await supabase
        .from('products')
        .insert({ ...input, currency: 'IDR' })
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      return data as Product
    }

    const state = loadState()
    if (input.id) {
      const idx = state.products.findIndex((p) => p.id === input.id)
      if (idx === -1) throw new Error('Produk tidak ditemukan.')
      state.products[idx] = {
        ...state.products[idx],
        ...input,
        updated_at: nowIso(),
      }
      addAudit(state, actorId, 'UPDATE_PRODUCT', 'products', input.id, {
        slug: input.slug,
        price_amount: input.price_amount,
      })
      saveState(state)
      return state.products[idx]
    }

    const created: Product = {
      id: generateId('prod'),
      ...input,
      currency: 'IDR',
      cover_image_path: null,
      content_path: `digital/${input.slug}`,
      created_at: nowIso(),
      updated_at: nowIso(),
    }
    state.products.unshift(created)
    addAudit(state, actorId, 'CREATE_PRODUCT', 'products', created.id, {
      slug: created.slug,
    })
    saveState(state)
    return created
  },

  async adminListAllOrders(): Promise<
    Array<{ order: Order; items: OrderItem[]; parentName: string }>
  > {
    if (isSupabaseConfigured && supabase) {
      const { data: orders } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })
      const orderIds = (orders ?? []).map((o) => o.id)
      const { data: items } = orderIds.length
        ? await supabase.from('order_items').select('*').in('order_id', orderIds)
        : { data: [] }
      return (orders ?? []).map((o) => ({
        order: o as Order,
        items: ((items ?? []) as OrderItem[]).filter((i) => i.order_id === o.id),
        parentName: o.parent_id,
      }))
    }

    const state = loadState()
    return state.orders.map((order) => {
      const parent = state.profiles.find((p) => p.id === order.parent_id)
      return {
        order,
        items: state.order_items.filter((i) => i.order_id === order.id),
        parentName: parent?.full_name ?? order.parent_id,
      }
    })
  },

  async adminApproveOrder(orderId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc('admin_approve_order_rpc', {
        _order_id: orderId,
      })
      if (error) throw new Error(error.message)
      return
    }
    await this.simulateVerifiedPaymentWebhook({
      orderId,
      provider: 'manual_admin',
    })
  },

  async adminListCmsContents(): Promise<CmsContent[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('cms_contents')
        .select('*')
        .order('display_order')
      return (data ?? []) as CmsContent[]
    }
    const state = loadState()
    return [...state.cms_contents].sort(
      (a, b) => a.display_order - b.display_order
    )
  },

  async adminSaveCmsContent(
    actorId: string,
    input: Omit<CmsContent, 'id' | 'updated_at'> & { id?: string }
  ): Promise<CmsContent> {
    if (isSupabaseConfigured && supabase) {
      if (input.id) {
        const { data, error } = await supabase
          .from('cms_contents')
          .update({ ...input, updated_by: actorId })
          .eq('id', input.id)
          .select('*')
          .single()
        if (error) throw new Error(error.message)
        return data as CmsContent
      }
      const { data, error } = await supabase
        .from('cms_contents')
        .insert({ ...input, updated_by: actorId })
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      return data as CmsContent
    }

    const state = loadState()
    if (input.id) {
      const idx = state.cms_contents.findIndex((c) => c.id === input.id)
      if (idx === -1) throw new Error('Konten tidak ditemukan.')
      state.cms_contents[idx] = {
        ...state.cms_contents[idx],
        ...input,
        updated_at: nowIso(),
      }
      addAudit(state, actorId, 'UPDATE_CMS_CONTENT', 'cms_contents', input.id, {
        slug: input.slug,
      })
      saveState(state)
      return state.cms_contents[idx]
    }
    const created: CmsContent = {
      ...input,
      id: generateId('cms'),
      updated_at: nowIso(),
    }
    state.cms_contents.push(created)
    addAudit(state, actorId, 'CREATE_CMS_CONTENT', 'cms_contents', created.id, {
      slug: created.slug,
    })
    saveState(state)
    return created
  },

  async adminListUsers(): Promise<Profile[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
      return (data ?? []) as Profile[]
    }
    const state = loadState()
    return state.profiles
  },

  async superAdminChangeUserRole(
    actorId: string,
    targetUserId: string,
    newRole: AppRole
  ): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('profiles')
        .update({ role: newRole })
        .eq('id', targetUserId)
      if (error) throw new Error(error.message)
      return
    }

    const state = loadState()
    const actor = state.profiles.find((p) => p.id === actorId)
    if (!actor || actor.role !== 'super_admin') {
      throw new Error('Hanya Super Admin yang berhak mengubah role pengguna.')
    }
    const target = state.profiles.find((p) => p.id === targetUserId)
    if (!target) throw new Error('Pengguna tidak ditemukan.')
    const oldRole = target.role
    target.role = newRole
    target.updated_at = nowIso()
    addAudit(state, actorId, 'CHANGE_USER_ROLE', 'profiles', targetUserId, {
      from: oldRole,
      to: newRole,
    })
    saveState(state)
  },

  async adminListAuditLogs(): Promise<AuditLog[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100)
      return (data ?? []) as AuditLog[]
    }
    const state = loadState()
    return state.audit_logs
  },
}
