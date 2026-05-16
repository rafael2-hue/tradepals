import Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2024-04-10',
  httpClient: Stripe.createFetchHttpClient(),
});

// SPT-80 — accept both live- and test-mode signatures so a single project
// can receive webhooks from either Stripe mode without redeploys. Falls
// back to the legacy single-secret name for projects that haven't split
// yet. Try each in turn; if one verifies, the event is trusted.
const webhookSecrets = [
  Deno.env.get('STRIPE_WEBHOOK_SECRET_LIVE'),
  Deno.env.get('STRIPE_WEBHOOK_SECRET_TEST'),
  Deno.env.get('STRIPE_WEBHOOK_SECRET'),
].filter((s): s is string => !!s);

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

/**
 * SPT-86 — append a lifecycle event to job_events. Fire-and-forget;
 * failures log but don't break the webhook since the source-of-truth
 * mutation (the jobs row update) has already succeeded.
 */
async function writeJobEvent(args: {
  jobId: string;
  type: string;
  title: string;
  body?: string;
  metadata?: Record<string, unknown>;
  occurredAt?: string;
}) {
  try {
    const { error } = await supabase.from('job_events').insert({
      job_id: args.jobId,
      type: args.type,
      title: args.title,
      body: args.body ?? null,
      metadata: args.metadata ?? {},
      occurred_at: args.occurredAt ?? new Date().toISOString(),
    });
    if (error) console.error('[job_events] insert failed:', error.message);
  } catch (e) {
    console.error('[job_events] write threw:', e);
  }
}

function formatGBP(pence: number): string {
  return '£' + (pence / 100).toFixed(2);
}

/**
 * Flat 2.9% per Stripe-paid invoice (SPT-201). Replaces the prior
 * tiered 5-15% commission. Strategic shift: commission is now a
 * payment-processing margin (~Stripe's own cut + a hair) rather
 * than the primary revenue lever — subscription tiers (Core /
 * Connect / Grow) are doing that job now.
 *
 * Existing paid jobs keep their original commission_rate /
 * platform_fee_pence values; this only affects payments processed
 * after this change ships.
 */
const PLATFORM_COMMISSION_RATE = 0.029;

function calculateCommission(amountPence: number): {
  rate: number;
  amount: number;
} {
  return {
    rate: PLATFORM_COMMISSION_RATE,
    amount: Math.round(amountPence * PLATFORM_COMMISSION_RATE),
  };
}

/**
 * Mark a job as paid, calculate commission, and notify both parties.
 *
 * SPT-41 — if the job was referred, we also record the referrer cut on the
 * referrals row (status='paid', payout_amount=<cut in pounds>) and ping the
 * original referrer. The referrer cut is computed from the original invoice
 * amount (not the post-platform-commission remainder), so on a GBP 500 job
 * with 10% platform + 10% referrer the electrician keeps GBP 400.
 */
