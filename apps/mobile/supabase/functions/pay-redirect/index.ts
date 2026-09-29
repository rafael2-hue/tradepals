import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

// SPT-310 — customer-facing redirect that logs a click event before
// 302-ing to the real Stripe Checkout URL.
//
// Flow:
//   1. Customer taps a tradepals.co/pay/<token> link in their email or SMS
//   2. (External proxy rewrites that to /functions/v1/pay-redirect?token=<X>)
//   3. We look up the job by token
//   4. Append an 'invoice_link_clicked' event to job_events
//   5. 302 to jobs.payment_url (the actual Stripe Checkout URL)
//
// If the token is invalid, expired (payment_url cleared), or the job has
// already been paid, render a small friendly HTML page instead of 302-ing.

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

function htmlPage(title: string, body: string, status = 200): Response {
  const html = `<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 48px 24px; max-width: 480px; margin: 0 auto; color: #0D0D0D; line-height: 1.5; }
  h1 { font-size: 22px; font-weight: 600; margin: 0 0 12px; }
  p { font-size: 16px; color: #555; margin: 0 0 8px; }
  .footer { margin-top: 32px; font-size: 13px; color: #999; }
</style>
</head><body>
${body}
<p class="footer">TradePals</p>
</body></html>`;
  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const token = url.searchParams.get('token');

  if (!token) {
    return htmlPage(
      'Invalid link',
      '<h1>Invalid link</h1><p>This payment link is missing required information. Please contact your electrician for a fresh link.</p>',
      400,
    );
  }

  const { data: job, error } = await supabase
    .from('jobs')
    .select('id, payment_url, payment_status, electrician_id')
    .eq('pay_token', token)
    .maybeSingle();

  if (error || !job) {
    console.warn(`[pay-redirect] token not found: ${token.slice(0, 8)}…`);
    return htmlPage(
      'Link expired',
      '<h1>Link expired</h1><p>This payment link is no longer valid. Please ask your electrician to send a fresh invoice.</p>',
      404,
    );
  }

  if (!job.payment_url) {
    return htmlPage(
      'Payment not ready',
      '<h1>Payment not ready</h1><p>This invoice doesn\'t have an active payment link yet. Please ask your electrician to resend.</p>',
      404,
    );
  }

  if (job.payment_status === 'paid') {
    return htmlPage(
      'Already paid',
      '<h1>Thanks — this invoice is already paid</h1><p>No further action needed.</p>',
    );
  }

  // Append the click event. Best-effort — we never want a logging failure
  // to block the actual redirect that the customer is here for.
  try {
    await supabase.from('job_events').insert({
      job_id: job.id,
      type: 'invoice_link_clicked',
      title: 'Customer opened the payment link',
      metadata: {
        user_agent: req.headers.get('user-agent') ?? null,
        referer: req.headers.get('referer') ?? null,
      },
      created_by: job.electrician_id,
    });
  } catch (e) {
    console.error('[pay-redirect] failed to log click event:', e);
  }

  return new Response(null, {
    status: 302,
    headers: { Location: job.payment_url },
  });
});
