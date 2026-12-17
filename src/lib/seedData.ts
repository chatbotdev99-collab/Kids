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
  const verAId = 'ver-model-a-v1'
  const verBId = 'ver-model-b-v1'

  const dimensions: AssessmentDimension[] = [
    // Model A (1-5 tahun)
    {
      id: 'dim-a-1',
      questionnaire_version_id: verAId,
      code: 'SLEEP_EAT',
      name: 'Pola Tidur & Makan',
      description: 'Keteraturan jadwal istirahat, transisi tidur, dan kenyamanan saat waktu makan.',
      display_order: 1,
      created_at: NOW,
    },
    {
      id: 'dim-a-2',
      questionnaire_version_id: verAId,
      code: 'PLAY_EXPLORE',
      name: 'Eksplorasi & Bermain',
      description: 'Rasa ingin tahu, kreativitas bermain, dan keterlibatan dalam aktivitas fisik/imajinatif.',
      display_order: 2,
      created_at: NOW,
    },
    {
      id: 'dim-a-3',
      questionnaire_version_id: verAId,
      code: 'PRE_LITERACY',
      name: 'Pra-Literasi & Bahasa',
      description: 'Ketertarikan pada buku bergambar, cerita, lagu, dan pengenalan kosakata sehari-hari.',
      display_order: 3,
      created_at: NOW,
    },
    {
      id: 'dim-a-4',
      questionnaire_version_id: verAId,
      code: 'SENSORY_COMM',
      name: 'Sensorik & Komunikasi Dini',
      description: 'Respons terhadap rangsangan suara/tekstur dan cara anak menyampaikan kebutuhannya.',
      display_order: 4,
      created_at: NOW,
    },
    {
      id: 'dim-a-5',
      questionnaire_version_id: verAId,
      code: 'BEHAVIOR_STAGE',
      name: 'Regulasi & Transisi Harian',
      description: 'Cara anak merespons perubahan aktivitas dan rutinitas bersama orang tua.',
      display_order: 5,
      created_at: NOW,
    },
    // Model B (6-12 tahun)
    {
      id: 'dim-b-1',
      questionnaire_version_id: verBId,
      code: 'SCHOOL_ADAPT',
      name: 'Adaptasi Sekolah',
      description: 'Kenyamanan mengikuti aturan kelas, rutinitas pagi, dan kemandirian perlengkapan sekolah.',
      display_order: 1,
      created_at: NOW,
    },
    {
      id: 'dim-b-2',
      questionnaire_version_id: verBId,
      code: 'VARK_LEARN',
      name: 'Preferensi Belajar (VARK)',
      description: 'Kecenderungan belajar melalui visual, diskusi lisan, membaca/menulis, atau praktik langsung.',
      display_order: 2,
      created_at: NOW,
    },
    {
      id: 'dim-b-3',
      questionnaire_version_id: verBId,
      code: 'TASK_FOCUS',
      name: 'Fokus Tugas & PR',
      description: 'Kemampuan memulai, menjaga konsentrasi, dan menyelesaikan pekerjaan rumah secara bertahap.',
      display_order: 3,
      created_at: NOW,
    },
    {
      id: 'dim-b-4',
      questionnaire_version_id: verBId,
      code: 'SOCIAL_PEER',
      name: 'Dinamika Sosial Sebaya',
      description: 'Interaksi dengan teman sebaya, berbagi peran, dan menyelesaikan perbedaan pendapat.',
      display_order: 4,
      created_at: NOW,
    },
    {
      id: 'dim-b-5',
      questionnaire_version_id: verBId,
      code: 'TEMPERAMENT_SENSORY',
      name: 'Temperamen & Pemrosesan Sensorik',
      description: 'Ketenangan menghadapi lingkungan ramai, perubahan jadwal mendadak, dan regulasi emosi.',
      display_order: 5,
      created_at: NOW,
    },
  ]

  const rawQuestions: Array<{
    id: string
    versionId: string
    dimId: string
    code: string
    prompt: string
    help: string
    reverse?: boolean
    order: number
  }> = [
    // Model A (10 draft questions, expandable by Admin to 28)
    {
      id: 'q-a-1',
      versionId: verAId,
      dimId: 'dim-a-1',
      code: 'A01',
      prompt: 'Anak memiliki jam tidur malam yang relatif teratur setiap hari.',
      help: 'Amati kebiasaan dalam 2–4 minggu terakhir.',
      order: 1,
    },
    {
      id: 'q-a-2',
      versionId: verAId,
      dimId: 'dim-a-1',
      code: 'A02',
      prompt: 'Waktu makan terasa cukup tenang dan anak mau mencoba variasi tekstur makanan secara bertahap.',
      help: 'Tidak harus langsung menyukai semua makanan baru.',
      order: 2,
    },
    {
      id: 'q-a-3',
      versionId: verAId,
      dimId: 'dim-a-2',
      code: 'A03',
      prompt: 'Anak senang mengeksplorasi mainan atau benda sehari-hari dengan cara yang beragam.',
      help: 'Contoh: menumpuk balok, bermain peran, atau mencocokkan bentuk.',
      order: 3,
    },
    {
      id: 'q-a-4',
      versionId: verAId,
      dimId: 'dim-a-2',
      code: 'A04',
      prompt: 'Anak menikmati aktivitas bergerak aktif seperti berjalan, memanjat aman, atau menari.',
      help: 'Sesuaikan dengan tahap usia anak saat ini.',
      order: 4,
    },
    {
      id: 'q-a-5',
      versionId: verAId,
      dimId: 'dim-a-3',
      code: 'A05',
      prompt: 'Anak menunjukkan minat saat dibacakan buku bergambar atau diajak menyanyi bersama.',
      help: 'Termasuk menunjuk gambar atau menirukan bunyi.',
      order: 5,
    },
    {
      id: 'q-a-6',
      versionId: verAId,
      dimId: 'dim-a-3',
      code: 'A06',
      prompt: 'Anak antusias menirukan kata baru, bunyi, atau coretan sederhana dengan krayon.',
      help: 'Amati respons alami saat bermain bersama.',
      order: 6,
    },
    {
      id: 'q-a-7',
      versionId: verAId,
      dimId: 'dim-a-4',
      code: 'A07',
      prompt: 'Anak dapat menyampaikan keinginannya melalui gestur, ekspresi, atau kata-kata yang dipahami keluarga.',
      help: 'Misalnya menunjuk, menarik tangan, atau mengucapkan kata sederhana.',
      order: 7,
    },
    {
      id: 'q-a-8',
      versionId: verAId,
      dimId: 'dim-a-4',
      code: 'A08',
      prompt: 'Anak sering tampak sangat tidak nyaman terhadap suara sehari-hari atau tekstur pakaian tertentu.',
      help: 'Pertanyaan ini menggunakan skor terbalik (reverse scored) untuk melihat kenyamanan sensorik.',
      reverse: true,
      order: 8,
    },
    {
      id: 'q-a-9',
      versionId: verAId,
      dimId: 'dim-a-5',
      code: 'A09',
      prompt: 'Dengan pengingat lembut, anak dapat berpindah dari waktu bermain ke rutinitas berikutnya.',
      help: 'Misalnya saat diminta mandi, makan, atau merapikan mainan.',
      order: 9,
    },
    {
      id: 'q-a-10',
      versionId: verAId,
      dimId: 'dim-a-5',
      code: 'A10',
      prompt: 'Anak mudah merasa tenang kembali ketika didampingi orang tua saat sedang kesal.',
      help: 'Amati apakah pelukan atau suara tenang membantu anak pulih.',
      order: 10,
    },
    // Model B (10 draft questions, expandable by Admin to 32)
    {
      id: 'q-b-1',
      versionId: verBId,
      dimId: 'dim-b-1',
      code: 'B01',
      prompt: 'Anak dapat mengikuti rutinitas persiapan sekolah dengan bantuan pengingat ringan.',
      help: 'Termasuk bangun pagi, sarapan, dan menyiapkan tas sekolah.',
      order: 1,
    },
    {
      id: 'q-b-2',
      versionId: verBId,
      dimId: 'dim-b-1',
      code: 'B02',
      prompt: 'Anak menceritakan pengalaman di sekolah dengan perasaan yang relatif nyaman.',
      help: 'Tidak harus panjang lebar, cukup menunjukkan keterbukaan.',
      order: 2,
    },
    {
      id: 'q-b-3',
      versionId: verBId,
      dimId: 'dim-b-2',
      code: 'B03',
      prompt: 'Anak lebih cepat memahami materi baru bila disertai gambar, diagram, atau contoh nyata.',
      help: 'Indikator preferensi belajar Visual & Kinestetik.',
      order: 3,
    },
    {
      id: 'q-b-4',
      versionId: verBId,
      dimId: 'dim-b-2',
      code: 'B04',
      prompt: 'Anak senang menjelaskan kembali apa yang dipelajarinya melalui cerita lisan atau praktik langsung.',
      help: 'Indikator preferensi belajar Auditori & Praktik.',
      order: 4,
    },
    {
      id: 'q-b-5',
      versionId: verBId,
      dimId: 'dim-b-3',
      code: 'B05',
      prompt: 'Anak mampu menyelesaikan satu bagian tugas/PR sebelum berpindah ke aktivitas lain.',
      help: 'Amati dalam durasi belajar 15–25 menit.',
      order: 5,
    },
    {
      id: 'q-b-6',
      versionId: verBId,
      dimId: 'dim-b-3',
      code: 'B06',
      prompt: 'Anak sangat mudah teralihkan oleh suara kecil atau benda di sekitar sehingga sulit memulai tugas.',
      help: 'Pertanyaan ini menggunakan skor terbalik (reverse scored).',
      reverse: true,
      order: 6,
    },
    {
      id: 'q-b-7',
      versionId: verBId,
      dimId: 'dim-b-4',
      code: 'B07',
      prompt: 'Anak dapat bermain secara bergantian dan bekerja sama dengan teman sebaya.',
      help: 'Amati saat bermain di rumah, lingkungan sekitar, atau cerita dari guru.',
      order: 7,
    },
    {
      id: 'q-b-8',
      versionId: verBId,
      dimId: 'dim-b-4',
      code: 'B08',
      prompt: 'Ketika terjadi perbedaan pendapat dengan teman, anak mau mendengarkan penjelasan setelah tenang.',
      help: 'Fokus pada keterbukaan setelah emosi mereda.',
      order: 8,
    },
    {
      id: 'q-b-9',
      versionId: verBId,
      dimId: 'dim-b-5',
      code: 'B09',
      prompt: 'Anak dapat beradaptasi dengan perubahan jadwal mendadak bila diberi penjelasan singkat.',
      help: 'Misalnya perubahan rencana akhir pekan atau jadwal les.',
      order: 9,
    },
    {
      id: 'q-b-10',
      versionId: verBId,
      dimId: 'dim-b-5',
      code: 'B10',
      prompt: 'Anak mampu mengenali kapan ia butuh jeda istirahat saat merasa lelah atau kewalahan.',
      help: 'Contoh: meminta istirahat sejenak sebelum melanjutkan tugas.',
      order: 10,
    },
  ]

  const questions: Question[] = rawQuestions.map((q) => ({
    id: q.id,
    questionnaire_version_id: q.versionId,
    dimension_id: q.dimId,
    question_code: q.code,
    prompt: q.prompt,
    help_text: q.help,
    input_type: 'likert_5',
    is_required: true,
    reverse_scored: Boolean(q.reverse),
    display_order: q.order,
    is_active: true,
    created_at: NOW,
  }))

  const question_options: QuestionOption[] = questions.flatMap((q) =>
    buildOptions(q.id)
  )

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
