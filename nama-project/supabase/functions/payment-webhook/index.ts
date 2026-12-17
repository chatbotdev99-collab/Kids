// Supabase Edge Function: payment-webhook
// Verifies provider webhook signature (HMAC-SHA256) using server-side secret,
// validates payment status and amount, and calls fulfill_verified_payment RPC
// idempotently so duplicate webhook deliveries never duplicate entitlements.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

async function verifyHmacSignature(
  payload: string,
  signature: string | null,
  secret: string
): Promise<boolean> {
  if (!signature) return false
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(payload))
  const expectedHex = Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return expectedHex === signature.toLowerCase()
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  try {
    const webhookSecret = Deno.env.get('PAYMENT_WEBHOOK_SECRET')
    if (!webhookSecret) {
      return new Response(JSON.stringify({ error: 'Webhook secret not configured' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const rawBody = await req.text()
    const signature = req.headers.get('x-webhook-signature')
    const valid = await verifyHmacSignature(rawBody, signature, webhookSecret)
    if (!valid) {
      return new Response(JSON.stringify({ error: 'Invalid webhook signature' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const payload = JSON.parse(rawBody)
    const {
      order_id,
      provider = 'generic_gateway',
      provider_reference,
      provider_event_id,
      status,
      amount,
    } = payload

    if (status !== 'paid' && status !== 'succeeded') {
      return new Response(JSON.stringify({ ignored: true, status }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const adminClient = createClient(supabaseUrl, serviceRoleKey)

    // Store minimal reconciliation payload only (never card details)
    const minimalPayload = {
      event_id: provider_event_id,
      reference: provider_reference,
      status,
      amount,
      received_at: new Date().toISOString(),
    }

    const { data, error } = await adminClient.rpc('fulfill_verified_payment', {
      _order_id: order_id,
      _provider: provider,
      _provider_reference: provider_reference ?? null,
      _provider_event_id: provider_event_id ?? null,
      _amount: Number(amount),
      _provider_payload: minimalPayload,
    })

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ ok: true, result: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
})