async function handlePaymentCompleted(
  jobId: string,
  electricianId: string,
  amountPence: number,
) {
  // Stripe fires BOTH `checkout.session.completed` and
  // `payment_intent.succeeded` for the same payment in close
  // succession (sometimes < 100ms apart). Pre-this guard, each
  // invocation re-wrote payment_succeeded to job_events, re-fanned
  // out to push-to-freeagent + push-to-xero, and re-created
  // duplicate invoices in both providers. Idempotency at the
  // start: read current state, short-circuit if already paid.
  // The DB row update itself was idempotent (same values) but the
  // event-write + provider fan-out aren't.
  const { data: existing } = await supabase
    .from('jobs')
    .select('payment_status, paid_at')
    .eq('id', jobId)
    .maybeSingle();
  if (existing?.payment_status === 'paid') {
    console.log(
      `[stripe-webhook] handlePaymentCompleted skipping duplicate for job ${jobId} ` +
        `(already paid at ${existing.paid_at})`,
    );
    return;
  }

  const { rate, amount: commissionPence } = calculateCommission(amountPence);
  const amountPounds = amountPence / 100;
  const commissionPounds = commissionPence / 100;

  // Look up any referral row tied to this job so we can compute the
  // referrer payout in the same transaction/flow.
  const { data: referral } = await supabase
    .from('referrals')
    .select('id, referrer_id, referrer_commission_rate, status')
    .eq('job_id', jobId)
    .maybeSingle();

  const referrerPayoutPounds = referral
    ? Math.round(amountPence * Number(referral.referrer_commission_rate)) / 100
    : 0;
  const electricianPayoutPounds = amountPounds - commissionPounds - referrerPayoutPounds;

  // SPT-79: settlement breakdown stored in pence to avoid float drift.
  // SPT-252: the prior 3-day dispute-window hold was removed — electricians
  // need access to their funds straight away regardless of whether the
  // customer paid via Stripe Checkout (hosted page) or in-app Payment
  // Sheet. payout_eligible_at = paid_at so the next `issue-payouts`
  // cron sweep picks the transfer up immediately. Dispute risk shifts
  // from app-side hold to Stripe Connect's own reserve / claw-back
  // mechanism (which already operates downstream of our transfer).
  const nowIso = new Date().toISOString();
  const referrerPayoutPence = referral
    ? Math.round(amountPence * Number(referral.referrer_commission_rate))
    : 0;
  const electricianPayoutPence = amountPence - commissionPence - referrerPayoutPence;
  const payoutEligibleAt = nowIso;

  // Update the job record. Conditional on payment_status != 'paid'
  // so two near-simultaneous webhooks can't both succeed past our
  // read-check above. The .select() returns rows actually updated;
  // if the array is empty, we lost the race and should bail without
  // emitting events / fanning out to providers.
  const { data: updatedRows, error: dbError } = await supabase
    .from('jobs')
    .update({
      payment_status: 'paid',
      invoice_status: 'paid',
      invoice_paid_at: nowIso,
      completed_at: nowIso,
      commission_amount: commissionPounds,
      commission_rate: rate,
      // SPT-79 settlement fields
      paid_at: nowIso,
      platform_fee_pence: commissionPence,
      referrer_fee_pence: referrerPayoutPence,
      electrician_payout_pence: electricianPayoutPence,
      payout_eligible_at: payoutEligibleAt,
      // SPT-169 — backfill invoice_amount from the actual Stripe paid
      // amount. Pre-fix, this column was only written by the client-side
      // sendJobInvoice flow, so jobs paid via the raw-URL path landed
      // with invoice_amount=null — which broke Home 'Money in Today'
      // (zero contribution) and push-to-freeagent (£0 invoice → FreeAgent
      // rejected → cascade-failed both bills).
      invoice_amount: amountPounds,
    })
    .eq('id', jobId)
    .neq('payment_status', 'paid')
    .select('id');

  if (dbError) {
    console.error('DB update error:', dbError);
    throw new Error(`Failed to update job: ${dbError.message}`);
  }
  if (!updatedRows || updatedRows.length === 0) {
    // Lost the race against a concurrent webhook — they already
    // flipped the row to 'paid'. Don't double-emit events / fan-out.
    console.log(
      `[stripe-webhook] handlePaymentCompleted lost race on job ${jobId} ` +
        `— another webhook already flipped to paid. Skipping side effects.`,
    );
    return;
  }

  // SPT-86 — timeline event
  await writeJobEvent({
    jobId,
    type: 'payment_succeeded',
    title: 'Payment received',
    body: `${formatGBP(amountPence)} paid · ${formatGBP(electricianPayoutPence)} payout after TradePals fees`,
    metadata: {
      amount_pence: amountPence,
      commission_pence: commissionPence,
      electrician_payout_pence: electricianPayoutPence,
      referrer_payout_pence: referrerPayoutPence,
    },
    occurredAt: nowIso,
  });

  // SPT-41 — mark referral paid + record the payout. No disbursement yet;
  // the referrer's earnings accrue in the ledger and are settled manually
  // (Stripe Connect is a separate follow-up).
  if (referral && referral.status !== 'paid') {
    const { error: refErr } = await supabase
      .from('referrals')
      .update({
        status: 'paid',
        payout_amount: referrerPayoutPounds,
        completed_at: nowIso,
        // SPT-79 settlement fields
        payout_amount_pence: referrerPayoutPence,
        payout_eligible_at: payoutEligibleAt,
      })
      .eq('id', referral.id);
    if (refErr) console.error('[stripe-webhook] referral update error:', refErr.message);

    // Ping the referrer: they just earned money.
    const { data: refTokens } = await supabase
      .from('push_tokens')
      .select('expo_push_token')
      .eq('electrician_id', referral.referrer_id);
    if (refTokens?.length) {
      try {
        await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            refTokens.map((t: { expo_push_token: string }) => ({
              to: t.expo_push_token,
              title: "You just earned \u00A3" + referrerPayoutPounds.toLocaleString(),
              body: 'A lead you referred was paid. Your cut has been added to your referral earnings.',
              data: { jobId, type: 'referral_paid' },
              sound: 'default',
            })),
          ),
        });
      } catch (pushErr) {
        console.error('Referrer push error:', pushErr);
      }
    }
  }

  // Notify the electrician
  const { data: elecTokens } = await supabase
    .from('push_tokens')
    .select('expo_push_token')
    .eq('electrician_id', electricianId);

  if (elecTokens && elecTokens.length > 0) {
    try {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          elecTokens.map((t: { expo_push_token: string }) => ({
            to: t.expo_push_token,
            title: 'Invoice Paid!',
            body: `\u00A3${amountPounds.toLocaleString()} received. Your payout: \u00A3${electricianPayoutPounds.toLocaleString()}`,
            data: { jobId, type: 'invoice_paid' },
            sound: 'default',
          })),
        ),
      });
    } catch (pushErr) {
      console.error('Electrician push error:', pushErr);
    }
  }

  // Notify the customer (if they have a push token)
  const { data: jobData } = await supabase
    .from('jobs')
    .select('customer_push_token')
    .eq('id', jobId)
    .single();

  if (jobData?.customer_push_token) {
    try {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: jobData.customer_push_token,
          title: 'Payment Confirmed',
          body: `Your payment of \u00A3${amountPounds.toLocaleString()} has been received. Thank you!`,
          data: { jobId, type: 'payment_confirmed', screen: 'CustomerInvoice' },
          sound: 'default',
        }),
      });
    } catch (pushErr) {
      console.error('Customer push error:', pushErr);
    }
  }

  // SPT-154 / SPT-191 — fan out to accounting integrations. SPT-190
  // refactor made each provider a parallel push-to-{provider} edge
  // fn following the same shape, so we look up which integrations the
  // electrician has connected and POST to each one in turn.
  // Sequential rather than parallel: each edge fn already runs its
  // full pipeline (~3-5s) and Stripe's webhook timeout is 10s; firing
  // both in parallel risks one starving the other on a cold start.
  // Per-provider failures are logged but don't fail the webhook —
  // payment is already in our DB, missed pushes can be retried via
  // operator diag (`mode: 'list_unpushed'`) or by replaying the event.
  const { data: connected } = await supabase
    .from('integrations')
    .select('provider')
    .eq('electrician_id', electricianId)
    .eq('status', 'connected');
  const providers = (connected ?? [])
    .map((r: { provider: string }) => r.provider)
    .filter((p): p is 'freeagent' | 'xero' | 'sage' | 'quickbooks' =>
      ['freeagent', 'xero', 'sage', 'quickbooks'].includes(p),
    );

  for (const provider of providers) {
    const fnName = `push-to-${provider}`;
    await writeJobEvent({
      jobId,
      type: provider === 'freeagent' ? 'freeagent_invoke_attempt' : `${provider}_push_attempt`,
      title: `${provider} push: invoking`,
      body: `Calling ${fnName} for job ${jobId}.`,
      metadata: { url: `${supabaseUrl}/functions/v1/${fnName}`, provider },
    });

    try {
      const pushRes = await fetch(`${supabaseUrl}/functions/v1/${fnName}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${supabaseServiceKey}`,
        },
        body: JSON.stringify({ job_id: jobId, kind: 'paid' }),
      });
      const rawBody = await pushRes.text().catch(() => '');
      let parsedBody: any = null;
      try { parsedBody = JSON.parse(rawBody); } catch { /* not JSON */ }
      const ok = pushRes.ok && parsedBody?.ok !== false;

      if (!ok) {
        console.error(
          `[stripe-webhook] ${fnName} failed status=${pushRes.status} body=${rawBody.slice(0, 400)}`,
        );
      } else {
        console.log(
          `[stripe-webhook] ${fnName} ok status=${pushRes.status} ` +
            `invoice=${parsedBody?.invoice_id ?? 'n/a'} fee_bill=${parsedBody?.fee_bill_id ?? 'n/a'}`,
        );
      }

      // Only freeagent has the explicit `_invoke_response` event type
      // in the CHECK constraint pre-migration-028. For new providers,
      // their {provider}_push_attempt event covers the same trail.
      if (provider === 'freeagent') {
        await writeJobEvent({
          jobId,
          type: 'freeagent_invoke_response',
          title: ok ? 'FreeAgent push: invoke OK' : 'FreeAgent push: invoke FAILED',
          body: ok
            ? `status=${pushRes.status} invoice=${parsedBody?.invoice_id ?? 'n/a'} fee_bill=${parsedBody?.fee_bill_id ?? 'n/a'}`
            : `status=${pushRes.status} body=${rawBody.slice(0, 400)}`,
          metadata: {
            ok,
            status: pushRes.status,
            body_excerpt: rawBody.slice(0, 800),
            invoice_id: parsedBody?.invoice_id ?? null,
            fee_bill_id: parsedBody?.fee_bill_id ?? null,
            skipped: parsedBody?.skipped ?? null,
            push_error: parsedBody?.error ?? null,
          },
        });
      }
    } catch (pushErr: any) {
      console.error(`[stripe-webhook] ${fnName} invoke threw:`, pushErr);
      if (provider === 'freeagent') {
        await writeJobEvent({
          jobId,
          type: 'freeagent_invoke_threw',
          title: 'FreeAgent push: invoke threw before response',
          body: (pushErr?.message || String(pushErr)).slice(0, 400),
          metadata: { error: pushErr?.message ?? String(pushErr) },
        });
      }
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200 });
  }

  try {
    const body = await req.text();
    const signature = req.headers.get('stripe-signature');

    if (!signature) {
      return new Response(
        JSON.stringify({ error: 'Missing stripe-signature header' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    // Verify webhook signature — SPT-80: try each configured secret
    // (live, test, legacy) until one verifies. Logs which mode was used
    // so test-mode events are distinguishable in prod logs.
    if (webhookSecrets.length === 0) {
      console.error('No STRIPE_WEBHOOK_SECRET* configured');
      return new Response(
        JSON.stringify({ error: 'Webhook secret not configured' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } },
      );
    }

    let event: Stripe.Event | null = null;
    let lastErr: unknown = null;
    for (const secret of webhookSecrets) {
      try {
        event = await stripe.webhooks.constructEventAsync(body, signature, secret);
        break;
      } catch (err) {
        lastErr = err;
      }
    }
    if (!event) {
      console.error('Webhook signature verification failed against all configured secrets:', (lastErr as Error)?.message);
      return new Response(
        JSON.stringify({ error: 'Invalid signature' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }
    console.log(`[stripe-webhook] verified event ${event.id} (livemode=${event.livemode}) type=${event.type}`);

    // Handle Checkout Session completed (customer paid via external link)
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const metadata = session.metadata || {};

      // SPT-169 — `send-invoice` stamps `platform: 'tradepals'` since the
      // SPT-167 raw-URL change; `create-payment-intent` still stamps
      // `'quotepilot'`. Accept either so both paths flip payment_status
      // and trigger the FreeAgent push.
      const isOurs =
        (metadata.platform === 'tradepals' || metadata.platform === 'quotepilot') &&
        metadata.type === 'invoice';
      if (!isOurs) {
        return new Response(JSON.stringify({ received: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const jobId = metadata.job_id;
      const electricianId = metadata.electrician_id;
      const amountPence = session.amount_total || 0;

      if (!jobId || !electricianId) {
        console.error('Missing job_id or electrician_id in session metadata');
        return new Response(JSON.stringify({ received: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      // Persist the PaymentIntent id so `charge.refunded` (which only carries
      // charge.payment_intent, not our metadata) can match the job later.
      const paymentIntentId = typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id ?? null;
      if (paymentIntentId) {
        await supabase
          .from('jobs')
          .update({ stripe_payment_intent_id: paymentIntentId })
          .eq('id', jobId);
      }

      await handlePaymentCompleted(jobId, electricianId, amountPence);
    }

    // SPT-79: Stripe flipped an electrician's Connect account status — sync flags
    if (event.type === 'account.updated') {
      const account = event.data.object as Stripe.Account;
      const accountId = account.id;
      const chargesEnabled = !!account.charges_enabled;
      const payoutsEnabled = !!account.payouts_enabled;
      const requirementsDue: string[] = [
        ...((account.requirements?.currently_due as string[]) ?? []),
        ...((account.requirements?.past_due as string[]) ?? []),
      ];
      const { error: accErr } = await supabase
        .from('electricians')
        .update({
          stripe_charges_enabled: chargesEnabled,
          stripe_payouts_enabled: payoutsEnabled,
          stripe_requirements_due: requirementsDue,
        })
        .eq('stripe_account_id', accountId);
      if (accErr) console.error('[stripe-webhook] account.updated sync error:', accErr.message);
      return new Response(JSON.stringify({ received: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // SPT-79: reverse settlement on refund.
    // Charge.metadata is empty for Checkout-Session–originated payments — match
    // the job via stripe_payment_intent_id instead (stored on checkout.session.completed).
    if (event.type === 'charge.refunded') {
      const charge = event.data.object as Stripe.Charge;
      const paymentIntentId = typeof charge.payment_intent === 'string'
        ? charge.payment_intent
        : charge.payment_intent?.id ?? null;

      let jobId: string | null = (charge.metadata || {}).job_id ?? null;
      if (!jobId && paymentIntentId) {
        const { data: job } = await supabase
          .from('jobs')
          .select('id')
          .eq('stripe_payment_intent_id', paymentIntentId)
          .maybeSingle();
        jobId = job?.id ?? null;
      }

      if (jobId) {
        const refundedAt = new Date().toISOString();

        // SPT-85 — before updating DB state, look up any Stripe transfers
        // we already issued for this job (electrician payout + referrer
        // payout) so we can attempt to reverse them. If nothing was paid
        // out yet, there's nothing to reverse and the refund is clean.
        const { data: jobRow } = await supabase
          .from('jobs')
          .select('payout_stripe_transfer_id')
          .eq('id', jobId)
          .maybeSingle();
        const { data: refRows } = await supabase
          .from('referrals')
          .select('id, payout_stripe_transfer_id')
          .eq('job_id', jobId);

        type ReversalAttempt = { transferId: string; kind: string; ok: boolean; error?: string };
        const attempts: ReversalAttempt[] = [];

        async function attemptReversal(transferId: string, kind: string) {
          try {
            await stripe.transfers.createReversal(transferId, {});
            attempts.push({ transferId, kind, ok: true });
          } catch (e: any) {
            attempts.push({ transferId, kind, ok: false, error: e?.message ?? 'unknown' });
          }
        }

        if (jobRow?.payout_stripe_transfer_id) {
          await attemptReversal(jobRow.payout_stripe_transfer_id, 'electrician_payout');
        }
        for (const r of refRows ?? []) {
          if (r.payout_stripe_transfer_id) {
            await attemptReversal(r.payout_stripe_transfer_id, 'referrer_payout');
          }
        }

        const anyFailed = attempts.some((a) => !a.ok);

        await supabase
          .from('jobs')
          .update({
            invoice_status: 'refunded',
            payment_status: 'refunded',
            refunded_at: refundedAt,
            // Flag only when a transfer was sent AND couldn't be reversed —
            // the common pre-payout case stays clean.
            requires_manual_recovery: anyFailed,
          })
          .eq('id', jobId);
        await supabase
          .from('referrals')
          .update({ status: 'cancelled' })
          .eq('job_id', jobId);

        // SPT-86 — timeline events
        await writeJobEvent({
          jobId,
          type: 'refund_initiated',
          title: 'Refund initiated',
          body: typeof charge.amount_refunded === 'number'
            ? `${formatGBP(charge.amount_refunded)} refunded via Stripe`
            : 'Refund processed via Stripe',
          metadata: {
            stripe_charge_id: charge.id,
            stripe_payment_intent: paymentIntentId,
            amount_refunded_pence: charge.amount_refunded,
          },
          occurredAt: refundedAt,
        });

        // SPT-85 — record the reversal outcome. No attempts = pre-payout
        // refund (nothing to reverse). All ok = clean. Any failure =
        // the platform is temporarily out of pocket until we chase it.
        if (attempts.length > 0) {
          if (anyFailed) {
            await writeJobEvent({
              jobId,
              type: 'refund_reversal_failed',
              title: 'Refund reversal FAILED — manual recovery needed',
              body: `${attempts.filter((a) => !a.ok).length} of ${attempts.length} transfer reversals failed — platform has paid out money that must be recovered manually from the connected account(s).`,
              metadata: { attempts },
              occurredAt: refundedAt,
            });
            console.error('[stripe-webhook] refund reversal failed for job', jobId, attempts);
          } else {
            await writeJobEvent({
              jobId,
              type: 'refund_reversed',
              title: 'Refund reversed — transfers reclaimed',
              body: `${attempts.length} Stripe transfer${attempts.length === 1 ? '' : 's'} reversed; no platform loss.`,
              metadata: { attempts },
              occurredAt: refundedAt,
            });
          }
        }

        // SPT-154 — fan out to FreeAgent for credit-note + bill reversals.
        try {
          await fetch(`${supabaseUrl}/functions/v1/push-to-freeagent`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${supabaseServiceKey}`,
            },
            body: JSON.stringify({ job_id: jobId, kind: 'refund' }),
          });
        } catch (pushFA) {
          console.error('[stripe-webhook] refund push-to-freeagent failed:', pushFA);
        }
      } else {
        console.error('[stripe-webhook] charge.refunded: could not match job for', charge.id, paymentIntentId);
      }
      return new Response(JSON.stringify({ received: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Handle PaymentIntent succeeded (customer paid in-app via Payment Sheet)
    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      const metadata = paymentIntent.metadata || {};

      // SPT-169 — accept both rebrand strings; see checkout.session.completed above.
      const isOurs =
        (metadata.platform === 'tradepals' || metadata.platform === 'quotepilot') &&
        metadata.type === 'invoice';
      if (!isOurs) {
        return new Response(JSON.stringify({ received: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const jobId = metadata.job_id;
      const electricianId = metadata.electrician_id;
      const amountPence = paymentIntent.amount;

      if (!jobId || !electricianId) {
        console.error('Missing job_id or electrician_id in PI metadata');
        return new Response(JSON.stringify({ received: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      await handlePaymentCompleted(jobId, electricianId, amountPence);
    }

    return new Response(
      JSON.stringify({ received: true }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('stripe-webhook error:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
});
