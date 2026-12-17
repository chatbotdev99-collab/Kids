// Supabase Edge Function: create-checkout
// Creates a pending order and order_items using authoritative prices from the
// products table server-side (preventing client price tampering).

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

    const { productId, childId, relatedResultId } = await req.json()
    if (!productId) {
      return new Response(JSON.stringify({ error: 'productId is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey)

    const { data: product, error: prodError } = await adminClient
      .from('products')
      .select('*')
      .eq('id', productId)
      .eq('is_published', true)
      .eq('is_active', true)
      .single()

    if (prodError || !product) {
      return new Response(JSON.stringify({ error: 'Product not found or inactive' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`

    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .insert({
        parent_id: user.id,
        child_id: childId ?? null,
        order_number: orderNumber,
        status: 'pending',
        subtotal_amount: product.price_amount,
        discount_amount: 0,
        total_amount: product.price_amount,
        currency: product.currency,
      })
      .select('*')
      .single()

    if (orderError || !order) {
      throw orderError ?? new Error('Failed to create order')
    }

    await adminClient.from('order_items').insert({
      order_id: order.id,
      product_id: product.id,
      item_name_snapshot: product.title,
      product_type_snapshot: product.product_type,
      quantity: 1,
      unit_price_amount: product.price_amount,
      total_price_amount: product.price_amount,
      related_result_id: relatedResultId ?? null,
    })

    return new Response(JSON.stringify({ order }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
