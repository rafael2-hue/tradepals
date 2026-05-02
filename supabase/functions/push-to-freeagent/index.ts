// SPT-154 — Push a paid invoice to the electrician's FreeAgent ledger.
//
// Called by `stripe-webhook` on `payment_intent.succeeded` / refund
// events. Idempotent: keys against `jobs.external_ids.freeagent` to
// skip if the invoice is already pushed.
//
// Steps for a normal paid invoice:
//   1. Look up integrations row for (electrician, 'freeagent'). If
//      missing or status != 'connected', no-op.
//   2. Refresh the access token if it's near expiry.
//   3. Resolve / create the FreeAgent contact for this customer.
//   4. POST /v2/invoices — gross invoice, status = 'Paid', dated to
//      the payment date, with line items copied from
//      jobs.officialQuote.line_items.
//   5. POST /v2/bills — TradePals platform fee as a deductible
//      expense, linked to the same job for traceability.
//   6. POST /v2/bills — referrer fee (if SPT-41 referral applies).
//   7. Persist the resulting IDs into jobs.external_ids.freeagent.
//
// Refunds:
//   - Look up jobs.external_ids.freeagent.invoice_id.
//   - POST /v2/credit_notes referencing it; reverse the bills.
//
// SCAFFOLDING: this file holds the shape and idempotency / token
// refresh logic. The FreeAgent API calls are stubbed with TODOs so
// the function can be deployed and called without doing real damage
// on FreeAgent until the live API integration lands.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, serviceKey);

const CLIENT_ID = Deno.env.get('FREEAGENT_CLIENT_ID')!;
const CLIENT_SECRET = Deno.env.get('FREEAGENT_CLIENT_SECRET')!;

type Provider = 'freeagent';

type Integration = {
  id: string;
  electrician_id: string;
  provider: Provider;
  access_token: string;
  refresh_token: string | null;
  expires_at: string | null;
  account_id: string | null;
  status: 'connected' | 'broken' | 'disconnected';
  metadata: Record<string, unknown>;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function refreshIfNeeded(integration: Integration): Promise<Integration> {
  if (!integration.expires_at || !integration.refresh_token) return integration;
  const expiry = new Date(integration.expires_at).getTime();
  const fiveMinutes = 5 * 60 * 1000;
  if (expiry - Date.now() > fiveMinutes) return integration;

  const apiBase = (integration.metadata?.api_base as string)
    ?? 'https://api.sandbox.freeagent.com';
  const res = await fetch(`${apiBase}/v2/token_endpoint`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: integration.refresh_token,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
    }).toString(),
  });
  const json = await res.json();
  if (!res.ok || !json.access_token) {
    // Refresh failed — mark broken so the UI can prompt reconnect.
    await supabase
      .from('integrations')
      .update({ status: 'broken' })
      .eq('id', integration.id);
    throw new Error('refresh_failed');
  }

  const newExpiresAt = json.expires_in
    ? new Date(Date.now() + json.expires_in * 1000).toISOString()
    : null;

  await supabase
    .from('integrations')
    .update({
      access_token: json.access_token,
      refresh_token: json.refresh_token ?? integration.refresh_token,
      expires_at: newExpiresAt,
    })
    .eq('id', integration.id);

  return {
    ...integration,
    access_token: json.access_token,
    refresh_token: json.refresh_token ?? integration.refresh_token,
    expires_at: newExpiresAt,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { job_id, kind = 'paid' } = await req.json();
    if (!job_id) return jsonResponse(400, { error: 'job_id required' });

    const { data: job, error: jobErr } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', job_id)
      .single();
    if (jobErr || !job) return jsonResponse(404, { error: 'job_not_found' });

    // Look up the electrician's FreeAgent integration. If missing /
    // disconnected, no-op — not every electrician uses FreeAgent.
    const { data: integration } = await supabase
      .from('integrations')
      .select('*')
      .eq('electrician_id', job.electrician_id)
      .eq('provider', 'freeagent')
      .eq('status', 'connected')
      .maybeSingle();

    if (!integration) {
      return jsonResponse(200, { skipped: 'no_integration' });
    }

    const fresh = await refreshIfNeeded(integration as Integration);
    const apiBase = (fresh.metadata?.api_base as string)
      ?? 'https://api.sandbox.freeagent.com';

    // Idempotency check.
    const externalIds = (job.external_ids ?? {}) as Record<string, any>;
    const existingFA = externalIds.freeagent ?? {};
    if (kind === 'paid' && existingFA.invoice_id) {
      return jsonResponse(200, { skipped: 'already_pushed', invoice_id: existingFA.invoice_id });
    }
    if (kind === 'refund' && existingFA.credit_note_id) {
      return jsonResponse(200, { skipped: 'already_credited', credit_note_id: existingFA.credit_note_id });
    }

    // TODO: real FreeAgent API calls. Stubbed for now so the function
    // is safe to deploy; the wiring (stripe-webhook → push-to-freeagent
    // → integrations row resolution → token refresh → idempotency) is
    // exercised end-to-end without writing to FreeAgent.
    //
    // Implementation outline:
    //   const headers = {
    //     'Authorization': `Bearer ${fresh.access_token}`,
    //     'Content-Type': 'application/json',
    //     'Accept': 'application/json',
    //   };
    //   const contactId = await ensureContact(apiBase, headers, job);
    //   const invoiceId = await pushInvoice(apiBase, headers, job, contactId);
    //   const feeBillId = await pushPlatformFeeBill(apiBase, headers, job, invoiceId);
    //   const referrerBillId = job.referred_by
    //     ? await pushReferrerBill(apiBase, headers, job, invoiceId)
    //     : null;
    //   await supabase.from('jobs').update({
    //     external_ids: {
    //       ...externalIds,
    //       freeagent: { invoice_id: invoiceId, fee_bill_id: feeBillId, referrer_bill_id: referrerBillId },
    //     },
    //   }).eq('id', job_id);

    console.log(
      `[push-to-freeagent] ${kind} push pending for job ${job_id}` +
        ` against ${apiBase} (live API call stubbed)`,
    );

    return jsonResponse(200, {
      ok: true,
      stubbed: true,
      api_base: apiBase,
      job_id,
      kind,
    });
  } catch (err: any) {
    console.error('[push-to-freeagent] error:', err?.message || err);
    return jsonResponse(500, { error: err?.message || 'unknown' });
  }
});
