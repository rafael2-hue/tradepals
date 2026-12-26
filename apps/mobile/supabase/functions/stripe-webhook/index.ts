import Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';
import { sendEmail, shell } from '../_shared/email.ts';
import {
  feeCharged,
  feePence,
  referralForJob,
  referralCutPence,
} from '../_shared/fees.ts';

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
 * Mark a job as paid, calculate commission, and notify both parties.
 *
 * SPT-41 — if the job was referred, we also record the referrer cut on the
 * referrals row (status='paid', payout_amount=<cut in pounds>) and ping the
 * original referrer. The referrer cut is computed from the original invoice
 * amount (not the post-platform-commission remainder), so on a GBP 500 job
 * with 10% platform + 10% referrer the electrician keeps GBP 400.
 *
 * WEB-324/WEB-305 — `destination` is true when the payment was captured as a
 * Stripe destination charge (`metadata.payment_model === 'destination'`). For
 * those, the customer's money settled straight in the electrician's connected
 * account at capture time (gross − application fee, where the fee carries the
 * platform's 3.9% AND any referrer cut), so their share is ALREADY paid and we
 * stamp payout_at + the automatic transfer id so `issue-payouts` /
 * `request-payout` (which filter payout_at IS NULL) can never double-pay them.
 * `paymentIntentId` lets us fetch that automatic transfer id + the actual fee.
 * Legacy (non-destination) charges keep the old holding-then-disburse
 * behaviour so pre-WEB-305 balances still drain.
 */
async function handlePaymentCompleted(
  jobId: string,
  electricianId: string,
  amountPence: number,
  destination: boolean,
  paymentIntentId: string | null,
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
    .select('payment_status, paid_at, invoice_amount')
    .eq('id', jobId)
    .maybeSingle();
  if (existing?.payment_status === 'paid') {
    console.log(
      `[stripe-webhook] handlePaymentCompleted skipping duplicate for job ${jobId} ` +
        `(already paid at ${existing.paid_at})`,
    );
    return;
  }

  // WEB-275 — cross-check the Stripe-paid amount against the job's invoice_amount
  // (the figure the electrician is shown). After the send-invoice amount-lock these
  // should match; a mismatch means a tampered/forged link → flag loudly for review.
  // Commission, payouts and the backfilled invoice_amount all derive from this one
  // amount (amountPence), so there's no penny divergence between them.
  const jobInvoicePence =
    existing?.invoice_amount != null ? Math.round(Number(existing.invoice_amount) * 100) : null;
  if (jobInvoicePence != null && Math.abs(jobInvoicePence - amountPence) > 1) {
    console.error(
      `[stripe-webhook] AMOUNT MISMATCH for job ${jobId}: Stripe paid ${amountPence}p but ` +
        `invoice_amount on file is ${jobInvoicePence}p — settling on the amount actually paid; ` +
        `review for tampering.`,
    );
  }

  const amountPounds = amountPence / 100;

  // Look up any referral row tied to this job so we can compute the
  // referrer payout in the same transaction/flow. WEB-305 — same helper +
  // rules the charge-creation sites use, so the ledger written here matches
  // the application fee that was actually collected.
  const referral = await referralForJob(supabase, jobId);

  // SPT-79: settlement breakdown stored in pence to avoid float drift.
  // SPT-252: the prior 3-day dispute-window hold was removed — electricians
  // need access to their funds straight away regardless of whether the
  // customer paid via Stripe Checkout (hosted page) or in-app Payment
  // Sheet. payout_eligible_at = paid_at so the next `issue-payouts`
  // cron sweep picks the transfer up immediately. Dispute risk shifts
  // from app-side hold to Stripe Connect's own reserve / claw-back
  // mechanism (which already operates downstream of our transfer).
  const nowIso = new Date().toISOString();
  const referrerPayoutPence = referralCutPence(referral, amountPence);
  const referrerPayoutPounds = referrerPayoutPence / 100;
  const payoutEligibleAt = nowIso;

  // WEB-324/WEB-305 — for destination charges the electrician was already paid
  // by Stripe via the automatic transfer at capture time. Grab that transfer id
  // (charge.transfer) so a later refund can reverse it, plus the application
  // fee that was ACTUALLY collected (fee + referral cut frozen at
  // charge-creation time) so the ledger records what the electrician really
  // received even if the referral changed between mint and payment. If the
  // retrieve fails we still stamp payout_at below (never double-pay) and fall
  // back to recomputing the fee.
  let destinationTransferId: string | null = null;
  let actualApplicationFeePence: number | null = null;
  if (destination && paymentIntentId) {
    try {
      const pi = await stripe.paymentIntents.retrieve(paymentIntentId, {
        expand: ['latest_charge'],
      });
      const latestCharge = pi.latest_charge as Stripe.Charge | null;
      const transfer = latestCharge?.transfer ?? null;
      destinationTransferId =
        (typeof transfer === 'string' ? transfer : transfer?.id) ?? null;
      actualApplicationFeePence =
        typeof latestCharge?.application_fee_amount === 'number'
          ? latestCharge.application_fee_amount
          : null;
    } catch (e) {
      console.warn(
        `[stripe-webhook] could not retrieve destination transfer/fee for PI ` +
          `${paymentIntentId} on job ${jobId}: ${(e as Error).message}`,
      );
    }
  }

  // The fee this payment was created with (it may predate a fee change), for the ledger.
  const fee = feeCharged(amountPence, actualApplicationFeePence, referrerPayoutPence);
  const rate = fee.rate;
  const commissionPence = feePence(amountPence, fee);
  const commissionPounds = commissionPence / 100;

  // WEB-305 — destination charges: the application fee collected at creation
  // time carries BOTH the platform's 3.9% and the referrer's cut, so the
  // electrician automatically received gross − fee − cut. Prefer the fee Stripe
  // actually collected (accurate even if a referral appeared/was cancelled
  // between link-mint and payment); fall back to recomputing. Legacy
  // (holding-model) charges land in the platform balance and deduct fee + cut
  // from the electrician's share before `issue-payouts` disburses it — the
  // same arithmetic, just settled later.
  const electricianPayoutPence = destination
    ? amountPence - (actualApplicationFeePence ?? commissionPence + referrerPayoutPence)
    : amountPence - commissionPence - referrerPayoutPence;
  const electricianPayoutPounds = electricianPayoutPence / 100;
  if (
    destination &&
    actualApplicationFeePence != null &&
    actualApplicationFeePence !== commissionPence + referrerPayoutPence
  ) {
    // A referral was created or cancelled between charge creation and payment —
    // the collected fee doesn't match today's books. The referrer sweep still
    // pays from the referrals row, so the platform absorbs the difference.
    console.warn(
      `[stripe-webhook] WEB-305 fee drift on job ${jobId}: collected ` +
        `${actualApplicationFeePence}p but fee+referral now computes ` +
        `${commissionPence + referrerPayoutPence}p — platform absorbs the difference.`,
    );
  }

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
      // WEB-324/WEB-305 — a destination charge already settled the electrician's
      // share to their bank. Stamp payout_at (the double-pay guard: issue-payouts
      // and list_eligible_payouts both filter payout_at IS NULL) and record
      // Stripe's automatic transfer id for refund reversals. If the transfer id
      // couldn't be retrieved, stamp the 'direct' sentinel instead of null so
      // the row is still unambiguously marked as settled-direct. Set in the same
      // atomic UPDATE as electrician_payout_pence, so there is no window where
      // the row is sweepable. Legacy charges leave both null so the
      // holding-model disbursement path still drains old balances.
      ...(destination
        ? {
            payout_at: nowIso,
            payout_stripe_transfer_id: destinationTransferId ?? 'direct',
          }
        : {}),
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
    // WEB-324 — destination charges land in the electrician's bank directly, so
    // say so instead of implying a later payout.
    body: destination
      ? `${formatGBP(amountPence)} paid · ${formatGBP(electricianPayoutPence)} paid directly to your account`
      : `${formatGBP(amountPence)} paid · ${formatGBP(electricianPayoutPence)} payout after TradePals fees`,
    metadata: {
      amount_pence: amountPence,
      commission_pence: commissionPence,
      electrician_payout_pence: electricianPayoutPence,
      referrer_payout_pence: referrerPayoutPence,
      payment_model: destination ? 'destination' : 'legacy',
    },
    occurredAt: nowIso,
  });

  // SPT-41 — mark referral paid + record the payout. No disbursement here;
  // the referrer's earnings accrue in the ledger and `issue-payouts` /
  // `request-payout` sweep them later — under WEB-305 that sweep is funded by
  // the referral cut we collected inside the destination charge's application
  // fee. Cancelled referrals earn nothing (they also collected no cut).
  if (referral && referral.status !== 'paid' && referral.status !== 'cancelled') {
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

    // WEB-286 — email the referrer their earnings too (push alone misses anyone without
    // the app). Fire-and-forget.
    try {
      const { data: refElec } = await supabase
        .from('electricians')
        .select('email, contact_name')
        .eq('id', referral.referrer_id)
        .maybeSingle();
      if (refElec?.email) {
        await sendEmail({
          to: refElec.email,
          tag: 'stripe-webhook:referral-earnings',
          subject: `You earned ${formatGBP(referrerPayoutPence)} from a referral`,
          html: shell(`
            <h1 style="font-size:22px;font-weight:700;margin:0 0 8px;">Your lead converted 🎉</h1>
            <p style="font-size:16px;color:#525252;line-height:24px;margin:0 0 16px;">
              ${refElec.contact_name ? refElec.contact_name + ', a' : 'A'} lead you passed on was just paid — you earned
              <strong>${formatGBP(referrerPayoutPence)}</strong>.
            </p>
            <p style="font-size:14px;color:#525252;line-height:22px;margin:0;">
              It's been added to your referral earnings. Thanks for growing the TradePals network.
            </p>
          `),
        });
      }
    } catch (e) {
      console.warn('[stripe-webhook] referral earnings email failed:', (e as Error).message);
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
    .select('customer_push_token, customer_email, quote')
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

  // WEB-286 \u2014 send the CUSTOMER a branded payment receipt. The push above only reaches
  // app users; a customer who paid via the web link gets nothing. Reply-To is the
  // electrician so questions reach the tradesman, not support. Fire-and-forget.
  try {
    const quote = (jobData?.quote ?? {}) as Record<string, unknown>;
    const customerEmail =
      (jobData?.customer_email as string | null) ?? (quote.customer_email as string | null) ?? null;
    if (customerEmail) {
      const { data: elec } = await supabase
        .from('electricians')
        .select('business_name, contact_name, email, phone')
        .eq('id', electricianId)
        .maybeSingle();
      const bn = elec?.business_name || elec?.contact_name || 'your electrician';
      const summary = (quote.job_summary as string) || 'Electrical work';
      const dateStr = new Date(nowIso).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      const contactBits = [elec?.email, elec?.phone].filter(Boolean).join(' \u00B7 ');
      await sendEmail({
        to: customerEmail,
        replyTo: elec?.email || undefined,
        tag: 'stripe-webhook:receipt',
        subject: `Payment received \u2014 ${bn}`,
        html: shell(`
          <h1 style="font-size:22px;font-weight:700;margin:0 0 8px;">Payment received</h1>
          <p style="font-size:16px;color:#525252;line-height:24px;margin:0 0 20px;">
            Thanks \u2014 your payment to <strong>${bn}</strong> has gone through. Here's your receipt.
          </p>
          <table style="width:100%;border-collapse:collapse;background:#F2F2F7;border-radius:12px;">
            <tr><td style="padding:16px 20px 8px;font-size:14px;color:#3A3A3C;">Amount paid</td><td style="padding:16px 20px 8px;font-size:14px;text-align:right;font-weight:700;color:#0D0D0D;">${formatGBP(amountPence)}</td></tr>
            <tr><td style="padding:0 20px 8px;font-size:14px;color:#3A3A3C;">Date</td><td style="padding:0 20px 8px;font-size:14px;text-align:right;color:#3A3A3C;">${dateStr}</td></tr>
            <tr><td colspan="2" style="padding:0 20px 16px;font-size:14px;color:#3A3A3C;line-height:20px;">${summary}</td></tr>
          </table>
          ${contactBits ? `<p style="font-size:13px;color:#8E8E93;margin:20px 0 0;line-height:20px;">Questions about this job? Contact ${bn} at ${contactBits}.</p>` : ''}
        `),
      });
    }
  } catch (e) {
    console.warn('[stripe-webhook] customer receipt email failed:', (e as Error).message);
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

      // WEB-324 — send-invoice / mint-payment-link stamp payment_model on the
      // session metadata for destination charges.
      const destination = metadata.payment_model === 'destination';
      await handlePaymentCompleted(jobId, electricianId, amountPence, destination, paymentIntentId);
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

        // SPT-85 — before updating DB state, look up the transfers tied to
        // this job (electrician payout + referrer payout) so we can attempt
        // to reverse them. Legacy holding-model jobs may have nothing to
        // reverse (pre-payout refund = clean); destination charges (WEB-305)
        // always settled the electrician at capture, so those always need
        // the automatic transfer reversed + the application fee refunded.
        const { data: jobRow } = await supabase
          .from('jobs')
          .select('payout_stripe_transfer_id, electrician_payout_pence, referrer_fee_pence')
          .eq('id', jobId)
          .maybeSingle();
        const { data: refRows } = await supabase
          .from('referrals')
          .select('id, payout_stripe_transfer_id')
          .eq('job_id', jobId);

        // WEB-275 — a PARTIAL refund must reverse only the refunded PROPORTION of each
        // payout transfer, not the whole thing. The old createReversal(id, {}) reversed
        // the FULL transfer regardless, driving the electrician's balance negative on a
        // partial refund. A full refund still does a full reversal (amount = null).
        const chargeTotal = charge.amount ?? 0;
        const refundedTotal = charge.amount_refunded ?? 0;
        const isFullRefund = chargeTotal === 0 || refundedTotal >= chargeTotal;
        const proportion = chargeTotal > 0 ? refundedTotal / chargeTotal : 1;
        const reversalShare = (transferPence: number | null): number | null => {
          if (isFullRefund || transferPence == null) return null; // null → full reversal
          return Math.min(transferPence, Math.round(transferPence * proportion));
        };

        type ReversalAttempt = { transferId: string; kind: string; ok: boolean; error?: string };
        const attempts: ReversalAttempt[] = [];

        async function attemptReversal(transferId: string, kind: string, amountPence: number | null) {
          try {
            const params = amountPence != null && amountPence > 0 ? { amount: amountPence } : {};
            await stripe.transfers.createReversal(transferId, params);
            attempts.push({ transferId, kind, ok: true });
          } catch (e: any) {
            attempts.push({ transferId, kind, ok: false, error: e?.message ?? 'unknown' });
          }
        }

        // WEB-305 — destination charges refund very differently from the legacy
        // holding-model charges. Detect structurally: destination charges carry
        // transfer_data on the charge itself; legacy charges never do.
        const isDestinationCharge = !!charge.transfer_data;

        if (isDestinationCharge) {
          // ── Destination charge (WEB-305) ────────────────────────────────
          // Stripe transferred the FULL charge amount to the connected account
          // and pulled our application fee (platform 3.9% + referral cut) back
          // out of it. A refund issued without reverse_transfer /
          // refund_application_fee (e.g. from the Stripe dashboard) leaves the
          // electrician holding the money and the platform covering the
          // refund. Compensate here:
          //   1. reverse the automatic transfer proportionally to the refund;
          //   2. refund the application fee proportionally back to the
          //      connected account — REQUIRED alongside (1): the reversal
          //      pulls back the full gross share while the electrician only
          //      netted gross − fee, so skipping this would debit them the
          //      fee on top of the refund;
          //   3. referral clawback below (shared with the legacy path) — the
          //      cut we collected in the fee goes back to the platform if the
          //      sweep already paid the referrer.
          // Deltas are computed against Stripe's live amount_reversed /
          // amount_refunded, so a refund that already carried the flags — or
          // a duplicate webhook delivery — becomes a 0-delta no-op.
          const autoTransferId =
            (typeof charge.transfer === 'string' ? charge.transfer : charge.transfer?.id) ??
            (typeof jobRow?.payout_stripe_transfer_id === 'string' &&
            jobRow.payout_stripe_transfer_id.startsWith('tr_')
              ? jobRow.payout_stripe_transfer_id
              : null);

          let transferSquared = false; // reversal at target (done now or already)
          if (autoTransferId) {
            try {
              const tr = await stripe.transfers.retrieve(autoTransferId);
              const targetReversal = isFullRefund
                ? tr.amount
                : Math.min(tr.amount, Math.round(tr.amount * proportion));
              const delta = targetReversal - (tr.amount_reversed ?? 0);
              if (delta > 0) {
                await stripe.transfers.createReversal(autoTransferId, { amount: delta });
                attempts.push({ transferId: autoTransferId, kind: 'destination_auto_transfer', ok: true });
              }
              transferSquared = true;
            } catch (e: any) {
              attempts.push({
                transferId: autoTransferId,
                kind: 'destination_auto_transfer',
                ok: false,
                error: e?.message ?? 'unknown',
              });
            }
          } else {
            attempts.push({
              transferId: 'unknown',
              kind: 'destination_auto_transfer',
              ok: false,
              error: 'no automatic transfer id on charge or jobs row',
            });
          }

          // Only square the fee once the transfer side is squared — refunding
          // the fee while the electrician still holds the gross would hand
          // them the fee twice.
          const appFeeId =
            typeof charge.application_fee === 'string'
              ? charge.application_fee
              : charge.application_fee?.id ?? null;
          if (transferSquared && appFeeId) {
            try {
              const fee = await stripe.applicationFees.retrieve(appFeeId);
              const targetFeeRefund = isFullRefund
                ? fee.amount
                : Math.min(fee.amount, Math.round(fee.amount * proportion));
              const feeDelta = targetFeeRefund - (fee.amount_refunded ?? 0);
              if (feeDelta > 0) {
                await stripe.applicationFees.createRefund(appFeeId, { amount: feeDelta });
                attempts.push({ transferId: appFeeId, kind: 'application_fee_refund', ok: true });
              }
            } catch (e: any) {
              attempts.push({
                transferId: appFeeId,
                kind: 'application_fee_refund',
                ok: false,
                error: e?.message ?? 'unknown',
              });
            }
          } else if (transferSquared && !appFeeId) {
            attempts.push({
              transferId: 'unknown',
              kind: 'application_fee_refund',
              ok: false,
              error: 'no application_fee on charge',
            });
          }
        } else if (
          typeof jobRow?.payout_stripe_transfer_id === 'string' &&
          jobRow.payout_stripe_transfer_id.startsWith('tr_')
        ) {
          // ── Legacy holding-model charge (SPT-85 / WEB-275, unchanged) ────
          // The payout was a separate transfer issued by issue-payouts /
          // request-payout; reverse it proportionally.
          const elecPence = jobRow.electrician_payout_pence != null ? Number(jobRow.electrician_payout_pence) : null;
          await attemptReversal(jobRow.payout_stripe_transfer_id, 'electrician_payout', reversalShare(elecPence));
        }

        // Referral clawback — both models. If the referral sweep already paid
        // the referrer (payout_stripe_transfer_id set), reverse that transfer
        // proportionally; if it hasn't, the status='cancelled' update below
        // stops it from ever being swept.
        for (const r of refRows ?? []) {
          if (r.payout_stripe_transfer_id) {
            const refPence = jobRow?.referrer_fee_pence != null ? Number(jobRow.referrer_fee_pence) : null;
            await attemptReversal(r.payout_stripe_transfer_id, 'referrer_payout', reversalShare(refPence));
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

      // WEB-324 — create-payment-intent / the Payment Link's payment_intent_data
      // stamp payment_model on the PI metadata for destination charges.
      const destination = metadata.payment_model === 'destination';
      await handlePaymentCompleted(jobId, electricianId, amountPence, destination, paymentIntent.id);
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
