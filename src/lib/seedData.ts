import type {
  AssessmentAnswer,
  AssessmentAttempt,
  AssessmentDimension,
  AssessmentResult,
  AuditLog,
  Child,
  CmsContent,
  Consent,
  Entitlement,
  Order,
  OrderItem,
  Payment,
  Product,
  ProductRecommendation,
  Profile,
  Question,
  QuestionOption,
  QuestionnaireTemplate,
  QuestionnaireVersion,
  Recommendation,
  ResultDimension,
  ResultRecommendation,
  ScoringThresholdRule,
} from '../types/database'
import {
  MODEL_A_VERSION_ID,
  MODEL_B_VERSION_ID,
  UPGRADED_DIMENSIONS,
  UPGRADED_QUESTION_OPTIONS,
  UPGRADED_QUESTIONS,
} from './questionBank'
import { DEFAULT_SCORING_THRESHOLDS } from './utils/scoring'

export interface LocalDbState {
  currentUserId: string | null
  profiles: Profile[]
  passwords: Record<string, string> // demo-only email -> password
  consents: Consent[]
  children: Child[]
  questionnaire_templates: QuestionnaireTemplate[]
  questionnaire_versions: QuestionnaireVersion[]
  assessment_dimensions: AssessmentDimension[]
  questions: Question[]
  question_options: QuestionOption[]
  assessment_attempts: AssessmentAttempt[]
  assessment_answers: AssessmentAnswer[]
  assessment_results: AssessmentResult[]
  result_dimensions: ResultDimension[]
  recommendations: Recommendation[]
  result_recommendations: ResultRecommendation[]
  products: Product[]
  product_recommendations: ProductRecommendation[]
  orders: Order[]
  order_items: OrderItem[]
  payments: Payment[]
  entitlements: Entitlement[]
  audit_logs: AuditLog[]
  cms_contents: CmsContent[]
  scoring_thresholds: ScoringThresholdRule[]
}

const NOW = '2026-12-01T08:00:00.000Z'

const LIKERT_5_LABELS = [
  { code: '1', label: 'Sangat Tidak Sesuai', value: 1 },
  { code: '2', label: 'Tidak Sesuai', value: 2 },
  { code: '3', label: 'Netral / Kadang-kadang', value: 3 },
  { code: '4', label: 'Sesuai', value: 4 },
  { code: '5', label: 'Sangat Sesuai', value: 5 },
]

function buildOptions(questionId: string): QuestionOption[] {
  return LIKERT_5_LABELS.map((item, idx) => ({
    id: `opt-${questionId}-${item.code}`,
    question_id: questionId,
    option_code: item.code,
    label: item.label,
    numeric_value: item.value,
    display_order: idx + 1,
  }))
}

