import Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2024-04-10',
  httpClient: Stripe.createFetchHttpClient(),
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

/**
 * Commission tiers — 5% to 15% based on invoice/payment amount.
 * Larger jobs get lower commission rates.
 */
function calculateCommission(amountPence: number): {
  rate: number;
  amount: number;
} {
  let rate: number;
  if (amountPence >= 200000) {
    // Over £2,000
    rate = 0.05;
  } else if (amountPence >= 100000) {
    // £1,000 – £2,000
    rate = 0.07;
  } else if (amountPence >= 50000) {
    // £500 – £1,000
    rate = 0.10;
  } else if (amountPence >= 20000) {
    // £200 – £500
    rate = 0.12;
  } else {
    // Under £200
    rate = 0.15;
  }

  return {
    rate,
    amount: Math.round(amountPence * rate),
  };
}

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

    // Charge immediately — no manual capture.
    const paymentIntent = await stripe.paymentIntents.create({
      amount, // in pence
      currency,
      metadata: {
        job_id,
        electrician_id,
        platform: 'quotepilot',
      },
    });

    // Calculate commission so the client can store it on the job
    const { rate, amount: commissionPence } = calculateCommission(amount);

    return new Response(
      JSON.stringify({
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        commissionAmount: commissionPence / 100, // in pounds
        commissionRate: rate,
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
