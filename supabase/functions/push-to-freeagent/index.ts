// SPT-154 — Push a paid invoice to the electrician's FreeAgent ledger.
//
// Called by `stripe-webhook` on payment success / refund events.
// Idempotent against `jobs.external_ids.freeagent`.
//
// Live-push gating:
//   - FREEAGENT_LIVE_PUSH=true on the env → real POSTs to FreeAgent.
//   - Otherwise → log-only (returns a `dry_run` flag) so the function
//     is safe to deploy while the integration is being verified end
//     to end. Flip the env var when you're confident.
//
// What lands in FreeAgent on a successful paid push:
//   1. Customer contact (search-by-email; create if missing).
//   2. Invoice with `status: Sent` (FreeAgent auto-marks paid when the
//      bank reconciliation explanation against it is created — that's
//      the user's normal monthly workflow, so we don't try to fake a
//      bank account here).
//   3. SPT-171 — TradePals platform-fee Bill against a shared
//      'TradePals' supplier, categorised as Bank/Finance Charges. Net
//      effect: gross income on the invoice + matched deduction on the
//      Bill = correct taxable position for HMRC.
//   4. SPT-171 — Referrer-fee Bill against the same supplier when the
//      job was passed through SPT-41's referral flow.
//
// On refund: TODO — credit-note path lands in a follow-up.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, serviceKey);

const CLIENT_ID = Deno.env.get('FREEAGENT_CLIENT_ID')!;
const CLIENT_SECRET = Deno.env.get('FREEAGENT_CLIENT_SECRET')!;
const LIVE_PUSH = Deno.env.get('FREEAGENT_LIVE_PUSH') === 'true';

// Security — operator diag modes (list_unpushed, backfill_invoice_amount,
// recent_events, latest_paid_events) take an electrician_id parameter
// and use the service role internally to bypass RLS. With verify_jwt=false
// at the gateway any anon caller could enumerate jobs / customer data
// for any electrician. Require a server-side operator token via the
// x-operator-token header. Token is set via supabase secrets and only
// known to the developer running diag curls; production users have no
// path to it. If the env var is unset, all diag modes are disabled.
const OPERATOR_DIAG_TOKEN = Deno.env.get('OPERATOR_DIAG_TOKEN');
const SERVICE_ROLE_BEARER = `Bearer ${serviceKey}`;
function isOperatorAuthorised(req: Request): boolean {
  // Allow if the caller presents the service-role key (inter-function
  // calls from stripe-webhook etc).
  if ((req.headers.get('Authorization') || '').trim() === SERVICE_ROLE_BEARER) {
    return true;
  }
  // Allow if the caller presents the operator diag token.
  if (
    OPERATOR_DIAG_TOKEN &&
    (req.headers.get('x-operator-token') || '') === OPERATOR_DIAG_TOKEN
  ) {
    return true;
  }
  return false;
}

// SPT-171 — FreeAgent /v2/bills requires a category URL. Default to
// 285 (Bank/Finance Charges) which is part of FreeAgent's standard UK
// chart of accounts and present on every UK account incl. sandbox.
// Override via env if a customer's chart uses a different code.
const FEE_CATEGORY_PATH =
  Deno.env.get('FREEAGENT_FEE_CATEGORY_PATH') ?? '/v2/categories/285';

/**
 * SPT-181 diag — persistent breadcrumb on `job_events` so failure
 * mode is reconstructable from data without log access. Mirrors
 * stripe-webhook's writeJobEvent helper.
 */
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
      occurred_at: new Date().toISOString(),
    });
    if (error) console.error('[job_events] insert failed:', error.message);
  } catch (e) {
    console.error('[job_events] write threw:', e);
  }
}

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

// ── FreeAgent API helpers ────────────────────────────────────────────

function faHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'User-Agent': 'TradePals/1.0',
  };
}

/**
 * SPT-187 follow-up — same email-shape regex as send-invoice. FA's
 * /v2/contacts also 422s on malformed emails; without this coercion
 * any job whose customer has a bad/typo'd email would silently fail
 * the entire push (invoice + bills) when stripe-webhook fan-out
 * called us.
 */
function isValidEmail(email: string | null | undefined): email is string {
  return (
    typeof email === 'string' &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  );
}

