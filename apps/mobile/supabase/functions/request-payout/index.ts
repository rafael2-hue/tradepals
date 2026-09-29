/**
 * request-payout (SPT-121) — on-demand cashout for an electrician.
 *
 * Mirrors `issue-payouts` but is invoked by the user from the Payouts
 * screen rather than nightly cron. Sweeps every eligible job + referral
 * row for the caller, fires a Stripe transfer per row (so refunds and
 * partial reversals stay traceable), and writes back transfer ids.
 *
 * Auth: standard Supabase JWT — caller must be the electrician owning
 * the rows. Eligibility check (`payout_eligible_at <= now()`) lives in
 * the `list_eligible_payouts` RPC (SECURITY DEFINER, granted to
 * authenticated) so the edge function never needs the service role to
 * pick up rows for the wrong user.
 */

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const STRIPE_SECRET_KEY = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

const MIN_CASHOUT_PENCE = 1000; // £10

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

function encodeForm(params: Record<string, unknown>): string {
  return Object.entries(params)
    .filter(([, v]) => v != null)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
}

type StripeTransferError = Error & { knownStripeError: boolean; stripeCode?: string };

async function stripeTransfer(params: {
  amount_pence: number;
  destination: string;
  idempotencyKey: string;
  description: string;
  metadata: Record<string, string>;
}): Promise<any> {
  const body = encodeForm({
    amount: params.amount_pence,
    currency: 'gbp',
    destination: params.destination,
    description: params.description,
    ...Object.fromEntries(
      Object.entries(params.metadata).map(([k, v]) => [`metadata[${k}]`, v]),
    ),
  });
  let res: Response;
  try {
    res = await fetch('https://api.stripe.com/v1/transfers', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': params.idempotencyKey,
        'Stripe-Version': '2024-04-10',
      },
      body,
    });
  } catch (netErr: any) {
    const err: StripeTransferError = Object.assign(
      new Error(netErr?.message ?? 'Network error calling Stripe'),
      { knownStripeError: false },
    );
    throw err;
  }
  const data = await res.json();
  if (!res.ok) {
    const err: StripeTransferError = Object.assign(
      new Error(data?.error?.message ?? `Stripe transfer failed (${res.status})`),
      { knownStripeError: true, stripeCode: data?.error?.code },
    );
    throw err;
  }
  return data;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return json({ ok: false, error: 'method not allowed' }, 405);
  }
  if (!STRIPE_SECRET_KEY || !SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    return json({ ok: false, error: 'server misconfigured' }, 500);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return json({ ok: false, error: 'unauthorized' }, 401);
  }

  // Caller-scoped client — used to identify the user via their JWT.
  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user?.id) {
    return json({ ok: false, error: 'unauthorized' }, 401);
  }
  const electricianId = userData.user.id;

  // Service-role client for the actual writes (the user JWT cannot
  // bypass RLS on the payout columns even if we wanted it to).
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // 1. Verify the electrician has Connect set up.
  const { data: electrician, error: elecErr } = await admin
    .from('electricians')
    .select('stripe_account_id, stripe_payouts_enabled')
    .eq('id', electricianId)
    .maybeSingle();
  if (elecErr || !electrician) {
    return json({ ok: false, error: 'electrician_not_found' }, 404);
  }
  if (!electrician.stripe_account_id || !electrician.stripe_payouts_enabled) {
    return json({ ok: false, error: 'connect_not_ready' }, 400);
  }

  // 2. Pull eligible rows (RPC, SECURITY DEFINER, scoped by the caller's JWT).
  const { data: eligibleRows, error: eligErr } = await userClient.rpc(
    'list_eligible_payouts',
    { p_electrician_id: electricianId },
  );
  if (eligErr) {
    return json({ ok: false, error: eligErr.message }, 500);
  }
  if (!eligibleRows || eligibleRows.length === 0) {
    return json({ ok: false, error: 'no_eligible_balance' }, 400);
  }

  const totalPence = (eligibleRows as any[]).reduce(
    (acc, r) => acc + Number(r.amount_pence ?? 0),
    0,
  );
  if (totalPence < MIN_CASHOUT_PENCE) {
    return json(
      { ok: false, error: 'below_minimum', minPence: MIN_CASHOUT_PENCE, balancePence: totalPence },
      400,
    );
  }

  // 3. Fire a Stripe transfer per row. Per-row is intentional: keeps
  // refund attribution + retry semantics simple and matches issue-payouts.
  const nowIso = new Date().toISOString();
  let transferred = 0;
  const errors: { source: string; row_id: string; message: string }[] = [];

  for (const row of eligibleRows as any[]) {
    const source = row.source as 'job' | 'referral';
    const rowId = row.row_id as string;
    const pence = Number(row.amount_pence);
    const retryCount = Number(row.retry_count ?? 0);
    const idempotencyKey =
      source === 'job'
        ? `manual-job-payout-${rowId}-${retryCount}`
        : `manual-referral-payout-${rowId}-${retryCount}`;
    try {
      const transfer = await stripeTransfer({
        amount_pence: pence,
        destination: electrician.stripe_account_id,
        idempotencyKey,
        description:
          source === 'job'
            ? `TradePals on-demand payout for job ${rowId}`
            : `TradePals on-demand referral payout (${rowId})`,
        metadata: {
          [source === 'job' ? 'job_id' : 'referral_id']: rowId,
          kind: source === 'job' ? 'electrician_payout' : 'referrer_payout',
          trigger: 'on_demand',
        },
      });
      const table = source === 'job' ? 'jobs' : 'referrals';
      await admin
        .from(table)
        .update({
          payout_at: nowIso,
          payout_stripe_transfer_id: transfer.id,
          last_payout_error: null,
        })
        .eq('id', rowId);
      transferred += pence;
      // Best-effort timeline event for jobs (referrals attach via job_id lookup).
      if (source === 'job') {
        try {
          await admin.from('job_events').insert({
            job_id: rowId,
            type: 'payout_sent',
            title: 'Payout sent to your bank',
            body: `£${(pence / 100).toFixed(2)} cashed out (on-demand)`,
            metadata: { stripe_transfer_id: transfer.id, amount_pence: pence, trigger: 'on_demand' },
            occurred_at: nowIso,
          });
        } catch (_e) { /* non-fatal */ }
      }
    } catch (err: any) {
      const table = source === 'job' ? 'jobs' : 'referrals';
      const bumped = err?.knownStripeError
        ? { payout_retry_count: retryCount + 1, last_payout_error: err.message }
        : { last_payout_error: err.message };
      await admin.from(table).update(bumped).eq('id', rowId);
      errors.push({ source, row_id: rowId, message: err?.message ?? 'unknown' });
    }
  }

  return json({
    ok: errors.length === 0,
    transferred_pence: transferred,
    rows_paid: (eligibleRows as any[]).length - errors.length,
    rows_failed: errors.length,
    errors: errors.length ? errors : undefined,
  });
});
