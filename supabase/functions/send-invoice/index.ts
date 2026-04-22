import Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2024-04-10',
  httpClient: Stripe.createFetchHttpClient(),
});

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

// SPT-86 — append a lifecycle event to job_events. Fire-and-forget.
async function writeJobEvent(args: {
  jobId: string;
  type: string;
  title: string;
  body?: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    const { error } = await supabase.from('job_events').insert({
      job_id: args.jobId,
      type: args.type,
      title: args.title,
      body: args.body ?? null,
      metadata: args.metadata ?? {},
    });
    if (error) console.error('[job_events] insert failed:', error.message);
  } catch (e) {
    console.error('[job_events] write threw:', e);
  }
}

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
      customer_name,
      customer_email,
      job_summary,
    } = await req.json();

    if (!job_id || !electrician_id || !amount) {
      return new Response(
        JSON.stringify({ error: 'job_id, electrician_id, and amount are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const amountPence = Math.round(amount * 100);

    // Get electrician details
    const { data: electrician } = await supabase
      .from('electricians')
      .select('business_name')
      .eq('id', electrician_id)
      .single();

    const businessName = electrician?.business_name || 'QuotePilot Electrician';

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
        platform: 'quotepilot',
        type: 'invoice',
      },
      customer_email: customer_email || undefined,
      success_url: `https://quotepilot.com/payment-success?job=${job_id}`,
      cancel_url: `https://quotepilot.com/payment-cancelled?job=${job_id}`,
    });

    const paymentUrl = session.url;

    // Update the job record. SPT-79: also record the Stripe intent + session
    // ids so the webhook can look the job up by either, and stash the raw
    // invoice total in pence so the settlement maths never drifts.
    const { error: dbError } = await supabase
      .from('jobs')
      .update({
        payment_status: 'invoiced',
        invoice_amount: amount,
        invoice_sent_at: new Date().toISOString(),
        invoice_status: 'sent',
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

    // SPT-86 — timeline event
    await writeJobEvent({
      jobId: job_id,
      type: 'invoice_sent',
      title: 'Invoice sent',
      body: customer_email
        ? `£${amount.toLocaleString()} · sent to ${customer_email}`
        : `£${amount.toLocaleString()} invoice dispatched`,
      metadata: {
        amount_pence: amountPence,
        channel: customer_email ? 'email' : 'push',
        stripe_checkout_session_id: session.id,
      },
    });

    // Send push notification to customer if they have the app
    const { data: jobData } = await supabase
      .from('jobs')
      .select('customer_push_token')
      .eq('id', job_id)
      .single();

    if (jobData?.customer_push_token) {
      try {
        await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: jobData.customer_push_token,
            title: `Invoice from ${businessName}`,
            body: `\u00A3${amount.toLocaleString()} for ${job_summary?.slice(0, 60) || 'electrical work'}. Tap to view and pay.`,
            data: { jobId: job_id, type: 'invoice', screen: 'CustomerInvoice' },
            sound: 'default',
          }),
        });
      } catch (pushErr) {
        console.error('Customer push notification error:', pushErr);
      }
    }

    // Notify electrician
    const { data: elecTokens } = await supabase
      .from('push_tokens')
      .select('expo_push_token')
      .eq('electrician_id', electrician_id);

    if (elecTokens && elecTokens.length > 0) {
      try {
        await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            elecTokens.map((t: { expo_push_token: string }) => ({
              to: t.expo_push_token,
              title: 'Invoice Sent',
              body: `Invoice for \u00A3${amount.toLocaleString()} sent to ${customer_name || 'customer'}`,
              data: { jobId: job_id, type: 'invoice_sent' },
            })),
          ),
        });
      } catch (pushErr) {
        console.error('Electrician push error:', pushErr);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        sessionId: session.id,
        paymentUrl,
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
