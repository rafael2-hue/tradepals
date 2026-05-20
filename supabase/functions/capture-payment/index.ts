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
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

/**
 * Commission tiers — 5% to 15% based on payment amount.
 * Larger jobs get lower commission rates.
 */
function calculateCommission(depositAmount: number): {
  rate: number;
  amount: number;
} {
  let rate: number;
  if (depositAmount >= 200000) {
    // Over £2,000
    rate = 0.05;
  } else if (depositAmount >= 100000) {
    // £1,000 – £2,000
    rate = 0.07;
  } else if (depositAmount >= 50000) {
    // £500 – £1,000
    rate = 0.10;
  } else if (depositAmount >= 20000) {
    // £200 – £500
    rate = 0.12;
  } else {
    // Under £200
    rate = 0.15;
  }

  return {
    rate,
    amount: Math.round(depositAmount * rate),
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { payment_intent_id, job_id } = await req.json();

    if (!payment_intent_id || !job_id) {
      return new Response(
        JSON.stringify({ error: 'payment_intent_id and job_id are required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    // Retrieve the PaymentIntent to check its status
    const paymentIntent = await stripe.paymentIntents.retrieve(
      payment_intent_id,
    );

    if (paymentIntent.status !== 'requires_capture') {
      return new Response(
        JSON.stringify({
          error: `Payment cannot be captured. Current status: ${paymentIntent.status}`,
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    // Calculate commission (amounts are in pence)
    const { rate, amount: commissionPence } = calculateCommission(
      paymentIntent.amount,
    );

    // Capture the full authorized amount
    const captured = await stripe.paymentIntents.capture(payment_intent_id);

    // Update the job record in Supabase
    const { error: dbError } = await supabase
      .from('jobs')
      .update({
        payment_status: 'released',
        completed_at: new Date().toISOString(),
        commission_amount: commissionPence / 100, // store in pounds
        commission_rate: rate,
      })
      .eq('id', job_id);

    if (dbError) {
      console.error('DB update error:', dbError);
    }

    return new Response(
      JSON.stringify({
        captured: true,
        amountCaptured: captured.amount / 100,
        commissionAmount: commissionPence / 100,
        commissionRate: rate,
        electricianPayout: (captured.amount - commissionPence) / 100,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  } catch (err: any) {
    console.error('capture-payment error:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }
});
