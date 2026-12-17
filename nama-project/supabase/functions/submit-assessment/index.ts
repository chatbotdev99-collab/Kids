// Supabase Edge Function: submit-assessment
// Validates answers for an in_progress attempt, computes dimension scores
// (including reverse_scored), creates an immutable assessment_results snapshot
// idempotently, and marks the attempt as scored.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: userError } = await userClient.auth.getUser()
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid user session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { attemptId } = await req.json()
    if (!attemptId) {
      return new Response(JSON.stringify({ error: 'attemptId is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey)

    // 1. Fetch attempt & verify ownership
    const { data: attempt, error: attemptError } = await adminClient
      .from('assessment_attempts')
      .select('*')
      .eq('id', attemptId)
      .eq('parent_id', user.id)
      .single()

    if (attemptError || !attempt) {
      return new Response(JSON.stringify({ error: 'Attempt not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // 2. Idempotency: if already scored, return existing result
    const { data: existingResult } = await adminClient
      .from('assessment_results')
      .select('id')
      .eq('attempt_id', attemptId)
      .maybeSingle()

    if (existingResult) {
      return new Response(
        JSON.stringify({ resultId: existingResult.id, idempotent: true }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // 3. Load active questions, dimensions, and answers for this version
    const [{ data: dimensions }, { data: questions }, { data: answers }] = await Promise.all([
      adminClient
        .from('assessment_dimensions')
        .select('*')
        .eq('questionnaire_version_id', attempt.questionnaire_version_id)
        .order('display_order'),
      adminClient
        .from('questions')
        .select('*')
        .eq('questionnaire_version_id', attempt.questionnaire_version_id)
        .eq('is_active', true)
        .order('display_order'),
      adminClient
        .from('assessment_answers')
        .select('*')
        .eq('attempt_id', attemptId),
    ])

    const answerMap = new Map((answers ?? []).map((a) => [a.question_id, a]))
    const missingRequired = (questions ?? []).filter(
      (q) => q.is_required && !answerMap.has(q.id)
    )

    if (missingRequired.length > 0) {
      return new Response(
        JSON.stringify({
          error: 'Masih ada pertanyaan wajib yang belum dijawab.',
          missingQuestionIds: missingRequired.map((q) => q.id),
        }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // 4. Compute per-dimension scores (Likert 1-5 with reverse_scored support)
    const dimStats = (dimensions ?? []).map((dim) => {
      const dimQuestions = (questions ?? []).filter((q) => q.dimension_id === dim.id)
      let rawSum = 0
      let count = 0
      for (const q of dimQuestions) {
        const ans = answerMap.get(q.id)
        if (ans && ans.numeric_value != null) {
          const val = Number(ans.numeric_value)
          const scored = q.reverse_scored ? 6 - val : val
          rawSum += scored
          count += 1
        }
      }
      const maxPossible = count * 5
      const normalized = maxPossible > 0 ? Math.round((rawSum / maxPossible) * 100) : 0
      let interpretationCode = 'balanced'
      let interpretationText =
        'Menunjukkan kecenderungan yang seimbang pada area ini. Pertahankan rutinitas positif yang sudah berjalan.'
      if (normalized >= 75) {
        interpretationCode = 'strong'
        interpretationText =
          'Menjadi salah satu kekuatan yang menonjol dalam pengamatan saat ini. Dapat dimanfaatkan sebagai jembatan belajar.'
      } else if (normalized < 50) {
        interpretationCode = 'needs_support'
        interpretationText =
          'Area ini dapat memperoleh manfaat dari dukungan bertahap di rumah. Jika dirasa perlu, pertimbangkan berdiskusi dengan tenaga profesional.'
      }
      return {
        dimension_code: dim.code,
        dimension_name: dim.name,
        raw_score: rawSum,
        normalized_score: normalized,
        interpretation_code: interpretationCode,
        interpretation_text: interpretationText,
        is_visible_in_free_report: dim.display_order <= 2,
      }
    })

    const topDim = [...dimStats].sort((a, b) => b.normalized_score - a.normalized_score)[0]
    const summaryTitle = topDim
      ? `Profil Observasi ${attempt.child_name_snapshot}: Menonjol di ${topDim.dimension_name}`
      : `Ringkasan Observasi ${attempt.child_name_snapshot}`

    // 5. Insert immutable result snapshot
    const { data: result, error: resError } = await adminClient
      .from('assessment_results')
      .insert({
        attempt_id: attempt.id,
        parent_id: attempt.parent_id,
        child_id: attempt.child_id,
        summary_title: summaryTitle,
        free_summary: {
          headline: summaryTitle,
          age_label: `${attempt.age_years_snapshot} tahun ${attempt.age_months_snapshot} bulan`,
          highlights: dimStats.slice(0, 2).map((d) => ({
            dimension: d.dimension_name,
            note: d.interpretation_text,
          })),
          starter_tips: [
            'Luangkan 15 menit setiap hari untuk aktivitas bersama tanpa distraksi layar.',
            'Berikan apresiasi pada proses dan usaha anak, bukan hanya hasil akhirnya.',
          ],
        },
        premium_report: {
          generated_from_version: attempt.questionnaire_version_id,
          dimensions_count: dimStats.length,
          routines: [
            'Gunakan jadwal visual sederhana agar anak mudah memahami urutan kegiatan harian.',
            'Sediakan waktu transisi 5 menit sebelum berpindah dari bermain ke belajar atau tidur.',
          ],
        },
        scoring_version: 'v1.0-draft',
      })
      .select('id')
      .single()

    if (resError || !result) {
      throw resError ?? new Error('Failed to create assessment result')
    }

    if (dimStats.length > 0) {
      await adminClient.from('result_dimensions').insert(
        dimStats.map((d) => ({
          result_id: result.id,
          ...d,
        }))
      )
    }

    await adminClient
      .from('assessment_attempts')
      .update({
        status: 'scored',
        submitted_at: new Date().toISOString(),
        scored_at: new Date().toISOString(),
      })
      .eq('id', attempt.id)

    return new Response(
      JSON.stringify({ resultId: result.id, idempotent: false }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
