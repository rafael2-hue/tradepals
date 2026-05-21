import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';
import { enforceRateLimit } from '../_shared/rate-limit.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

// Apple's verification endpoints
const APPLE_PRODUCTION_URL = 'https://buy.itunes.apple.com/verifyReceipt';
const APPLE_SANDBOX_URL = 'https://sandbox.itunes.apple.com/verifyReceipt';

// App Store shared secret (set via: supabase secrets set APPLE_SHARED_SECRET=...)
const sharedSecret = Deno.env.get('APPLE_SHARED_SECRET') || '';

// Map product IDs to subscription tiers
const PRODUCT_TIER_MAP: Record<string, string> = {
  'com.quotepilot.starter.monthly': 'starter',
  'com.quotepilot.starter.yearly': 'starter',
  'com.quotepilot.pro.monthly': 'pro',
  'com.quotepilot.pro.yearly': 'pro',
};

/**
 * Validates an Apple IAP receipt and updates the electrician's subscription tier.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // SPT-275 — 5 calls per 10 s per IP. Apple IAP receipt validation
  // is rare in normal use (subscription purchase, manual restore);
  // anything tighter than that is replay / brute-force territory.
  const rl = await enforceRateLimit(req, supabase, 'validate-receipt', 10, 5, corsHeaders);
  if (!rl.ok) return rl.response;

  try {
    const { receipt_data, electrician_id } = await req.json();

    if (!receipt_data || !electrician_id) {
      return new Response(
        JSON.stringify({ error: 'receipt_data and electrician_id are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Verify with Apple — try production first, fall back to sandbox
    const payload = JSON.stringify({
      'receipt-data': receipt_data,
      password: sharedSecret,
      'exclude-old-transactions': true,
    });

    let response = await fetch(APPLE_PRODUCTION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });

    let result = await response.json();

    // Status 21007 means the receipt is from sandbox — retry against sandbox
    if (result.status === 21007) {
      response = await fetch(APPLE_SANDBOX_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
      result = await response.json();
    }

    if (result.status !== 0) {
      return new Response(
        JSON.stringify({ error: 'Receipt validation failed', appleStatus: result.status }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Find the latest active subscription from the receipt
    const latestInfo = result.latest_receipt_info || [];
    let activeTier = 'free';
    let activeProductId = '';

    for (const txn of latestInfo) {
      const expiresMs = parseInt(txn.expires_date_ms, 10);
      if (expiresMs > Date.now()) {
        const tier = PRODUCT_TIER_MAP[txn.product_id];
        if (tier) {
          // Pick the highest tier if multiple active
          if (tier === 'pro' || (tier === 'starter' && activeTier !== 'pro')) {
            activeTier = tier;
            activeProductId = txn.product_id;
          }
        }
      }
    }

    // Update the electrician's subscription tier
    const { error: dbError } = await supabase
      .from('electricians')
      .update({
        subscription_tier: activeTier,
        ...(activeTier !== 'free'
          ? {
              quotes_used_this_period: 0,
              billing_period_start: new Date().toISOString(),
            }
          : {}),
      })
      .eq('id', electrician_id);

    if (dbError) {
      console.error('DB update error:', dbError);
      return new Response(
        JSON.stringify({ error: 'Failed to update subscription' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    return new Response(
      JSON.stringify({
        valid: true,
        tier: activeTier,
        productId: activeProductId,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('validate-receipt error:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
