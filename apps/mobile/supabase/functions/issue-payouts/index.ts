/**
 * issue-payouts (SPT-79) — run daily (via pg_cron / Supabase scheduled
 * invocation) to release held funds from the platform balance into each
 * electrician's Connect account.
 *
 * Two sweeps per run:
 *
 * 1. Jobs that are past their payout_eligible_at and not yet paid out →
 *    Stripe transfer for electrician_payout_pence to their connected
 *    account; record payout_stripe_transfer_id + payout_at.
 *
 * 2. Referrals that are past their payout_eligible_at and not yet paid
 *    out → Stripe transfer for payout_amount_pence to the referrer's
 *    connected account (only if the referrer has finished Connect
 *    onboarding; otherwise leave pending).
 *
 * Idempotent: the query filters payout_at IS NULL so repeats are free.
 * We also use Stripe's Idempotency-Key header so retries inside a single
 * run don't create duplicate transfers.
 */

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const STRIPE_SECRET_KEY = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function encodeForm(params: Record<string, unknown>): string {
  return Object.entries(params)
    .filter(([, v]) => v != null)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
}

// SPT-83 — surface whether a failure came from a Stripe response
// (knownStripeError=true) or from the network / fetch throw
// (knownStripeError=false). The caller uses this to decide whether to
// rotate the idempotency key on the next retry.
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
    // Network / fetch failure — we don't know if Stripe received the
    // request. Keep the idempotency key so the next retry can dedupe.
    const err: StripeTransferError = Object.assign(
      new Error(netErr?.message ?? 'Network error calling Stripe'),
      { knownStripeError: false },
    );
    throw err;
  }
  const data = await res.json();
  if (!res.ok) {
    // Stripe responded with an error — safe to rotate the key.
    const err: StripeTransferError = Object.assign(
      new Error(data?.error?.message ?? `Stripe transfer failed (${res.status})`),
      { knownStripeError: true, stripeCode: data?.error?.code },
    );
    throw err;
  }
  return data;
}

