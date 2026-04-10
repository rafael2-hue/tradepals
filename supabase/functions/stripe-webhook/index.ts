import Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2024-04-10',
  httpClient: Stripe.createFetchHttpClient(),
});

const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET')!;

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

/**
 * Commission tiers — 5% to 15% based on invoice amount in pence.
 * Larger jobs get lower commission rates.
 */
function calculateCommission(amountPence: number): {
  rate: number;
  amount: number;
} {
  let rate: number;
  if (amountPence >= 200000) {
    rate = 0.05; // Over £2,000
  } else if (amountPence >= 100000) {
    rate = 0.07; // £1,000 – £2,000
  } else if (amountPence >= 50000) {
    rate = 0.10; // £500 – £1,000
  } else if (amountPence >= 20000) {
    rate = 0.12; // £200 – £500
  } else {
    rate = 0.15; // Under £200
  }

  return {
    rate,
    amount: Math.round(amountPence * rate),
  };
}

/**
 * Mark a job as paid, calculate commission, and notify both parties.
 */
async function handlePaymentCompleted(
  jobId: string,
  electricianId: string,
  amountPence: number,
) {
  const { rate, amount: commissionPence } = calculateCommission(amountPence);
  const amountPounds = amountPence / 100;
  const commissionPounds = commissionPence / 100;

  // Update the job record
  const { error: dbError } = await supabase
    .from('jobs')
    .update({
      payment_status: 'paid',
      invoice_status: 'paid',
      invoice_paid_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
      commission_amount: commissionPounds,
      commission_rate: rate,
    })
    .eq('id', jobId);

  if (dbError) {
    console.error('DB update error:', dbError);
    throw new Error(`Failed to update job: ${dbError.message}`);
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
            body: `\u00A3${amountPounds.toLocaleString()} received. Your payout: \u00A3${(amountPounds - commissionPounds).toLocaleString()}`,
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

    // Verify webhook signature
    let event: Stripe.Event;
    try {
      event = await stripe.webhooks.constructEventAsync(
        body,
        signature,
        webhookSecret,
      );
    } catch (err: any) {
      console.error('Webhook signature verification failed:', err.message);
      return new Response(
        JSON.stringify({ error: 'Invalid signature' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    // Handle Checkout Session completed (customer paid via external link)
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const metadata = session.metadata || {};

      if (metadata.platform !== 'quotepilot' || metadata.type !== 'invoice') {
        // Not our invoice — ignore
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

      await handlePaymentCompleted(jobId, electricianId, amountPence);
    }

    // Handle PaymentIntent succeeded (customer paid in-app via Payment Sheet)
    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      const metadata = paymentIntent.metadata || {};

      if (metadata.platform !== 'quotepilot' || metadata.type !== 'invoice') {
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