/**
 * Look up an existing FreeAgent contact by email; create one if not
 * found. Returns the contact's FreeAgent URL (which is how FA refers
 * to relations in subsequent payloads).
 */
async function ensureContact(
  apiBase: string,
  token: string,
  customer: { name?: string | null; email?: string | null; address?: string | null },
): Promise<string> {
  const headers = faHeaders(token);
  const validEmail = isValidEmail(customer.email) ? customer.email!.trim() : null;
  if (customer.email && !validEmail) {
    console.warn(
      `[push-to-freeagent] dropping malformed email='${customer.email}' for FA contact creation`,
    );
  }

  if (validEmail) {
    const search = await fetch(
      `${apiBase}/v2/contacts?view=all&q=${encodeURIComponent(validEmail)}`,
      { headers },
    );
    if (search.ok) {
      const data = await search.json();
      const match = (data?.contacts ?? []).find(
        (c: any) =>
          (c.email ?? '').toLowerCase() === validEmail.toLowerCase(),
      );
      if (match?.url) return match.url as string;
    }
  }

  const fullName = (customer.name ?? '').trim() || 'Customer';
  const [first, ...rest] = fullName.split(/\s+/);
  const last = rest.join(' ') || '-';

  const create = await fetch(`${apiBase}/v2/contacts`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      contact: {
        first_name: first,
        last_name: last,
        email: validEmail || undefined,
        address1: customer.address || undefined,
      },
    }),
  });
  if (!create.ok) {
    const text = await create.text();
    throw new Error(`ensureContact failed ${create.status}: ${text.slice(0, 300)}`);
  }
  const data = await create.json();
  return data?.contact?.url as string;
}

/**
 * Create a Sent invoice in FreeAgent matching the job's officialQuote
 * (or estimate quote, if officialQuote is missing). Falls back to a
 * single-line invoice if there are no line items.
 */
