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
 * Commission tiers — scales with job size.
 * Calculated on the deposit amount in pence.
 */
function calculateCommission(amountPence: number): {
  rate: number;
  amount: number;
} {
  let rate: number;
  if (amountPence < 20000) {
    // Under £200
    rate = 0.1;
  } else if (amountPence < 50000) {
    // £200 – £500
    rate = 0.08;
  } else if (amountPence < 100000) {
    // £500 – £1,000
    rate = 0.06;
  } else {
    // Over £1,000
    rate = 0.05;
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
