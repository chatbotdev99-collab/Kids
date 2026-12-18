import type { ResultDimension } from '../../types/database'

export interface PerspectiveItem {
  id: string
  title: string
  suitability: string
  summary: string
  detailTitle: string
  paragraphs: string[]
}

export interface ActivitySuggestion {
  name: string
  tag: string
  description: string
}

export interface DimensionActionPlan {
  dimensionCode: string
  dimensionName: string
  score: number
  goal: string
  activities: ActivitySuggestion[]
}

export interface ScheduleStep {
  timeLabel: string
  activity: string
  note: string
}

export interface RichReportAnalysis {
  topDimensions: ResultDimension[]
  supportDimensions: ResultDimension[]
  perspectives: PerspectiveItem[]
  actionPlans: DimensionActionPlan[]
  dailySchedule: ScheduleStep[]
}

const ACTIVITIES_BY_DIMENSION: Record<
  string,
  { goal: string; activities: ActivitySuggestion[] }
> = {
  // Model A (1-5 tahun)
  SLEEP_EAT: {
    goal: 'Membangun rasa nyaman dengan rutinitas tidur dan makan yang teratur.',
    activities: [
      {
        name: 'Rutinitas Pengantar Tidur 3 Langkah',
        tag: 'Rutinitas Malam',
        description:
          'Lakukan urutan yang sama setiap malam: redupkan lampu, baca 1 buku pendek, lalu peluk tenang.',
      },
      {
        name: 'Eksplorasi Makanan Bertahap',
        tag: 'Waktu Makan',
        description:
          'Kenalkan 1 tekstur baru berdampingan dengan makanan favorit tanpa memaksa anak menghabiskannya.',
      },
    ],
  },
  PLAY_EXPLORE: {
    goal: 'Memperpanjang durasi bermain mandiri dan rasa ingin tahu anak.',
    activities: [
      {
        name: 'Mainan Terbuka (Open-Ended Play)',
        tag: 'Eksplorasi',
        description:
          'Sediakan balok kayu, cangkir susun, atau boneka untuk bermain pura-pura bersama selama 10–15 menit.',
      },
      {
        name: 'Kotak Kejutan Benda Alam',
        tag: 'Rasa Ingin Tahu',
        description:
          'Kumpulkan daun, batu halus, atau sendok kayu dalam kotak lalu ajak anak meraba dan menebak teksturnya.',
      },
    ],
  },
  PRE_LITERACY: {
    goal: 'Menambah kosakata sehari-hari, melatih menunjuk, dan mengajak komunikasi dua arah.',
    activities: [
      {
        name: 'Parallel Talk (Sebutkan 1–2 Kata)',
        tag: 'Parallel Talk',
        description:
          'Ikuti apa yang sedang dipegang anak lalu ucapkan kata pendek, misalnya: "Mobil. Mobil merah. Brumm!" Hindari kalimat terlalu panjang.',
      },
      {
        name: 'Membaca Buku Bergambar Interaktif',
        tag: 'Pra-Literasi',
        description:
          'Pilih buku halaman tebal dengan gambar benda nyata. Ajak anak menunjuk sambil bertanya ringan: "Mana kucing? Oh itu kucing, meong!"',
      },
      {
        name: 'Pause & Wait (Beri Jeda 3–5 Detik)',
        tag: 'Pause & Wait',
        description:
          'Saat anak menginginkan sesuatu (misalnya minum), pegang sejajar mata, sebut namanya ("Minum?"), tunggu 3–5 detik hingga ia menatap atau menunjuk, lalu segera berikan.',
      },
    ],
  },
  SENSORY_COMM: {
    goal: 'Menyalurkan kepekaan indra dengan aman sekaligus memperkuat komunikasi dua arah.',
    activities: [
      {
        name: 'Bermain Sensorik Terarah',
        tag: 'Sensorik Aman',
        description:
          'Mainkan wadah berisi air hangat, pasir kinetik, atau adonan mainan selama 10–15 menit untuk melatih kenyamanan sentuhan.',
      },
      {
        name: 'Permainan Ekspresi & Kontak Mata',
        tag: 'Komunikasi Dini',
        description:
          'Nyanyikan lagu berirama pelan sambil duduk sejajar mata dan ajak anak meniru tepuk tangan atau ekspresi wajah.',
      },
    ],
  },
  BEHAVIOR_STAGE: {
    goal: 'Mengurangi rasa kesal, mempermudah perpindahan kegiatan, dan mengenalkan nama perasaan.',
    activities: [
      {
        name: 'Jadwal Bergambar Sederhana',
        tag: 'Jadwal Visual',
        description:
          'Tempelkan urutan foto/gambar kegiatan harian di dinding. Anak lebih tenang saat bisa melihat kegiatan apa yang akan datang.',
      },
      {
        name: 'Labeling Emosi Saat Anak Kesal',
        tag: 'Labeling Emosi',
        description:
          'Duduk sejajar mata, beri sentuhan lembut, lalu ucapkan pendek: "Adik kesal ya, baloknya jatuh. Yuk coba lagi."',
      },
      {
        name: 'Pojok Tenang yang Nyaman',
        tag: 'Pojok Tenang',
        description:
          'Sediakan bantal empuk atau botol sensorik berisi air berkilau untuk membantu tubuh anak rileks tanpa dimarahi.',
      },
    ],
  },
  COGNITIVE_EARLY: {
    goal: 'Melatih fokus sebentar, memahami sebab-akibat, mengelompokkan benda, dan memecahkan masalah ringan.',
    activities: [
      {
        name: 'Mengelompokkan Benda (Sorting Warna/Ukuran)',
        tag: 'Sorting Warna',
        description:
          'Ajak anak memisahkan bola atau balok berdasarkan 2 warna atau ukuran (besar-kecil) ke keranjang berbeda.',
      },
      {
        name: 'Puzzle Kepingan Bergagang (2–4 Keping)',
        tag: 'Puzzle Knob',
        description:
          'Dampingi 10–15 menit. Bila kesulitan, jangan langsung diambil alih; putar perlahan kepingannya di depan mata agar anak meniru.',
      },
      {
        name: 'Permainan Sebab-Akibat',
        tag: 'Sebab-Akibat',
        description:
          'Mainkan tombol mainan bersuara, menumpuk 3–4 balok lalu merobohkannya, atau menuang air dari cangkir besar ke kecil.',
      },
    ],
  },
  MOTOR_EARLY: {
    goal: 'Memperkuat keseimbangan tubuh dan koordinasi jari tangan-mata.',
    activities: [
      {
        name: 'Jembatan Garis Lakban',
        tag: 'Motorik Kasar',
        description:
          'Tempel garis lurus atau zig-zag di lantai lalu ajak anak berjalan di atasnya sambil menjaga keseimbangan.',
      },
      {
        name: 'Memindahkan Benda Kecil',
        tag: 'Motorik Halus',
        description:
          'Latih jepitan jari (pincer grasp) dengan memindahkan potongan buah atau pom-pom ke dalam mangkuk.',
      },
    ],
  },
  SOCIAL_INDEP: {
    goal: 'Menumbuhkan rasa percaya diri, empati awal, dan kemandirian sederhana.',
    activities: [
      {
        name: 'Merapikan Mainan Bersama',
        tag: 'Kemandirian',
        description:
          'Jadikan waktu merapikan mainan sebagai permainan singkat sambil menyanyikan lagu beres-beres.',
      },
      {
        name: 'Pilihan Terbatas Harian',
        tag: 'Kepercayaan Diri',
        description:
          'Berikan 2 pilihan sederhana (misal baju merah atau biru) agar anak merasa dihargai dan belajar mengambil keputusan.',
      },
    ],
  },

  // Model B (6-12 tahun)
  SCHOOL_ADAPT: {
    goal: 'Membangun kemandirian persiapan sekolah dan rasa nyaman di lingkungan kelas.',
    activities: [
      {
        name: 'Checklist Tas Malam Hari',
        tag: 'Kemandirian',
        description:
          'Ajak anak menyiapkan buku dan seragam malam sebelumnya menggunakan daftar centang bergambar atau tertulis.',
      },
      {
        name: 'Obrolan 10 Menit Sepulang Sekolah',
        tag: 'Komunikasi',
        description:
          'Tanyakan pertanyaan spesifik namun ringan seperti "Apa hal paling seru hari ini?" tanpa langsung menginterogasi nilai.',
      },
    ],
  },
  VARK_LEARN: {
    goal: 'Memaksimalkan gaya aktivitas belajar yang paling disukai anak.',
    activities: [
      {
        name: 'Peta Pikiran & Catatan Berwarna',
        tag: 'Visual & Read/Write',
        description:
          'Gunakan stabilo atau sketsa sederhana untuk merangkum pelajaran sekolah agar lebih mudah diingat.',
      },
      {
        name: 'Jelaskan Kembali dengan Contoh Nyata',
        tag: 'Auditory & Kinesthetic',
        description:
          'Minta anak menceritakan ulang materi dengan bahasanya sendiri sambil mempraktikkan contoh benda di rumah.',
      },
    ],
  },
  TASK_FOCUS: {
    goal: 'Melatih memulai tugas tanpa drama dan menjaga konsentrasi secara bertahap.',
    activities: [
      {
        name: 'Blok Fokus 15 Menit + Jeda 5 Menit',
        tag: 'Timer Visual',
        description:
          'Pecah PR menjadi sesi pendek 15 menit menggunakan timer visual, lalu beri jeda minum air atau peregangan 5 menit.',
      },
      {
        name: 'Meja Belajar Minim Distraksi',
        tag: 'Lingkungan Belajar',
        description:
          'Singkirkan mainan dan gawai dari meja saat sesi belajar agar perhatian anak tidak mudah terpecah.',
      },
    ],
  },
  SOCIAL_PEER: {
    goal: 'Mengasah empati, kerja sama tim, dan cara menyelesaikan perbedaan dengan teman.',
    activities: [
      {
        name: 'Board Game Keluarga',
        tag: 'Kerja Sama & Giliran',
        description:
          'Mainkan permainan papan bersama di akhir pekan untuk melatih menunggu giliran dan menerima menang/kalah dengan sportif.',
      },
      {
        name: 'Bermain Peran Situasi Pertemanan',
        tag: 'Asertif',
        description:
          'Diskusikan contoh kalimat sopan ketika ingin bergabung bermain atau menyampaikan ketidaksetujuan.',
      },
    ],
  },
  TEMPERAMENT_SENSORY: {
    goal: 'Membantu anak mengenali batas lelah dan menenangkan diri saat jadwal berubah.',
    activities: [
      {
        name: 'Pemberitahuan Transisi 5 Menit',
        tag: 'Adaptasi',
        description:
          'Berikan aba-aba sebelum berpindah aktivitas atau saat ada perubahan jadwal mendadak agar anak siap secara emosional.',
      },
      {
        name: 'Kotak Relaksasi Pribadi',
        tag: 'Regulasi Emosi',
        description:
          'Sediakan aktivitas tenang favoritnya (menggambar, membaca komik, atau mendengar musik lembut) saat anak butuh jeda.',
      },
    ],
  },
  COGNITIVE_PROBLEM: {
    goal: 'Mengasah penalaran logis dan keberanian mencoba solusi mandiri.',
    activities: [
      {
        name: 'Proyek Mini Akhir Pekan',
        tag: 'Pemecahan Masalah',
        description:
          'Ajak anak merancang proyek kecil (memasak sederhana atau eksperimen sains rumah) dengan menyusun langkah-langkahnya sendiri.',
      },
    ],
  },
  LITERACY_NUMERACY: {
    goal: 'Menumbuhkan minat membaca, menulis, dan berhitung dalam kehidupan nyata.',
    activities: [
      {
        name: 'Matematika & Membaca di Dunia Nyata',
        tag: 'Literasi & Numerasi',
        description:
          'Libatkan anak membaca resep, menghitung total belanjaan sederhana, atau membaca buku topik favoritnya 15 menit sehari.',
      },
    ],
  },
  NEURO_OBSERVATION: {
    goal: 'Mendukung regulasi impuls dan keterampilan organisasi harian secara ramah.',
    activities: [
      {
        name: 'Aturan 1 Instruksi Jelas',
        tag: 'Organisasi Harian',
        description:
          'Berikan instruksi singkat satu per satu dan gunakan pengingat visual di meja belajar untuk menata perlengkapan.',
      },
    ],
  },
}