async function pushInvoice(
  apiBase: string,
  token: string,
  contactUrl: string,
  job: any,
  totalPounds: number,
): Promise<{ url: string; id: string }> {
  const sourceQuote = job.official_quote || job.quote || {};
  const lineItems: any[] = sourceQuote.line_items ?? [];
  const materials: any[] = (sourceQuote.materials ?? []).filter(Boolean);

  const items: any[] = [];
  lineItems.forEach((li, i) => {
    items.push({
      position: i + 1,
      description: li.description || 'Electrical work',
      quantity: '1',
      price: Number(li.estimated_cost ?? 0).toFixed(2),
      item_type: 'Services',
    });
  });
  materials.forEach((m, i) => {
    items.push({
      position: lineItems.length + i + 1,
      description: m.name || 'Material',
      quantity: String(m.quantity ?? 1),
      price: Number(m.estimated_cost ?? 0).toFixed(2),
      item_type: 'Products',
    });
  });

  if (items.length === 0) {
    items.push({
      position: 1,
      description: sourceQuote.job_summary || 'Electrical work',
      quantity: '1',
      price: totalPounds.toFixed(2),
      item_type: 'Services',
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  const res = await fetch(`${apiBase}/v2/invoices`, {
    method: 'POST',
    headers: faHeaders(token),
    body: JSON.stringify({
      invoice: {
        contact: contactUrl,
        dated_on: today,
        payment_terms_in_days: 0,
        currency: 'GBP',
        status: 'Sent',
        invoice_items: items,
        comments: `TradePals invoice — job ${job.id}`,
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`pushInvoice failed ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = await res.json();
  const url = data?.invoice?.url as string;
  const id = url?.split('/').pop() ?? '';
  return { url, id };
}

/**
 * SPT-169 — flip an invoice from Draft → Sent so it shows up under the
 * default 'Invoices' view in the FA UI. POST /v2/invoices/{id}/transitions/mark_as_sent
 * is idempotent on the FA side (already-Sent transitions just 200/422
 * harmlessly). Failures are non-fatal — the invoice still exists, just
 * stays as Draft until the user marks it manually.
 */
async function markInvoiceSent(
  apiBase: string,
  token: string,
  invoiceUrl: string,
): Promise<{ status: number; body: string } | null> {
  try {
    // FA uses PUT for invoice state transitions per their v2 docs.
    const res = await fetch(`${invoiceUrl}/transitions/mark_as_sent`, {
      method: 'PUT',
      headers: faHeaders(token),
    });
    const text = await res.text();
    if (!res.ok && res.status !== 422) {
      console.error(`[push-to-freeagent] mark_as_sent failed ${res.status}: ${text.slice(0, 200)}`);
    } else {
      console.log(`[push-to-freeagent] mark_as_sent ok status=${res.status}`);
    }
    return { status: res.status, body: text.slice(0, 200) };
  } catch (err: any) {
    console.error('[push-to-freeagent] mark_as_sent threw:', err?.message || err);
    return null;
  }
}

/**
 * SPT-177 — flip a Sent FA invoice to Paid by creating a bank-transaction
 * explanation against the user's default bank account. FA doesn't expose
 * a direct mark_as_paid transition; their data model requires a payment
 * record (bank_transaction_explanation with paid_invoice) which FA then
 * uses to auto-flip the invoice status to Paid.
 *
 * Picks the first current_account-style bank account on the connected
 * FA. Sandbox accounts always have a default; production accounts
 * usually do too. If none, we log + return null and the invoice stays
 * Sent until the user reconciles manually.
 */
async function markInvoicePaid(
  apiBase: string,
  token: string,
  params: {
    invoiceUrl: string;
    grossValue: number;
    paidOn: string;
  },
): Promise<{ explanation_url: string } | null> {
  try {
    const baRes = await fetch(`${apiBase}/v2/bank_accounts`, {
      headers: faHeaders(token),
    });
    if (!baRes.ok) {
      console.error(`[push-to-freeagent] bank_accounts list failed: ${baRes.status}`);
      return null;
    }
    const baJson = await baRes.json();
    const bankAccountUrl = baJson?.bank_accounts?.[0]?.url as string | undefined;
    if (!bankAccountUrl) {
      console.error('[push-to-freeagent] no bank account on connected FA');
      return null;
    }

    const explRes = await fetch(`${apiBase}/v2/bank_transaction_explanations`, {
      method: 'POST',
      headers: faHeaders(token),
      body: JSON.stringify({
        bank_transaction_explanation: {
          bank_account: bankAccountUrl,
          dated_on: params.paidOn,
          gross_value: params.grossValue.toFixed(2),
          paid_invoice: params.invoiceUrl,
          description: 'Stripe payment via TradePals',
        },
      }),
    });
    if (!explRes.ok) {
      const text = await explRes.text();
      console.error(`[push-to-freeagent] explanation failed ${explRes.status}: ${text.slice(0, 300)}`);
      return null;
    }
    const ej = await explRes.json();
    const explanationUrl = ej?.bank_transaction_explanation?.url as string | undefined;
    if (!explanationUrl) {
      console.error('[push-to-freeagent] explanation response missing url');
      return null;
    }
    console.log(`[push-to-freeagent] mark_as_paid ok explanation=${explanationUrl}`);
    return { explanation_url: explanationUrl };
  } catch (err: any) {
    console.error('[push-to-freeagent] markInvoicePaid threw:', err?.message || err);
    return null;
  }
}

/**
 * SPT-171 — POST /v2/bills for a single platform/referrer fee. Returns
 * the new bill's URL + ID, or throws on a non-2xx so the handler can
 * log + skip cleanly without taking down the invoice push.
 */
async function pushBill(
  apiBase: string,
  token: string,
  params: {
    contactUrl: string;
    totalPounds: number;
    reference: string;
    comment: string;
    datedOn: string;
  },
): Promise<{ url: string; id: string }> {
  const res = await fetch(`${apiBase}/v2/bills`, {
    method: 'POST',
    headers: faHeaders(token),
    body: JSON.stringify({
      bill: {
        contact: params.contactUrl,
        reference: params.reference,
        dated_on: params.datedOn,
        due_on: params.datedOn,
        currency: 'GBP',
        total_value: params.totalPounds.toFixed(2),
        category: `${apiBase}${FEE_CATEGORY_PATH}`,
        comment: params.comment,
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`pushBill failed ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = await res.json();
  const url = data?.bill?.url as string;
  const id = url?.split('/').pop() ?? '';
  return { url, id };
}

// ── Handler ──────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  let reqBody: any = null;
  try {
    reqBody = await req.json();
    const { job_id, kind = 'paid', mode, electrician_id } = reqBody ?? {};
    console.log(`[push-to-freeagent] start mode=${mode ?? 'single'} job=${job_id} kind=${kind} live_push=${LIVE_PUSH}`);

    // Security — operator-only modes. Reject any caller without the
    // service-role token or the OPERATOR_DIAG_TOKEN header.
    const isDiagMode =
      mode === 'recent_events' ||
      mode === 'latest_paid_events' ||
      mode === 'list_unpushed' ||
      mode === 'backfill_invoice_amount';
    if (isDiagMode && !isOperatorAuthorised(req)) {
      return jsonResponse(401, { error: 'unauthorised' });
    }

    // SPT-181 diag — read job_events for a job. Lets us pull the
    // freeagent_push_attempt / _succeeded / _failed trail without
    // needing direct DB access.
    if (mode === 'recent_events') {
      const target = (reqBody?.job_id ?? null) as string | null;
      if (!target) return jsonResponse(400, { error: 'job_id required for recent_events' });
      const { data: events } = await supabase
        .from('job_events')
        .select('type, title, body, metadata, occurred_at')
        .eq('job_id', target)
        .order('occurred_at', { ascending: false })
        .limit(20);
      return jsonResponse(200, { job_id: target, events: events ?? [] });
    }

    // SPT-181 diag — events on the latest paid job for an electrician.
    // Operator-only — confirms the auto-trigger fired end-to-end on
    // the freshest test payment without having to grep metro logs.
    if (mode === 'latest_paid_events') {
      if (!electrician_id) return jsonResponse(400, { error: 'electrician_id required' });
      const { data: latest } = await supabase
        .from('jobs')
        .select('id, customer_name, paid_at, invoice_amount, external_ids')
        .eq('electrician_id', electrician_id)
        .eq('payment_status', 'paid')
        .order('paid_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!latest) return jsonResponse(200, { job: null, events: [] });
      const { data: events } = await supabase
        .from('job_events')
        .select('type, title, body, metadata, occurred_at')
        .eq('job_id', latest.id)
        .order('occurred_at', { ascending: true })
        .limit(20);
      return jsonResponse(200, { job: latest, events: events ?? [] });
    }

    // SPT-169 diag — list paid jobs for an electrician that haven't been
    // pushed to FA yet. One-shot lookup so we can find ghost rows from
    // before LIVE_PUSH was flipped without guessing job_ids.
    if (mode === 'list_unpushed') {
      if (!electrician_id) return jsonResponse(400, { error: 'electrician_id required for list_unpushed' });
      const { data: rows } = await supabase
        .from('jobs')
        .select('id, customer_name, invoice_amount, paid_at, external_ids')
        .eq('electrician_id', electrician_id)
        .eq('payment_status', 'paid')
        .order('paid_at', { ascending: false });
      const unpushed = (rows ?? []).filter((r: any) => !r.external_ids?.freeagent?.invoice_id);
      return jsonResponse(200, {
        electrician_id,
        unpushed_count: unpushed.length,
        unpushed: unpushed.map((r: any) => ({
          id: r.id,
          customer_name: r.customer_name,
          invoice_amount: r.invoice_amount,
          paid_at: r.paid_at,
        })),
      });
    }

    // SPT-169 diag — backfill invoice_amount on legacy paid jobs where
    // it was left null (rows paid before the SPT-169-followup webhook
    // fix). Derives the gross amount from the SPT-79 settlement fields
    // (platform_fee_pence + referrer_fee_pence + electrician_payout_pence).
    // Fixes Home 'Money in Today' undercounting on those rows.
    if (mode === 'backfill_invoice_amount') {
      if (!electrician_id) return jsonResponse(400, { error: 'electrician_id required for backfill_invoice_amount' });
      const { data: rows } = await supabase
        .from('jobs')
        .select('id, customer_name, invoice_amount, platform_fee_pence, referrer_fee_pence, electrician_payout_pence')
        .eq('electrician_id', electrician_id)
        .eq('payment_status', 'paid')
        .is('invoice_amount', null);

      const fixed: any[] = [];
      for (const row of rows ?? []) {
        const amountPence =
          Number(row.platform_fee_pence ?? 0) +
          Number(row.referrer_fee_pence ?? 0) +
          Number(row.electrician_payout_pence ?? 0);
        if (amountPence <= 0) continue;
        const amountPounds = amountPence / 100;
        const { error: updErr } = await supabase
          .from('jobs')
          .update({ invoice_amount: amountPounds })
          .eq('id', row.id);
        if (!updErr) {
          fixed.push({ id: row.id, customer_name: row.customer_name, invoice_amount: amountPounds });
        }
      }
      return jsonResponse(200, { electrician_id, fixed_count: fixed.length, fixed });
    }

    if (!job_id) return jsonResponse(400, { error: 'job_id required' });

    // SPT-181 diag — first event on every invocation so we can prove
    // push-to-freeagent was reached for a given job.
    await writeJobEvent({
      jobId: job_id,
      type: 'freeagent_push_attempt',
      title: 'FreeAgent push started',
      body: `kind=${kind} live_push=${LIVE_PUSH}`,
      metadata: { kind, live_push: LIVE_PUSH },
    });

    const { data: job, error: jobErr } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', job_id)
      .single();
    if (jobErr || !job) {
      console.error(`[push-to-freeagent] job_not_found job=${job_id} err=${jobErr?.message}`);
      await writeJobEvent({
        jobId: job_id,
        type: 'freeagent_push_failed',
        title: 'FreeAgent push failed',
        body: `job_not_found: ${jobErr?.message ?? 'unknown'}`,
        metadata: { stage: 'load_job', error: jobErr?.message ?? null },
      });
      return jsonResponse(404, { error: 'job_not_found' });
    }
    console.log(
      `[push-to-freeagent] job loaded electrician=${job.electrician_id} ` +
        `invoice_amount=${job.invoice_amount} platform_fee_pence=${job.platform_fee_pence} ` +
        `referrer_fee_pence=${job.referrer_fee_pence} customer_email=${job.customer_email}`,
    );

    const { data: integration } = await supabase
      .from('integrations')
      .select('*')
      .eq('electrician_id', job.electrician_id)
      .eq('provider', 'freeagent')
      .eq('status', 'connected')
      .maybeSingle();

    if (!integration) {
      console.log(`[push-to-freeagent] no_integration electrician=${job.electrician_id}`);
      await writeJobEvent({
        jobId: job_id,
        type: 'freeagent_push_skipped',
        title: 'FreeAgent push skipped',
        body: 'No connected FreeAgent integration for this electrician.',
        metadata: { reason: 'no_integration', electrician_id: job.electrician_id },
      });
      return jsonResponse(200, { skipped: 'no_integration' });
    }
    console.log(`[push-to-freeagent] integration found id=${integration.id} expires_at=${integration.expires_at}`);

    const fresh = await refreshIfNeeded(integration as Integration);
    const apiBase = (fresh.metadata?.api_base as string)
      ?? 'https://api.sandbox.freeagent.com';

    // SPT-169 diag — fetch the connected FA company up front so it
    // surfaces in every response (even idempotency-skipped ones), so we
    // can verify the user's browser session is on the same FA account
    // we OAuth'd into.
    let connectedCompany: { name?: string; type?: string; subdomain?: string } | null = null;
    try {
      const companyRes = await fetch(`${apiBase}/v2/company`, {
        headers: faHeaders(fresh.access_token),
      });
      if (companyRes.ok) {
        const cjson = await companyRes.json();
        connectedCompany = {
          name: cjson?.company?.name,
          type: cjson?.company?.type,
          subdomain: cjson?.company?.subdomain,
        };
      } else {
        console.error(`[push-to-freeagent] /v2/company lookup failed: ${companyRes.status}`);
      }
    } catch (err: any) {
      console.error('[push-to-freeagent] /v2/company threw:', err?.message || err);
    }
    console.log(`[push-to-freeagent] connected_company=${JSON.stringify(connectedCompany)}`);

    // SPT-169 diag — list the most recent invoices via API so we can
    // tell whether the FA UI is just stale or our invoices truly aren't
    // landing in the connected account.
    let recentInvoices: any[] = [];
    try {
      const listRes = await fetch(`${apiBase}/v2/invoices?per_page=10&sort=-dated_on`, {
        headers: faHeaders(fresh.access_token),
      });
      if (listRes.ok) {
        const ljson = await listRes.json();
        recentInvoices = (ljson?.invoices ?? []).map((inv: any) => ({
          url: inv.url,
          reference: inv.reference,
          dated_on: inv.dated_on,
          total_value: inv.total_value,
          status: inv.status,
        }));
      } else {
        console.error(`[push-to-freeagent] /v2/invoices list failed: ${listRes.status}`);
      }
    } catch (err: any) {
      console.error('[push-to-freeagent] /v2/invoices list threw:', err?.message || err);
    }

    const externalIds = (job.external_ids ?? {}) as Record<string, any>;
    const existingFA = externalIds.freeagent ?? {};
    if (kind === 'paid' && existingFA.invoice_id) {
      // SPT-169/SPT-177 — backfill mark_as_sent + mark_as_paid on the
      // existing invoice. Idempotent on FA: re-marking a Sent invoice
      // is a no-op; the bank-transaction-explanation idempotency is
      // tracked via external_ids.freeagent.payment_explanation_url so
      // we don't double-record the same payment.
      let markSentRes: any = null;
      let markPaidRes: any = null;
      if (existingFA.invoice_url) {
        markSentRes = await markInvoiceSent(apiBase, fresh.access_token, existingFA.invoice_url);

        if (!existingFA.payment_explanation_url) {
          // Read FA's authoritative total_value so we record the right
          // amount — handles the case where job.invoice_amount was null
          // but the FA invoice has line items summing to a real total.
          let invoiceTotalPounds = Number(job.invoice_amount ?? 0);
          let invoicePaidOn = job.invoice_paid_at
            ? new Date(job.invoice_paid_at).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10);
          try {
            const invRes = await fetch(existingFA.invoice_url, { headers: faHeaders(fresh.access_token) });
            if (invRes.ok) {
              const invJson = await invRes.json();
              const tv = Number(invJson?.invoice?.total_value ?? 0);
              if (tv > 0) invoiceTotalPounds = tv;
            }
          } catch {
            /* non-fatal — fall back to job.invoice_amount */
          }
          if (invoiceTotalPounds > 0) {
            markPaidRes = await markInvoicePaid(apiBase, fresh.access_token, {
              invoiceUrl: existingFA.invoice_url,
              grossValue: invoiceTotalPounds,
              paidOn: invoicePaidOn,
            });
            if (markPaidRes?.explanation_url) {
              await supabase
                .from('jobs')
                .update({
                  external_ids: {
                    ...externalIds,
                    freeagent: {
                      ...existingFA,
                      payment_explanation_url: markPaidRes.explanation_url,
                    },
                  },
                })
                .eq('id', job_id);
            }
          }
        } else {
          console.log(`[push-to-freeagent] payment already recorded: ${existingFA.payment_explanation_url}`);
        }
      }
      // Re-fetch list AFTER marks so the response reflects current state.
      let postMarkInvoices: any[] = [];
      try {
        const listRes = await fetch(`${apiBase}/v2/invoices?per_page=10&sort=-dated_on`, {
          headers: faHeaders(fresh.access_token),
        });
        if (listRes.ok) {
          const ljson = await listRes.json();
          postMarkInvoices = (ljson?.invoices ?? []).map((inv: any) => ({
            url: inv.url,
            reference: inv.reference,
            total_value: inv.total_value,
            status: inv.status,
          }));
        }
      } catch {
        /* non-fatal */
      }
      await writeJobEvent({
        jobId: job_id,
        type: 'freeagent_push_skipped',
        title: 'FreeAgent push: already recorded',
        body: `Invoice ${existingFA.invoice_id} already on file; backfill ran (mark_sent, mark_paid).`,
        metadata: {
          reason: 'already_pushed',
          invoice_id: existingFA.invoice_id,
          mark_sent_status: markSentRes?.status ?? null,
          mark_paid_explanation_url: markPaidRes?.explanation_url ?? null,
        },
      });
      return jsonResponse(200, {
        skipped: 'already_pushed',
        invoice_id: existingFA.invoice_id,
        invoice_url: existingFA.invoice_url ?? null,
        connected_company: connectedCompany,
        mark_sent_result: markSentRes,
        mark_paid_result: markPaidRes,
        invoices_after_mark: postMarkInvoices,
      });
    }
    if (kind === 'refund' && existingFA.credit_note_id) {
      return jsonResponse(200, { skipped: 'already_credited', credit_note_id: existingFA.credit_note_id });
    }

    if (kind === 'refund') {
      // Refund credit-note path is a follow-up. Fail soft so the
      // payment refund flow itself is unblocked.
      console.log(
        `[push-to-freeagent] refund credit-note skipped (TODO) for job ${job_id}`,
      );
      return jsonResponse(200, { ok: true, skipped: 'refund_todo', job_id });
    }

    if (!LIVE_PUSH) {
      console.log(
        `[push-to-freeagent] DRY RUN — would push invoice for job ${job_id} ` +
          `to ${apiBase} (set FREEAGENT_LIVE_PUSH=true to enable real calls)`,
      );
      await writeJobEvent({
        jobId: job_id,
        type: 'freeagent_push_skipped',
        title: 'FreeAgent push: dry-run',
        body: 'FREEAGENT_LIVE_PUSH=false; no real FA calls made.',
        metadata: { reason: 'dry_run', api_base: apiBase },
      });
      return jsonResponse(200, { ok: true, dry_run: true, api_base: apiBase, job_id });
    }

    // ── Live push ────────────────────────────────────────────────
    const totalPounds = Number(job.invoice_amount ?? job.amount_paid ?? 0);
    const sourceQuote = job.official_quote || job.quote || {};
    const customerName: string | null =
      sourceQuote.customer_name ?? job.customer_name ?? null;
    const customerEmail: string | null =
      job.customer_email ?? null;
    const customerAddress: string | null =
      sourceQuote.customer_address ?? null;

    console.log(
      `[push-to-freeagent] live push: api_base=${apiBase} totalPounds=${totalPounds} ` +
        `customer={name=${customerName}, email=${customerEmail}}`,
    );

    const contactUrl = await ensureContact(apiBase, fresh.access_token, {
      name: customerName,
      email: customerEmail,
      address: customerAddress,
    });
    console.log(`[push-to-freeagent] customer contact ready url=${contactUrl}`);

    const invoice = await pushInvoice(
      apiBase,
      fresh.access_token,
      contactUrl,
      job,
      totalPounds,
    );
    console.log(`[push-to-freeagent] invoice pushed id=${invoice.id} url=${invoice.url}`);

    // SPT-169 — FA creates invoices in Draft regardless of the status
    // field we pass; flip to Sent so it shows up in the default UI list.
    await markInvoiceSent(apiBase, fresh.access_token, invoice.url);
    console.log(`[push-to-freeagent] invoice marked Sent id=${invoice.id}`);

    // SPT-177 — record the Stripe payment as a bank-transaction
    // explanation so FA flips the invoice from Sent → Paid. Use the
    // actual Stripe paid date so cashflow reporting is correct.
    const paidOn = job.invoice_paid_at
      ? new Date(job.invoice_paid_at).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    const paymentResult = await markInvoicePaid(apiBase, fresh.access_token, {
      invoiceUrl: invoice.url,
      grossValue: totalPounds,
      paidOn,
    });
    if (paymentResult?.explanation_url) {
      console.log(`[push-to-freeagent] invoice marked Paid explanation=${paymentResult.explanation_url}`);
    }

    // SPT-171 — fee Bills. The platform fee + (if applicable) referrer
    // fee record as deductible expenses against the same job. Both
    // bills point at a shared 'TradePals' supplier contact so the
    // electrician sees one supplier in their FreeAgent ledger.
    // Failures are logged + swallowed — the invoice push is the
    // primary record; bills can be retried by replaying the webhook.
    const today = new Date().toISOString().slice(0, 10);
    const platformFeePence = Number(job.platform_fee_pence ?? 0);
    const referrerFeePence = Number(job.referrer_fee_pence ?? 0);

    let tradePalsSupplierUrl: string | null = existingFA.tradepals_supplier_url ?? null;
    const ensureTradePalsSupplier = async (): Promise<string> => {
      if (tradePalsSupplierUrl) return tradePalsSupplierUrl;
      tradePalsSupplierUrl = await ensureContact(apiBase, fresh.access_token, {
        name: 'TradePals',
        email: 'fees@tradepals.co',
      });
      return tradePalsSupplierUrl;
    };

    let feeBillId: string | undefined = existingFA.fee_bill_id;
    if (!feeBillId && platformFeePence > 0) {
      try {
        const supplierUrl = await ensureTradePalsSupplier();
        console.log(`[push-to-freeagent] tradepals supplier ready url=${supplierUrl}`);
        const bill = await pushBill(apiBase, fresh.access_token, {
          contactUrl: supplierUrl,
          totalPounds: platformFeePence / 100,
          reference: `TP-FEE-${String(job.id).slice(0, 8)}`,
          comment: `TradePals platform fee for job ${job.id}`,
          datedOn: today,
        });
        feeBillId = bill.id;
        console.log(`[push-to-freeagent] platform fee bill pushed id=${feeBillId}`);
      } catch (err: any) {
        console.error('[push-to-freeagent] platform fee bill failed:', err?.message || err);
      }
    }

    let referrerBillId: string | undefined = existingFA.referrer_bill_id;
    if (!referrerBillId && referrerFeePence > 0) {
      try {
        const supplierUrl = await ensureTradePalsSupplier();
        const bill = await pushBill(apiBase, fresh.access_token, {
          contactUrl: supplierUrl,
          totalPounds: referrerFeePence / 100,
          reference: `TP-REF-${String(job.id).slice(0, 8)}`,
          comment: `Referrer fee for job ${job.id} (TradePals network)`,
          datedOn: today,
        });
        referrerBillId = bill.id;
        console.log(`[push-to-freeagent] referrer fee bill pushed id=${referrerBillId}`);
      } catch (err: any) {
        console.error('[push-to-freeagent] referrer bill failed:', err?.message || err);
      }
    }

    await supabase
      .from('jobs')
      .update({
        external_ids: {
          ...externalIds,
          freeagent: {
            ...existingFA,
            contact_url: contactUrl,
            invoice_url: invoice.url,
            invoice_id: invoice.id,
            ...(tradePalsSupplierUrl
              ? { tradepals_supplier_url: tradePalsSupplierUrl }
              : {}),
            ...(feeBillId ? { fee_bill_id: feeBillId } : {}),
            ...(referrerBillId ? { referrer_bill_id: referrerBillId } : {}),
            ...(paymentResult?.explanation_url
              ? { payment_explanation_url: paymentResult.explanation_url }
              : {}),
          },
        },
      })
      .eq('id', job_id);

    await writeJobEvent({
      jobId: job_id,
      type: 'freeagent_push_succeeded',
      title: 'FreeAgent push completed',
      body: `Invoice ${invoice.id} created${feeBillId ? `, platform-fee bill ${feeBillId}` : ''}${referrerBillId ? `, referrer-fee bill ${referrerBillId}` : ''}.`,
      metadata: {
        invoice_id: invoice.id,
        fee_bill_id: feeBillId ?? null,
        referrer_bill_id: referrerBillId ?? null,
        api_base: apiBase,
        connected_company: connectedCompany,
      },
    });
    return jsonResponse(200, {
      ok: true,
      invoice_id: invoice.id,
      fee_bill_id: feeBillId ?? null,
      referrer_bill_id: referrerBillId ?? null,
      api_base: apiBase,
      job_id,
      connected_company: connectedCompany,
    });
  } catch (err: any) {
    // Don't fail the calling webhook — payment is already recorded
    // in our DB. Log and surface the error in the response so the
    // operator can see it in the function logs.
    console.error('[push-to-freeagent] error:', err?.message || err);
    // SPT-181 diag — persistent failure trace. job_id is read from req
    // body before this catch can fire on a malformed payload, so we
    // try to recover it from the failed request body cache.
    try {
      const failedJobId = (typeof reqBody?.job_id === 'string' ? reqBody.job_id : null);
      if (failedJobId) {
        await writeJobEvent({
          jobId: failedJobId,
          type: 'freeagent_push_failed',
          title: 'FreeAgent push failed',
          body: (err?.message || 'unknown').slice(0, 500),
          metadata: { error: err?.message ?? null, stack: err?.stack?.slice(0, 500) ?? null },
        });
      }
    } catch (_) { /* logging best-effort */ }
    return jsonResponse(200, { ok: false, error: err?.message || 'unknown' });
  }
});
