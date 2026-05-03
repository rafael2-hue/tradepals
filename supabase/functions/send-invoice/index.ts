import Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2024-04-10',
  httpClient: Stripe.createFetchHttpClient(),
});

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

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

    // SPT-187 — Stripe Checkout rejects sessions with a malformed
    // customer_email and bubbles a 500 to the client (3-retry then
    // generic 'non-2xx' alert). Coerce invalid → undefined so the
    // session creates regardless and the customer enters their own
    // email at checkout. Empty / null already falls through cleanly.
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

    // Create a Stripe Checkout Session with a payment link the customer can click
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
              description: job_summary?.slice(0, 200) || 'Electrical work',
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        job_id,
        electrician_id,
        platform: 'tradepals',
        type: 'invoice',
      },
      customer_email: validatedEmail,
      // SPT-167 — tradepals.co is on GoDaddy parking, not the Vercel
      // marketing app, so /pay/<id>/done returned 404 to customers
      // landing post-payment. Point success/cancel at a known-working
      // URL on the Vercel deploy until DNS lands. Stripe shows its own
      // "Payment received" confirmation before redirecting.
      success_url: 'https://sitepilot-prjt.vercel.app/',
      cancel_url: 'https://sitepilot-prjt.vercel.app/',
    });

    // SPT-167 — drop the SPT-124 wrapper. Customers receive the raw
    // Stripe Checkout URL. Sessions expire after 24h; if a link goes
    // stale the electrician resends from JobDetail, which mints a
    // fresh session. `stripeCheckoutUrl` is kept as a separate field
    // for backwards-compat with callers that read it; both fields
    // point at the same Stripe URL now.
    const stripeCheckoutUrl = session.url;
    const paymentUrl = session.url;

    // SPT-76 — session creation != sent. Persist Stripe ids + URL so the
    // client can retry / copy the link without regenerating, but DON'T write
    // invoice_amount or flip payment_status yet. invoice_amount is the field
    // every "sent-looking" UI surface keys off (hero price, Payment section,
    // download buttons) — it's set by sendJobInvoice() only AFTER the
    // composer confirms the user actually tapped Send. invoice_total_pence
    // is kept because it's an internal Stripe-bookkeeping field not shown
    // to the user.
    const { error: dbError } = await supabase
      .from('jobs')
      .update({
        payment_intent_id: session.payment_intent as string || session.id,
        payment_url: paymentUrl,
        stripe_payment_intent_id: session.payment_intent as string ?? null,
        stripe_checkout_session_id: session.id,
        invoice_total_pence: amountPence,
      })
      .eq('id', job_id);

    if (dbError) {
      console.error('DB update error:', dbError);
    }

    return new Response(
      JSON.stringify({
        success: true,
        sessionId: session.id,
        paymentUrl,
        stripeCheckoutUrl,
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