serve(async (req) => {
  // Guard: simple shared-secret header so only our cron can invoke this.
  const expected = Deno.env.get('PAYOUTS_CRON_SECRET') ?? '';
  const got = req.headers.get('x-cron-secret') ?? '';
  if (!expected || got !== expected) {
    return json({ ok: false, error: 'unauthorized' }, 401);
  }

  if (!STRIPE_SECRET_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return json({ ok: false, error: 'server misconfigured' }, 500);
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const nowIso = new Date().toISOString();
  const results = { electrician_paid: 0, referrer_paid: 0, skipped: 0, errors: [] as string[] };

  // ── 1. Electrician payouts ────────────────────────────────────────────
  const { data: dueJobs } = await admin
    .from('jobs')
    .select('id, electrician_id, electrician_payout_pence, payout_retry_count, electricians:electricians!jobs_electrician_id_fkey!inner(stripe_account_id, stripe_payouts_enabled)')
    .lte('payout_eligible_at', nowIso)
    .is('payout_at', null)
    .not('electrician_payout_pence', 'is', null)
    .neq('invoice_status', 'refunded')
    .limit(500);

  for (const row of dueJobs ?? []) {
    const electrician = (row as any).electricians;
    const accountId = electrician?.stripe_account_id as string | null;
    const payoutsEnabled = electrician?.stripe_payouts_enabled;
    const pence = row.electrician_payout_pence as number | null;
    if (!accountId || !payoutsEnabled) {
      results.skipped++;
      continue;
    }
    if (!pence || pence <= 0) {
      // Nothing to transfer — mark done so we don't look at it again.
      await admin.from('jobs').update({ payout_at: nowIso }).eq('id', row.id);
      continue;
    }
    // SPT-83 — key rotates with retry_count so a cached Stripe failure
    // doesn't pin us for 24h. On a successful run in one go, retry_count
    // stays 0 and the key is stable.
    const retryCount = (row.payout_retry_count as number | null) ?? 0;
    try {
      const transfer = await stripeTransfer({
        amount_pence: pence,
        destination: accountId,
        idempotencyKey: `job-payout-${row.id}-${retryCount}`,
        description: `TradePals payout for job ${row.id}`,
        metadata: { job_id: row.id, kind: 'electrician_payout' },
      });
      await admin
        .from('jobs')
        .update({
          payout_at: nowIso,
          payout_stripe_transfer_id: transfer.id,
          last_payout_error: null,
        })
        .eq('id', row.id);
      // SPT-86 — timeline event
      try {
        await admin.from('job_events').insert({
          job_id: row.id,
          type: 'payout_sent',
          title: 'Payout sent to your bank',
          body: `£${(pence / 100).toFixed(2)} transferred via Stripe`,
          metadata: { stripe_transfer_id: transfer.id, amount_pence: pence },
          occurred_at: nowIso,
        });
      } catch (e) {
        console.warn('[job_events] payout_sent write failed:', (e as Error).message);
      }
      results.electrician_paid++;
    } catch (err: any) {
      // SPT-83 — record the failure. Known Stripe errors rotate the key
      // (bump retry_count); network errors leave the key stable so the
      // next run can dedupe if Stripe actually created the transfer.
      console.error('[issue-payouts] electrician transfer failed:', row.id, err?.message);
      results.errors.push(`job ${row.id}: ${err?.message}`);
      const bumped = err?.knownStripeError
        ? { payout_retry_count: retryCount + 1, last_payout_error: err.message }
        : { last_payout_error: err.message };
      await admin.from('jobs').update(bumped).eq('id', row.id);
    }
  }

  // ── 2. Referrer payouts (SPT-41 ledger settlement) ─────────────────────
  const { data: dueReferrals } = await admin
    .from('referrals')
    .select('id, referrer_id, payout_amount_pence, payout_retry_count, electricians:electricians!referrals_referrer_id_fkey(stripe_account_id, stripe_payouts_enabled)')
    .lte('payout_eligible_at', nowIso)
    .is('payout_at', null)
    .eq('status', 'paid')
    .not('payout_amount_pence', 'is', null)
    .limit(500);

  for (const row of dueReferrals ?? []) {
    const referrer = (row as any).electricians;
    const accountId = referrer?.stripe_account_id as string | null;
    const payoutsEnabled = referrer?.stripe_payouts_enabled;
    const pence = row.payout_amount_pence as number | null;
    if (!accountId || !payoutsEnabled) {
      // Referrer hasn't finished Connect onboarding yet — leave pending.
      results.skipped++;
      continue;
    }
    if (!pence || pence <= 0) {
      await admin.from('referrals').update({ payout_at: nowIso }).eq('id', row.id);
      continue;
    }
    const retryCount = (row.payout_retry_count as number | null) ?? 0;
    try {
      const transfer = await stripeTransfer({
        amount_pence: pence,
        destination: accountId,
        idempotencyKey: `referral-payout-${row.id}-${retryCount}`,
        description: `TradePals referral payout (${row.id})`,
        metadata: { referral_id: row.id, kind: 'referrer_payout' },
      });
      await admin
        .from('referrals')
        .update({ payout_at: nowIso, payout_stripe_transfer_id: transfer.id, last_payout_error: null })
        .eq('id', row.id);
      // SPT-86 — timeline event. Fetch job_id from the referrals row
      // for the insert (not selected above; re-query cheaply).
      try {
        const { data: refRow } = await admin
          .from('referrals')
          .select('job_id')
          .eq('id', row.id)
          .maybeSingle();
        if (refRow?.job_id) {
          await admin.from('job_events').insert({
            job_id: refRow.job_id,
            type: 'referrer_payout_sent',
            title: 'Referral payout sent',
            body: `£${(pence / 100).toFixed(2)} transferred to the referrer via Stripe`,
            metadata: {
              stripe_transfer_id: transfer.id,
              amount_pence: pence,
              referral_id: row.id,
              referrer_id: row.referrer_id,
            },
            occurred_at: nowIso,
          });
        }
      } catch (e) {
        console.warn('[job_events] referrer_payout_sent write failed:', (e as Error).message);
      }
      results.referrer_paid++;
    } catch (err: any) {
      console.error('[issue-payouts] referrer transfer failed:', row.id, err?.message);
      results.errors.push(`referral ${row.id}: ${err?.message}`);
      // SPT-83 — same policy as the electrician sweep.
      const bumped = err?.knownStripeError
        ? { payout_retry_count: retryCount + 1, last_payout_error: err.message }
        : { last_payout_error: err.message };
      await admin.from('referrals').update(bumped).eq('id', row.id);
    }
  }

  return json({ ok: true, ...results });
});
