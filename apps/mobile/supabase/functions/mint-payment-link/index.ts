/**
 * mint-payment-link (SPT-124) — wrapper-URL backend.
 *
 * Stripe Checkout sessions expire after 24h, so the raw URL we used to
 * email is dead by the time the customer opens the link days later.
 * The fix: emails/SMSes carry `https://tradepals.co/pay/<job_id>`, which
 * lands on the marketing site, which calls this function to mint a fresh
 * Checkout session each visit (or report that the invoice is already
 * settled).
 *
 * Public endpoint — keyed by the random job UUID. Anyone with the link
 * can pay; no authentication beyond knowing the id, which matches the
 * current "share the URL" flow.
 *
 * Response shapes:
 *   { status: 'pending', paymentUrl }
 *   { status: 'paid' }
 *   { status: 'refunded' }
 *   { status: 'not_found' } (HTTP 404)
 *   { status: 'unsendable', reason } (e.g. invoice not yet generated)
 */

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';
import Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';

const STRIPE_SECRET_KEY = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return json({ status: 'error', error: 'method_not_allowed' }, 405);
  }
  if (!STRIPE_SECRET_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return json({ status: 'error', error: 'server_misconfigured' }, 500);
  }

  let body: any;
  try { body = await req.json(); } catch { return json({ status: 'error', error: 'bad_json' }, 400); }
  const jobId = body?.job_id;
  if (!jobId || typeof jobId !== 'string') {
    return json({ status: 'error', error: 'job_id required' }, 400);
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const stripe = new Stripe(STRIPE_SECRET_KEY, {
    apiVersion: '2024-04-10',
    httpClient: Stripe.createFetchHttpClient(),
  });

  // Pull job + its electrician's business name.
  const { data: job, error: jobErr } = await admin
    .from('jobs')
    .select(
      'id, electrician_id, invoice_amount, invoice_total_pence, invoice_status, payment_status, refunded_at, customer_email, customer_name, job_summary',
    )
    .eq('id', jobId)
    .maybeSingle();
  if (jobErr || !job) {
    return json({ status: 'not_found' }, 404);
  }

  // Settled states — render an info page instead of bouncing to Stripe.
  if (job.refunded_at || job.invoice_status === 'refunded') {
    return json({ status: 'refunded' });
  }
  if (job.invoice_status === 'paid' || job.payment_status === 'paid') {
    return json({ status: 'paid' });
  }

  const amountPence =
    (job.invoice_total_pence as number | null) ??
    (job.invoice_amount != null ? Math.round(Number(job.invoice_amount) * 100) : null);
  if (!amountPence || amountPence <= 0) {
    return json({ status: 'unsendable', reason: 'invoice_not_ready' }, 400);
  }

  const { data: electrician } = await admin
    .from('electricians')
    .select('business_name')
    .eq('id', job.electrician_id)
    .maybeSingle();
  const businessName = electrician?.business_name || 'TradePals Electrician';

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    line_items: [
      {
        price_data: {
          currency: 'gbp',
          unit_amount: amountPence,
          product_data: {
            name: `Invoice from ${businessName}`,
            description: (job.job_summary as string | null)?.slice(0, 200) || 'Electrical work',
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      job_id: job.id,
      electrician_id: job.electrician_id,
      platform: 'tradepals',
      type: 'invoice',
      trigger: 'wrapper_remint',
    },
    customer_email: (job.customer_email as string | null) || undefined,
    success_url: `https://tradepals.co/pay/${job.id}/done`,
    cancel_url: `https://tradepals.co/pay/${job.id}`,
  });

  // Track the latest session id so the webhook can match payments back to
  // the job. The wrapper URL stored on jobs.payment_url stays stable.
  await admin
    .from('jobs')
    .update({ stripe_checkout_session_id: session.id })
    .eq('id', job.id);

  return json({ status: 'pending', paymentUrl: session.url });
});
