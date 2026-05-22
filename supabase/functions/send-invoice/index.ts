import Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';
import { enforceRateLimit } from '../_shared/rate-limit.ts';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2024-04-10',
  httpClient: Stripe.createFetchHttpClient(),
});

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // SPT-275 — 10 sends per 60 s per IP. Caps spam-the-customer abuse
  // without throttling a legitimate electrician sending a few invoices
  // in quick succession.
  const rl = await enforceRateLimit(req, supabase, 'send-invoice', 60, 10, corsHeaders);
  if (!rl.ok) return rl.response;

  try {
    const {
      job_id,
      electrician_id,
      amount,
      customer_name: _customer_name,
      customer_email,
      job_summary,
    } = await req.json();

    if (!job_id || !electrician_id || !amount) {
      return new Response(
        JSON.stringify({ error: 'job_id, electrician_id, and amount are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // SPT-187 — Stripe rejects sessions with a malformed customer_email
    // and bubbles a 500 to the client. Coerce invalid → undefined so
    // the session creates regardless and the customer enters their own
    // at checkout.
    const validatedEmail =
      typeof customer_email === 'string' &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer_email.trim())
        ? customer_email.trim()
        : undefined;
    if (customer_email && !validatedEmail) {
      console.warn(
        `[send-invoice] dropping malformed customer_email='${customer_email}' for job ${job_id} — Stripe would reject`,
      );
    }

    const amountPence = Math.round(amount * 100);

    // Get electrician details
    const { data: electrician } = await supabase
      .from('electricians')
      .select('business_name')
      .eq('id', electrician_id)
      .single();

    const businessName = electrician?.business_name || 'TradePals Electrician';

    // SPT-176 — if the user is editing/resending an invoice, the
    // previous Payment Link is still active and accepts payment for
    // the OLD amount. Look it up + deactivate before minting the new
    // one. Idempotent on Stripe side: deactivating an already-inactive
    // link is a no-op.
    const { data: existingJob } = await supabase
      .from('jobs')
      .select('stripe_checkout_session_id, pay_token')
      .eq('id', job_id)
      .maybeSingle();
    const oldLinkId = existingJob?.stripe_checkout_session_id;

    // SPT-310 — mint a stable per-job click-tracking token once. Resends
    // reuse the same token so the redirect URL we put in the email is
    // permanent for that invoice.
    const payToken =
      existingJob?.pay_token ||
      crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    if (oldLinkId && oldLinkId.startsWith('plink_')) {
      try {
        await stripe.paymentLinks.update(oldLinkId, { active: false });
      } catch (err: any) {
        console.warn(
          `[send-invoice] could not deactivate old payment link ${oldLinkId}: ${err?.message || err}`,
        );
      }
    }

    // SPT-170 — switch from Checkout Session to Payment Link so the
    // customer lands on Stripe's hosted "Payment received" confirmation
    // after paying, instead of being redirected to the marketing site
    // (the SPT-167 stop-gap, which felt jarring after a payment).
    //
    // Payment Links don't support inline price_data the way Checkout
    // Sessions do, so we mint a one-shot Product + Price first. They're
    // permanent objects on Stripe's side; that's fine — Stripe's
    // dashboard collapses them by metadata if needed, and we don't
    // re-use them across jobs.
    //
    // restrictions.completed_sessions.limit = 1 → the link self-deactivates
    // after a successful payment, so it can't be paid twice.
    //
    // payment_intent_data.metadata flows job_id + electrician_id onto
    // the eventual PaymentIntent so the stripe-webhook handler resolves
    // the right job. The link's own metadata also propagates to the
    // implicit Checkout Session for the checkout.session.completed
    // event path.

    const product = await stripe.products.create({
      name: `Invoice from ${businessName}`,
      description: job_summary?.slice(0, 200) || 'Electrical work',
      metadata: { job_id, electrician_id, platform: 'tradepals' },
    });

    const price = await stripe.prices.create({
      product: product.id,
      currency: 'gbp',
      unit_amount: amountPence,
    });

    const paymentLink = await stripe.paymentLinks.create({
      line_items: [{ price: price.id, quantity: 1 }],
      after_completion: {
        type: 'hosted_confirmation',
        hosted_confirmation: {
          custom_message:
            `Thank you! Your payment to ${businessName} has been received. ` +
            `You can close this page now — they’ve been notified automatically.`,
        },
      },
      restrictions: {
        completed_sessions: { limit: 1 },
      },
      metadata: {
        job_id,
        electrician_id,
        platform: 'tradepals',
        type: 'invoice',
      },
      payment_intent_data: {
        metadata: {
          job_id,
          electrician_id,
          platform: 'tradepals',
          type: 'invoice',
        },
      },
    });

    const paymentUrl = paymentLink.url;
    const stripeCheckoutUrl = paymentLink.url;

    // SPT-76 — session creation != sent. Persist Stripe ids + URL so the
    // client can retry / copy the link without regenerating, but DON'T write
    // invoice_amount or flip payment_status yet. invoice_amount is set by
    // sendJobInvoice() only AFTER the composer confirms the user actually
    // tapped Send. SPT-170: stripe_checkout_session_id is now the
    // payment_link id since there's no longer a checkout session created
    // up-front (one is minted lazily when the customer opens the link).
    // SPT-170 — Payment Links don't materialise a Checkout Session or
    // PaymentIntent until the customer opens the link, so PI columns
    // stay null. stripe-webhook's checkout.session.completed handler
    // backfills stripe_payment_intent_id when the customer actually
    // pays. SPT-176 — stripe_checkout_session_id stores the
    // PaymentLink id so a later resend can deactivate this one.
    const { error: dbError } = await supabase
      .from('jobs')
      .update({
        payment_intent_id: null,
        payment_url: paymentUrl,
        stripe_payment_intent_id: null,
        stripe_checkout_session_id: paymentLink.id,
        invoice_total_pence: amountPence,
        // SPT-310 — token only changes if it was previously unset.
        pay_token: payToken,
      })
      .eq('id', job_id);

    if (dbError) {
      console.error('DB update error:', dbError);
    }

    // SPT-310 — build the customer-facing redirect URL. Defaults to the
    // Supabase functions URL; override via PAY_REDIRECT_BASE_URL env to
    // point at the branded tradepals.co/pay path once the web rewrite is
    // in place. Email + SMS bodies use redirectUrl, not paymentUrl, so
    // every click lands at pay-redirect and gets logged.
    const redirectBase =
      Deno.env.get('PAY_REDIRECT_BASE_URL') ??
      `${supabaseUrl}/functions/v1/pay-redirect`;
    const redirectUrl = `${redirectBase}?token=${payToken}`;

    return new Response(
      JSON.stringify({
        success: true,
        sessionId: paymentLink.id,
        paymentUrl,
        stripeCheckoutUrl,
        redirectUrl,
        payToken,
        invoiceAmount: amount,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('send-invoice error:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