export function buildRichReportAnalysis(
  childName: string,
  ageLabel: string,
  questionnaireCode: string,
  dimensions: ResultDimension[]
): RichReportAnalysis {
  const sortedDesc = [...dimensions].sort(
    (a, b) => Number(b.normalized_score ?? 0) - Number(a.normalized_score ?? 0)
  )
  const sortedAsc = [...dimensions].sort(
    (a, b) => Number(a.normalized_score ?? 0) - Number(b.normalized_score ?? 0)
  )

  const topDimensions = sortedDesc.slice(0, 2)
  const needsSupport = sortedAsc.filter(
    (d) => Number(d.normalized_score ?? 0) < 50
  )
  const supportDimensions =
    needsSupport.length > 0 ? needsSupport.slice(0, 3) : sortedAsc.slice(0, 2)

  const top1 = topDimensions[0]
  const top2 = topDimensions[1] ?? top1
  const low1 = supportDimensions[0]
  const isModelA = questionnaireCode === 'MODEL_A_1_5'

  const perspectives: PerspectiveItem[] = [
    {
      id: 'p1',
      title: '1. Sifat Bawaan & Tumbuh Kembang',
      suitability: 'Paling Sesuai',
      summary: top1
        ? `Kekuatan utama terlihat pada ${top1.dimension_name} (${top1.normalized_score}/100), sementara ${low1?.dimension_name ?? 'area lainnya'} (${low1?.normalized_score ?? 0}/100) dapat didampingi bertahap.`
        : 'Mengamati ritme harian dan pola respons alami anak.',
      detailTitle: 'A. Sifat Bawaan & Tumbuh Kembang Anak',
      paragraphs: [
        `Pada usia ${ageLabel}, sifat dan kebiasaan ${childName} masih terus bertumbuh dengan cepat. Skor ${top1?.dimension_name ?? 'tertinggi'} (${top1?.normalized_score ?? 0}/100) menjadi modal positif yang dapat diandalkan dalam keseharian.`,
        low1 && Number(low1.normalized_score ?? 0) < 50
          ? `Terdapat jarak antara area terkuat (${top1?.dimension_name}) dengan ${low1.dimension_name} (${low1.normalized_score}/100). Hal ini wajar dan dapat dijembatani dengan latihan bertahap di rumah.`
          : `Secara keseluruhan, perkembangan antar-dimensi ${childName} terlihat cukup seimbang dan konsisten.`,
      ],
    },
    {
      id: 'p2',
      title: '2. Cara Anak Paling Mudah Belajar',
      suitability: 'Sangat Sesuai',
      summary: `Paling cepat paham lewat pendekatan yang melibatkan ${top1?.dimension_name ?? 'pengamatan langsung'} dan ${top2?.dimension_name ?? 'praktik nyata'}.`,
      detailTitle: 'B. Cara Anak Paling Mudah Belajar',
      paragraphs: [
        `Karena ${top1?.dimension_name ?? 'area utama'} (${top1?.normalized_score ?? 0}/100) dan ${top2?.dimension_name ?? 'area kedua'} (${top2?.normalized_score ?? 0}/100) menonjol pada pengamatan saat ini, ${childName} akan jauh lebih mudah menyerap hal baru bila aktivitas belajar dimulai dari kekuatan tersebut.`,
        isModelA
          ? 'Penjelasan panjang lewat omongan saja mudah membuat balita cepat bosan. Menunjukkan langsung caranya sambil mengucapkan 1–2 kata kunci sederhana akan jauh lebih mudah diikuti.'
          : 'Menggabungkan gambar/contoh nyata dengan praktik singkat 15–20 menit membantu anak memahami materi tanpa merasa terbebani.',
      ],
    },
    {
      id: 'p3',
      title: '3. Rasa Aman & Menghadapi Rasa Kesal',
      suitability: 'Sesuai (Dampingan Orang Tua)',
      summary:
        'Orang tua berperan sebagai tempat aman untuk membantu anak menenangkan diri saat kecewa atau lelah.',
      detailTitle: 'C. Rasa Aman Bersama Orang Tua & Regulasi Emosi',
      paragraphs: [
        `${childName} membutuhkan kehadiran orang tua yang tenang saat menghadapi transisi kegiatan atau rasa kecewa. Mengakui perasaannya dengan kalimat pendek membantu anak belajar mengenali emosi.`,
        'Menjaga urutan rutinitas harian yang konsisten membuat anak merasa dunia di sekitarnya dapat diprediksi dan aman.',
      ],
    },
    {
      id: 'p4',
      title: '4. Gambaran Awal Kebiasaan',
      suitability: 'Baru Tanda Awal',
      summary:
        'Hasil saat ini adalah potret sementara untuk panduan rumah, bukan label tetap masa depan.',
      detailTitle: 'D. Gambaran Awal Kebiasaan (Bukan Label Permanen)',
      paragraphs: [
        `Di usia ${ageLabel}, perubahan perilaku dan fokus masih sangat dinamis. Angka pada laporan ini tidak boleh dijadikan cap permanen terhadap kemampuan ${childName}.`,
      ],
    },
    {
      id: 'p5',
      title: '5. Istilah Populer Dewasa di Internet',
      suitability: 'Tidak Sesuai',
      summary:
        'Label pergaulan dewasa di internet bukan ilmu tumbuh kembang anak dan sebaiknya dihindari.',
      detailTitle: 'E. Hindari Label Populer yang Tidak Sesuai Usia',
      paragraphs: [
        'Julukan populer di internet yang biasa dipakai untuk membagi karakter orang dewasa tidak memiliki dasar dalam ilmu pengasuhan maupun perkembangan anak, sehingga sebaiknya tidak digunakan.',
      ],
    },
  ]

  const actionPlans: DimensionActionPlan[] = supportDimensions.map((dim) => {
    const template = ACTIVITIES_BY_DIMENSION[dim.dimension_code]
    return {
      dimensionCode: dim.dimension_code,
      dimensionName: dim.dimension_name,
      score: Number(dim.normalized_score ?? 0),
      goal:
        template?.goal ??
        'Mendampingi perkembangan area ini secara bertahap dan menyenangkan di rumah.',
      activities: template?.activities ?? [
        {
          name: 'Latihan Bertahap 10–15 Menit',
          tag: 'Pendampingan',
          description:
            'Lakukan aktivitas singkat yang melibatkan kekuatan utama anak sambil memberi apresiasi pada usahanya.',
        },
      ],
    }
  })

  const dailySchedule: ScheduleStep[] = isModelA
    ? [
        { timeLabel: 'Pagi', activity: 'Bangun & Sarapan Tenang', note: 'Sapa hangat dan beri pilihan sederhana' },
        { timeLabel: 'Siang', activity: 'Main Sensorik & Gerak 15 Menit', note: 'Sorting warna, puzzle, atau balok' },
        { timeLabel: 'Siang/Sore', activity: 'Istirahat / Tidur Siang', note: 'Menjaga kestabilan energi & emosi' },
        { timeLabel: 'Sore', activity: 'Baca Buku Bergambar', note: 'Parallel talk & menunjuk gambar' },
        { timeLabel: 'Malam', activity: 'Mandi & Rutinitas Tidur', note: 'Redupkan lampu & peluk tenang' },
      ]
    : [
        { timeLabel: 'Pagi', activity: 'Bangun & Cek Perlengkapan', note: 'Gunakan checklist tas yang sudah disiapkan' },
        { timeLabel: 'Siang', activity: 'Pulang Sekolah & Istirahat', note: 'Beri waktu jeda sebelum tugas' },
        { timeLabel: 'Sore', activity: 'Blok Belajar 15–20 Menit', note: 'Gunakan gaya VARK favorit + jeda gerak 5 mnt' },
        { timeLabel: 'Malam', activity: 'Waktu Keluarga / Membaca', note: 'Ngobrol ringan tanpa gawai' },
        { timeLabel: 'Tidur', activity: 'Siapkan Tas Besok & Tidur', note: 'Jam tidur konsisten setiap hari' },
      ]

  return {
    topDimensions,
    supportDimensions,
    perspectives,
    actionPlans,
    dailySchedule,
  }
}