export function createInitialSeedState(): LocalDbState {
  const parentId = 'user-parent-demo'
  const adminId = 'user-admin-demo'
  const superAdminId = 'user-superadmin-demo'

  const tplAId = 'tpl-model-a'
  const tplBId = 'tpl-model-b'
  const verAId = MODEL_A_VERSION_ID
  const verBId = MODEL_B_VERSION_ID

  const dimensions: AssessmentDimension[] = UPGRADED_DIMENSIONS
  const questions: Question[] = UPGRADED_QUESTIONS
  const question_options: QuestionOption[] = UPGRADED_QUESTION_OPTIONS

  const recommendations: Recommendation[] = [
    {
      id: 'rec-1',
      code: 'REC_SLEEP_ROUTINE',
      title: 'Bangun Rutinitas Pengantar Tidur 3 Langkah',
      description:
        'Terapkan urutan konsisten sebelum tidur: redupkan lampu, baca 1 buku pendek, dan peluk tenang. Urutan yang sama setiap malam membantu anak merasa aman.',
      recommendation_type: 'routine',
      age_min_years: 1,
      age_max_years: 5,
      dimension_code: 'SLEEP_EAT',
      result_condition: {},
      is_premium: false,
      is_active: true,
      display_order: 1,
      created_at: NOW,
    },
    {
      id: 'rec-2',
      code: 'REC_SENSORY_PLAY',
      title: 'Sesi Bermain Sensorik 15 Menit di Rumah',
      description:
        'Gunakan bahan rumah tangga aman seperti air hangat, beras warna, atau plastisin buatan rumah untuk melatih eksplorasi dan koordinasi tangan.',
      recommendation_type: 'activity',
      age_min_years: 1,
      age_max_years: 5,
      dimension_code: 'PLAY_EXPLORE',
      result_condition: {},
      is_premium: false,
      is_active: true,
      display_order: 2,
      created_at: NOW,
    },
    {
      id: 'rec-3',
      code: 'REC_PRELIT_STORY',
      title: 'Membaca Interaktif dengan Pertanyaan Terbuka',
      description:
        'Saat membacakan cerita, ajak anak menunjuk warna, menebak emosi tokoh, dan menirukan suara hewan untuk memperkaya pra-literasi.',
      recommendation_type: 'learning_strategy',
      age_min_years: 1,
      age_max_years: 5,
      dimension_code: 'PRE_LITERACY',
      result_condition: {},
      is_premium: true,
      is_active: true,
      display_order: 3,
      created_at: NOW,
    },
    {
      id: 'rec-4',
      code: 'REC_VARK_MULTIMODAL',
      title: 'Kombinasikan Visual & Praktik Saat Belajar',
      description:
        'Gunakan peta pikiran berwarna, kartu ringkasan, dan contoh benda nyata saat menemani anak mempelajari topik baru di sekolah.',
      recommendation_type: 'learning_strategy',
      age_min_years: 6,
      age_max_years: 12,
      dimension_code: 'VARK_LEARN',
      result_condition: {},
      is_premium: false,
      is_active: true,
      display_order: 4,
      created_at: NOW,
    },
    {
      id: 'rec-5',
      code: 'REC_POMODORO_KIDS',
      title: 'Pecah PR Menjadi Blok 15 Menit + Jeda Gerak',
      description:
        'Gunakan timer visual 15 menit fokus lalu 5 menit peregangan atau minum air. Cara ini menjaga energi fokus anak tanpa menimbulkan kejenuhan.',
      recommendation_type: 'routine',
      age_min_years: 6,
      age_max_years: 12,
      dimension_code: 'TASK_FOCUS',
      result_condition: {},
      is_premium: true,
      is_active: true,
      display_order: 5,
      created_at: NOW,
    },
    {
      id: 'rec-6',
      code: 'REC_SOCIAL_ROLEPLAY',
      title: 'Latihan Bermain Peran Situasi Pertemanan',
      description:
        'Sesekali diskusikan skenario ringan seperti cara mengajak teman bermain atau menyampaikan ketidaksetujuan dengan sopan.',
      recommendation_type: 'parenting_tip',
      age_min_years: 6,
      age_max_years: 12,
      dimension_code: 'SOCIAL_PEER',
      result_condition: {},
      is_premium: true,
      is_active: true,
      display_order: 6,
      created_at: NOW,
    },
    {
      id: 'rec-7',
      code: 'REC_PRO_CONSULT',
      title: 'Pertimbangkan Diskusi dengan Tenaga Profesional',
      description:
        'Bila orang tua merasakan tantangan yang menetap di rumah maupun sekolah, berdiskusi dengan psikolog anak atau ahli tumbuh kembang dapat memberi panduan yang lebih personal.',
      recommendation_type: 'professional_support',
      age_min_years: 1,
      age_max_years: 12,
      dimension_code: null,
      result_condition: { interpretation_code: 'needs_support' },
      is_premium: true,
      is_active: true,
      display_order: 7,
      created_at: NOW,
    },
  ]

  const products: Product[] = [
    {
      id: 'prod-premium-report',
      slug: 'laporan-lengkap-profil-belajar',
      title: 'Laporan Lengkap Profil Observasi & Strategi Belajar',
      short_description:
        'Rincian skor per dimensi, grafik profil, strategi belajar personal, dan ide rutinitas rumah.',
      description:
        'Buka laporan lengkap hasil observasi anak Anda yang mencakup rincian setiap dimensi, interpretasi ramah non-diagnostik, strategi belajar praktis, rekomendasi aktivitas sesuai usia, dan ide rutinitas harian yang aman.',
      product_type: 'report',
      price_amount: 49000,
      currency: 'IDR',
      cover_image_path: null,
      content_path: 'reports/premium-report-access',
      age_min_years: 1,
      age_max_years: 12,
      tags: ['laporan', 'premium', 'profil-belajar'],
      is_published: true,
      is_active: true,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: 'prod-paket-lengkap',
      slug: 'paket-lengkap-laporan-edukasi',
      title: 'Paket Lengkap: Laporan Premium + Modul Edukasi Digital',
      short_description:
        'Hemat! Dapatkan Laporan Lengkap Profil Observasi sekaligus paket E-Book & Worksheet sesuai usia anak.',
      description:
        'Paket bundling paling lengkap untuk orang tua: membuka Laporan Lengkap hasil observasi anak beserta koleksi E-Book rutinitas & Worksheet latihan fokus belajar di rumah.',
      product_type: 'digital_bundle',
      price_amount: 99000,
      currency: 'IDR',
      cover_image_path: null,
      content_path: 'digital/paket-lengkap-bundle',
      age_min_years: 1,
      age_max_years: 12,
      tags: ['paket-lengkap', 'bundle', 'laporan', 'ebook', 'worksheet'],
      is_published: true,
      is_active: true,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: 'prod-ebook-balita',
      slug: 'ebook-rutinitas-tenang-balita',
      title: 'E-Book: Panduan Rutinitas Tenang & Bermain Sensorik (1–5 Tahun)',
      short_description:
        '40+ ide permainan sensorik di rumah dan panduan rutinitas tidur & makan yang ramah anak.',
      description:
        'Disusun untuk membantu orang tua anak usia 1–5 tahun membangun rutinitas harian yang terprediksi, menstimulasi pra-literasi, dan mendukung eksplorasi bermain dengan bahan sederhana di rumah.',
      product_type: 'ebook',
      price_amount: 79000,
      currency: 'IDR',
      cover_image_path: null,
      content_path: 'digital/ebook-rutinitas-balita.pdf',
      age_min_years: 1,
      age_max_years: 5,
      tags: ['balita', 'rutinitas', 'sensorik', 'pra-literasi'],
      is_published: true,
      is_active: true,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: 'prod-worksheet-sd',
      slug: 'worksheet-fokus-belajar-mandiri',
      title: 'Paket Worksheet: Latihan Fokus & Strategi Belajar Mandiri (6–12 Tahun)',
      short_description:
        '60 lembar aktivitas cetak untuk melatih fokus mengerjakan tugas, manajemen waktu, dan gaya belajar VARK.',
      description:
        'Modul cetak interaktif bagi anak usia sekolah dasar untuk mengenali cara belajar favorit mereka (Visual, Auditori, Baca-Tulis, Kinestetik) serta membangun kebiasaan belajar tanpa drama.',
      product_type: 'worksheet',
      price_amount: 79000,
      currency: 'IDR',
      cover_image_path: null,
      content_path: 'digital/worksheet-fokus-sd.pdf',
      age_min_years: 6,
      age_max_years: 12,
      tags: ['sekolah-dasar', 'fokus', 'vark', 'worksheet'],
      is_published: true,
      is_active: true,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: 'prod-video-komunikasi',
      slug: 'kelas-video-komunikasi-positif',
      title: 'Kelas Video: Komunikasi Positif & Regulasi Emosi Anak',
      short_description:
        '8 sesi video singkat praktis untuk orang tua memahami temperamen anak dan merespons dengan tenang.',
      description:
        'Pelajari pendekatan komunikasi yang tidak menghakimi, cara mendampingi anak saat transisi aktivitas, dan membangun kerja sama di rumah melalui contoh percakapan nyata.',
      product_type: 'video',
      price_amount: 149000,
      currency: 'IDR',
      cover_image_path: null,
      content_path: 'digital/kelas-video-komunikasi',
      age_min_years: 1,
      age_max_years: 12,
      tags: ['temperamen', 'komunikasi', 'parenting', 'regulasi-emosi'],
      is_published: true,
      is_active: true,
      created_at: NOW,
      updated_at: NOW,
    },
  ]

  const cms_contents: CmsContent[] = [
    {
      id: 'faq-1',
      slug: 'apakah-ini-diagnosis-medis',
      content_type: 'faq',
      title: 'Apakah hasil asesmen ini merupakan diagnosis medis atau psikologis?',
      body: 'Tidak. Seluruh hasil pada platform ini bersifat edukatif berdasarkan observasi orang tua, bukan diagnosis medis, psikologis, ADHD, autisme, atau penilaian klinis. Bila Anda membutuhkan evaluasi klinis, silakan berkonsultasi langsung dengan dokter anak atau psikolog profesional.',
      category: 'Umum',
      display_order: 1,
      is_published: true,
      updated_at: NOW,
    },
    {
      id: 'faq-2',
      slug: 'bagaimana-pemilihan-model-kuesioner',
      content_type: 'faq',
      title: 'Bagaimana sistem memilih Model A atau Model B untuk anak saya?',
      body: 'Sistem menghitung umur anak secara otomatis dari tanggal lahir yang Anda masukkan. Anak usia 1 tahun hingga sebelum 6 tahun akan diarahkan ke Model A (1–5 tahun), sedangkan anak usia 6 tahun hingga sebelum 13 tahun diarahkan ke Model B (6–12 tahun).',
      category: 'Asesmen',
      display_order: 2,
      is_published: true,
      updated_at: NOW,
    },
    {
      id: 'faq-3',
      slug: 'apakah-jawaban-tersimpan-otomatis',
      content_type: 'faq',
      title: 'Apakah saya harus menyelesaikan kuesioner sekaligus?',
      body: 'Tidak harus. Setiap jawaban tersimpan otomatis sebagai draft, sehingga Anda dapat berhenti sejenak dan melanjutkannya kapan saja dari dashboard orang tua.',
      category: 'Asesmen',
      display_order: 3,
      is_published: true,
      updated_at: NOW,
    },
    {
      id: 'faq-4',
      slug: 'keamanan-data-anak',
      content_type: 'faq',
      title: 'Bagaimana privasi dan keamanan data anak saya dijaga?',
      body: 'Kami hanya meminta data seminimal mungkin (nama panggilan dan tanggal lahir). Data anak dilindungi Row Level Security (RLS) sehingga hanya akun orang tua pemiliknya yang dapat mengakses. Kami tidak pernah menggunakan jawaban anak untuk iklan.',
      category: 'Privasi',
      display_order: 4,
      is_published: true,
      updated_at: NOW,
    },
    {
      id: 'faq-5',
      slug: 'perbedaan-laporan-gratis-dan-premium',
      content_type: 'faq',
      title: 'Apa perbedaan Laporan Gratis dan Laporan Lengkap (Premium)?',
      body: 'Laporan gratis memberikan ringkasan umum observasi dan saran awal yang dapat langsung dicoba di rumah. Laporan lengkap menyajikan rincian skor per dimensi, grafik profil, strategi belajar personal, ide rutinitas, serta rekomendasi produk edukasi yang relevan.',
      category: 'Pembayaran',
      display_order: 5,
      is_published: true,
      updated_at: NOW,
    },
  ]

  return {
    currentUserId: null,
    profiles: [
      {
        id: parentId,
        email: 'bunda@demo.id',
        full_name: 'Rina Kusuma (Orang Tua Demo)',
        phone: '081234567890',
        role: 'parent',
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: adminId,
        email: 'admin@demo.id',
        full_name: 'Admin Kurikulum',
        phone: null,
        role: 'admin',
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: superAdminId,
        email: 'superadmin@demo.id',
        full_name: 'Super Admin Sistem',
        phone: null,
        role: 'super_admin',
        created_at: NOW,
        updated_at: NOW,
      },
    ],
    passwords: {
      'bunda@demo.id': 'demo1234',
      'admin@demo.id': 'admin1234',
      'superadmin@demo.id': 'super1234',
    },
    consents: [
      {
        id: 'consent-demo-1',
        user_id: parentId,
        consent_type: 'child_data_processing',
        policy_version: 'v1.0',
        accepted: true,
        accepted_at: NOW,
        withdrawn_at: null,
        created_at: NOW,
      },
    ],
    children: [
      {
        id: 'child-demo-1',
        parent_id: parentId,
        display_name: 'Arka',
        date_of_birth: '2022-05-14', // ~4 tahun (Model A)
        sex: 'male',
        notes: 'Suka bermain balok dan buku bergambar dinosaurus.',
        is_active: true,
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: 'child-demo-2',
        parent_id: parentId,
        display_name: 'Nadia',
        date_of_birth: '2018-09-20', // ~8 tahun (Model B)
        sex: 'female',
        notes: 'Kelas 2 SD, senang menggambar dan bercerita.',
        is_active: true,
        created_at: NOW,
        updated_at: NOW,
      },
    ],
    questionnaire_templates: [
      {
        id: tplAId,
        code: 'MODEL_A_1_5',
        name: 'Kuesioner Anak Usia 1–5 Tahun',
        age_min_years: 1,
        age_max_years: 5,
        description:
          'Fokus observasi pola tidur/makan, bermain, pra-literasi, sensorik, dan komunikasi dini.',
        is_active: true,
        created_at: NOW,
      },
      {
        id: tplBId,
        code: 'MODEL_B_6_12',
        name: 'Kuesioner Anak Usia 6–12 Tahun',
        age_min_years: 6,
        age_max_years: 12,
        description:
          'Fokus observasi adaptasi sekolah, preferensi belajar (VARK), fokus tugas, dan dinamika sosial.',
        is_active: true,
        created_at: NOW,
      },
    ],
    questionnaire_versions: [
      {
        id: verAId,
        template_id: tplAId,
        version_number: 1,
        status: 'published',
        title: 'Model A v1 — Observasi Usia 1–5 Tahun (Draft Uji MVP)',
        intro_text:
          'Jawablah berdasarkan pengamatan keseharian anak dalam 2–4 minggu terakhir. Tidak ada jawaban benar atau salah. Hasil bersifat edukatif dan bukan diagnosis.',
        estimated_minutes: 8,
        published_at: NOW,
        created_by: adminId,
        created_at: NOW,
      },
      {
        id: verBId,
        template_id: tplBId,
        version_number: 1,
        status: 'published',
        title: 'Model B v1 — Observasi Usia 6–12 Tahun (Draft Uji MVP)',
        intro_text:
          'Jawablah berdasarkan pengamatan kebiasaan belajar, bermain, dan interaksi anak sehari-hari. Hasil bersifat edukatif dan bukan diagnosis.',
        estimated_minutes: 10,
        published_at: NOW,
        created_by: adminId,
        created_at: NOW,
      },
    ],
    assessment_dimensions: dimensions,
    questions,
    question_options,
    assessment_attempts: [],
    assessment_answers: [],
    assessment_results: [],
    result_dimensions: [],
    recommendations,
    result_recommendations: [],
    products,
    product_recommendations: [
      {
        id: 'pr-1',
        product_id: 'prod-ebook-balita',
        dimension_code: 'SLEEP_EAT',
        age_min_years: 1,
        age_max_years: 5,
        matching_rules: {},
        priority: 1,
      },
      {
        id: 'pr-2',
        product_id: 'prod-worksheet-sd',
        dimension_code: 'TASK_FOCUS',
        age_min_years: 6,
        age_max_years: 12,
        matching_rules: {},
        priority: 1,
      },
      {
        id: 'pr-3',
        product_id: 'prod-video-komunikasi',
        dimension_code: null,
        age_min_years: 1,
        age_max_years: 12,
        matching_rules: {},
        priority: 2,
      },
    ],
    orders: [],
    order_items: [],
    payments: [],
    entitlements: [],
    audit_logs: [
      {
        id: 'audit-init-1',
        actor_id: superAdminId,
        actor_name: 'Super Admin Sistem',
        action: 'PUBLISH_QUESTIONNAIRE_VERSION',
        entity_table: 'questionnaire_versions',
        entity_id: verAId,
        metadata: { note: 'Inisialisasi versi uji coba MVP Model A & B' },
        created_at: NOW,
      },
    ],
    cms_contents,
    scoring_thresholds: DEFAULT_SCORING_THRESHOLDS,
  }
}
