import Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2024-04-10',
  httpClient: Stripe.createFetchHttpClient(),
});

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

/**
 * Creates a Stripe PaymentIntent for in-app invoice payment.
 * Used by CustomerInvoiceScreen to power the Stripe Payment Sheet
 * (Apple Pay, Google Pay, card). The actual payment confirmation
 * and commission calculation happen in the stripe-webhook function.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { amount, currency = 'gbp', job_id, electrician_id } =
      await req.json();

    if (!amount || amount < 50) {
      return new Response(
        JSON.stringify({ error: 'Amount must be at least 50 pence' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount, // in pence
      currency,
      // SPT-157 — automatic_payment_methods lets Stripe surface every
      // payment method enabled in the dashboard (card, Apple Pay,
      // Google Pay, Link, Klarna, etc.) without us hand-listing each.
      // Default behaviour without this is card-only, which was why
      // some customer payment flows weren't presenting card input
      // alongside Apple Pay / Google Pay.
      automatic_payment_methods: { enabled: true },
      metadata: {
        job_id,
        electrician_id,
        platform: 'quotepilot',
        type: 'invoice',
      },
    });

    return new Response(
      JSON.stringify({
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  } catch (err: any) {
    console.error('create-payment-intent error:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }
});
