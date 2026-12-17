export type AppRole = 'parent' | 'admin' | 'super_admin'
export type QuestionnaireStatus = 'draft' | 'published' | 'archived'
export type AttemptStatus = 'in_progress' | 'submitted' | 'scored' | 'cancelled'
export type OrderStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded'
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'expired' | 'refunded'
export type ProductType =
  | 'report'
  | 'ebook'
  | 'video'
  | 'course'
  | 'worksheet'
  | 'digital_bundle'
  | 'physical'
export type EntitlementType = 'premium_report' | 'digital_product' | 'course_access'
export type ConsentType = 'child_data_processing' | 'privacy_policy' | 'terms'
export type ChildSex = 'male' | 'female' | 'prefer_not_to_say'
export type QuestionInputType =
  | 'likert_5'
  | 'single_choice'
  | 'multiple_choice'
  | 'boolean'
  | 'text'
export type RecommendationType =
  | 'learning_strategy'
  | 'activity'
  | 'routine'
  | 'parenting_tip'
  | 'professional_support'
  | 'learning_material'

export interface Profile {
  id: string
  email: string
  full_name: string
  phone: string | null
  role: AppRole
  created_at: string
  updated_at: string
}

export interface Consent {
  id: string
  user_id: string
  consent_type: ConsentType
  policy_version: string
  accepted: boolean
  accepted_at: string | null
  withdrawn_at: string | null
  created_at: string
}

export interface Child {
  id: string
  parent_id: string
  display_name: string
  date_of_birth: string // YYYY-MM-DD
  sex: ChildSex | null
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface QuestionnaireTemplate {
  id: string
  code: 'MODEL_A_1_5' | 'MODEL_B_6_12' | string
  name: string
  age_min_years: number
  age_max_years: number
  description: string | null
  is_active: boolean
  created_at: string
}

export interface QuestionnaireVersion {
  id: string
  template_id: string
  version_number: number
  status: QuestionnaireStatus
  title: string
  intro_text: string | null
  estimated_minutes: number | null
  published_at: string | null
  created_by: string | null
  created_at: string
}

export interface AssessmentDimension {
  id: string
  questionnaire_version_id: string
  code: string
  name: string
  description: string | null
  display_order: number
  created_at: string
}

export interface QuestionOption {
  id: string
  question_id: string
  option_code: string
  label: string
  numeric_value: number | null
  display_order: number
}

export interface Question {
  id: string
  questionnaire_version_id: string
  dimension_id: string | null
  question_code: string
  prompt: string
  help_text: string | null
  input_type: QuestionInputType
  is_required: boolean
  reverse_scored: boolean
  display_order: number
  is_active: boolean
  created_at: string
  options?: QuestionOption[]
}

export interface AssessmentAttempt {
  id: string
  parent_id: string
  child_id: string
  questionnaire_version_id: string
  status: AttemptStatus
  started_at: string
  submitted_at: string | null
  scored_at: string | null
  age_years_snapshot: number
  age_months_snapshot: number
  child_name_snapshot: string
  questionnaire_code_snapshot: string
  created_at: string
  updated_at: string
}

export interface AssessmentAnswer {
  id: string
  attempt_id: string
  question_id: string
  selected_option_id: string | null
  answer_value: unknown
  numeric_value: number | null
  answered_at: string
}

export interface FreeSummaryPayload {
  headline: string
  overview: string
  age_label: string
  questionnaire_label: string
  highlights: Array<{
    dimension_code: string
    dimension_name: string
    summary: string
  }>
  starter_tips: string[]
}

export interface PremiumReportPayload {
  questionnaire_version_id: string
  questionnaire_title: string
  learning_strategies: string[]
  daily_routines: string[]
  home_activities: string[]
  professional_note: string | null
}

export interface AssessmentResult {
  id: string
  attempt_id: string
  parent_id: string
  child_id: string
  summary_title: string | null
  free_summary: FreeSummaryPayload
  premium_report: PremiumReportPayload | null
  is_premium_unlocked: boolean
  disclaimer: string
  scoring_version: string | null
  generated_at: string
  created_at: string
}

export interface ResultDimension {
  id: string
  result_id: string
  dimension_code: string
  dimension_name: string
  raw_score: number | null
  normalized_score: number | null
  interpretation_code: string | null
  interpretation_text: string | null
  is_visible_in_free_report: boolean
  created_at: string
}

export interface Recommendation {
  id: string
  code: string
  title: string
  description: string
  recommendation_type: RecommendationType
  age_min_years: number | null
  age_max_years: number | null
  dimension_code: string | null
  result_condition: Record<string, unknown>
  is_premium: boolean
  is_active: boolean
  display_order: number
  created_at: string
}

export interface ResultRecommendation {
  id: string
  result_id: string
  recommendation_id: string
  rationale: string | null
  display_order: number
}

export interface Product {
  id: string
  slug: string
  title: string
  short_description: string | null
  description: string | null
  product_type: ProductType
  price_amount: number
  currency: string
  cover_image_path: string | null
  content_path: string | null
  age_min_years: number | null
  age_max_years: number | null
  tags: string[]
  is_published: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ProductRecommendation {
  id: string
  product_id: string
  dimension_code: string | null
  age_min_years: number | null
  age_max_years: number | null
  matching_rules: Record<string, unknown>
  priority: number
}

export interface Order {
  id: string
  parent_id: string
  child_id: string | null
  order_number: string
  status: OrderStatus
  subtotal_amount: number
  discount_amount: number
  total_amount: number
  currency: string
  notes: string | null
  paid_at: string | null
  created_at: string
  updated_at: string
}

export interface OrderItem {
  id: string
  order_id: string
  product_id: string | null
  item_name_snapshot: string
  product_type_snapshot: ProductType
  quantity: number
  unit_price_amount: number
  total_price_amount: number
  related_result_id: string | null
  created_at: string
}

export interface Payment {
  id: string
  order_id: string
  provider: string
  provider_reference: string | null
  provider_event_id: string | null
  status: PaymentStatus
  amount: number
  currency: string
  payment_url: string | null
  paid_at: string | null
  verified_at: string | null
  provider_payload: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

export interface Entitlement {
  id: string
  parent_id: string
  child_id: string | null
  result_id: string | null
  product_id: string | null
  order_item_id: string | null
  entitlement_type: EntitlementType
  starts_at: string
  expires_at: string | null
  revoked_at: string | null
  created_at: string
}

export interface AuditLog {
  id: string
  actor_id: string | null
  actor_name?: string
  action: string
  entity_table: string
  entity_id: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export interface CmsContent {
  id: string
  slug: string
  content_type: 'faq' | 'article' | 'page'
  title: string
  body: string
  category: string | null
  display_order: number
  is_published: boolean
  updated_at: string
}

export interface ScoringThresholdRule {
  id: string
  code: 'strong' | 'balanced' | 'needs_support'
  label: string
  min_score: number
  max_score: number
  template_text: string
}
