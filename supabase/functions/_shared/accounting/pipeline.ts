// SPT-190 — provider-agnostic accounting push pipeline.
//
// This is the body of `Deno.serve` for any provider-specific edge
// function (push-to-freeagent, push-to-xero, push-to-sage). The
// adapter is the only thing that varies — pipeline handles:
//   * Operator auth gating for diag modes
//   * Diag mode endpoints (recent_events, latest_paid_events,
//     list_unpushed, backfill_invoice_amount) — provider-scoped via
//     the adapter's `provider` field
//   * Job + Integration row lookup
//   * Token refresh via adapter.refreshIfNeeded
//   * Idempotency via external_ids[provider].invoice_id /
//     payment_record_url / fee_bill_id / referrer_bill_id
//   * Event-log breadcrumbs using {provider}_push_* event types
//   * The kind: 'paid' | 'sent' | 'refund' branching, including
//     mark-as-sent + mark-as-paid backfill on idempotency-skip
//
// The result is that adding a new accounting provider becomes a
// ~250-line adapter file plus a ~30-line edge-fn entry point.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';
import type {
  AccountingAdapter,
  Integration,
  ProviderId,
} from './types.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-operator-token',
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ── Per-provider config (env vars etc) ───────────────────────────────

type ProviderConfig = {
  /** Whether to actually call the provider's API; otherwise dry-run. */
  livePush: boolean;
};

function readConfig(provider: ProviderId): ProviderConfig {
  // Each provider has its own LIVE_PUSH env so we can flip them
  // independently. Defaults to false so a half-configured integration
  // can't accidentally land bad data on the customer's books.
  const envName = `${provider.toUpperCase()}_LIVE_PUSH`;
  return {
    livePush: Deno.env.get(envName) === 'true',
  };
}

// ── Operator auth ────────────────────────────────────────────────────

function isOperatorAuthorised(req: Request, serviceRoleKey: string): boolean {
  if ((req.headers.get('Authorization') || '').trim() === `Bearer ${serviceRoleKey}`) {
    return true;
  }
  const operatorToken = Deno.env.get('OPERATOR_DIAG_TOKEN');
  if (
    operatorToken &&
    (req.headers.get('x-operator-token') || '') === operatorToken
  ) {
    return true;
  }
  return false;
}

// ── Pipeline ─────────────────────────────────────────────────────────

export async function runAccountingPush(
  adapter: AccountingAdapter,
  req: Request,
): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, serviceKey);
  const { livePush } = readConfig(adapter.provider);

  // SPT-189 — event-type prefix per provider. Currently only
  // `freeagent_*` is whitelisted in the job_events.type CHECK
  // constraint (migration 027); adding a new provider needs a
  // matching migration to add `xero_*`, `sage_*`, etc.
  const evt = (suffix: string) => `${adapter.provider}_push_${suffix}`;

  // SPT-181 — persistent breadcrumb on `job_events` so failure
  // mode is reconstructable from data without log access.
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

  let reqBody: any = null;
  try {
    reqBody = await req.json();
    const { job_id, kind = 'paid', mode, electrician_id } = reqBody ?? {};
    console.log(
      `[push-to-${adapter.provider}] start mode=${mode ?? 'single'} ` +
        `job=${job_id} kind=${kind} live_push=${livePush}`,
    );

    // Security — operator-only modes. Reject any caller without the
    // service-role token or the OPERATOR_DIAG_TOKEN header.
    const isDiagMode =
      mode === 'recent_events' ||
      mode === 'latest_paid_events' ||
      mode === 'list_unpushed' ||
      mode === 'backfill_invoice_amount';
    if (isDiagMode && !isOperatorAuthorised(req, serviceKey)) {
      return jsonResponse(401, { error: 'unauthorised' });
    }

    if (mode === 'recent_events') {
      const target = job_id as string | null;
      if (!target) return jsonResponse(400, { error: 'job_id required for recent_events' });
      const { data: events } = await supabase
        .from('job_events')
        .select('type, title, body, metadata, occurred_at')
        .eq('job_id', target)
        .order('occurred_at', { ascending: false })
        .limit(20);
      return jsonResponse(200, { job_id: target, events: events ?? [] });
    }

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

    if (mode === 'list_unpushed') {
      if (!electrician_id) return jsonResponse(400, { error: 'electrician_id required for list_unpushed' });
      const { data: rows } = await supabase
        .from('jobs')
        .select('id, customer_name, invoice_amount, paid_at, external_ids')
        .eq('electrician_id', electrician_id)
        .eq('payment_status', 'paid')
        .order('paid_at', { ascending: false });
      const unpushed = (rows ?? []).filter(
        (r: any) => !r.external_ids?.[adapter.provider]?.invoice_id,
      );
      return jsonResponse(200, {
        provider: adapter.provider,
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

    await writeJobEvent({
      jobId: job_id,
      type: evt('attempt'),
      title: `${adapter.displayName} push started`,
      body: `kind=${kind} live_push=${livePush}`,
      metadata: { kind, live_push: livePush, provider: adapter.provider },
    });

    const { data: job, error: jobErr } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', job_id)
      .single();
    if (jobErr || !job) {
      console.error(`[push-to-${adapter.provider}] job_not_found job=${job_id} err=${jobErr?.message}`);
      await writeJobEvent({
        jobId: job_id,
        type: evt('failed'),
        title: `${adapter.displayName} push failed`,
        body: `job_not_found: ${jobErr?.message ?? 'unknown'}`,
        metadata: { stage: 'load_job', error: jobErr?.message ?? null, provider: adapter.provider },
      });
      return jsonResponse(404, { error: 'job_not_found' });
    }

    const { data: integration } = await supabase
      .from('integrations')
      .select('*')
      .eq('electrician_id', job.electrician_id)
      .eq('provider', adapter.provider)
      .eq('status', 'connected')
      .maybeSingle();

    if (!integration) {
      console.log(`[push-to-${adapter.provider}] no_integration electrician=${job.electrician_id}`);
      await writeJobEvent({
        jobId: job_id,
        type: evt('skipped'),
        title: `${adapter.displayName} push skipped`,
        body: `No connected ${adapter.displayName} integration for this electrician.`,
        metadata: { reason: 'no_integration', electrician_id: job.electrician_id, provider: adapter.provider },
      });
      return jsonResponse(200, { skipped: 'no_integration' });
    }

    const persistIntegrationUpdate = async (
      partial: Partial<Pick<Integration, 'access_token' | 'refresh_token' | 'expires_at' | 'status'>>,
    ) => {
      await supabase.from('integrations').update(partial).eq('id', integration.id);
    };
    const fresh = await adapter.refreshIfNeeded({
      integration: integration as Integration,
      persistUpdate: persistIntegrationUpdate,
    });
    const apiBase = adapter.apiBase(fresh);

    // Provider-specific company info for diag context.
    const ctx = { integration: fresh, apiBase, token: fresh.access_token };
    const connectedCompany = await adapter.fetchConnectedCompany(ctx);
    console.log(`[push-to-${adapter.provider}] connected_company=${JSON.stringify(connectedCompany)}`);

    const externalIds = (job.external_ids ?? {}) as Record<string, any>;
    const existingProviderIds = externalIds[adapter.provider] ?? {};

    // Refund branches stay as-is — credit notes are a separate flow.
    if (kind === 'refund' && existingProviderIds.credit_note_id) {
      return jsonResponse(200, {
        skipped: 'already_credited',
        credit_note_id: existingProviderIds.credit_note_id,
      });
    }

    if (kind === 'refund') {
      console.log(`[push-to-${adapter.provider}] refund credit-note skipped (TODO) for job ${job_id}`);
      return jsonResponse(200, { ok: true, skipped: 'refund_todo', job_id });
    }

    // SPT-178 — kind='sent' is fully idempotent. If the invoice is
    // already on file we don't need to do anything: the eventual
    // kind='paid' webhook will handle markPaid + bills.
    if (kind === 'sent' && existingProviderIds.invoice_id) {
      await writeJobEvent({
        jobId: job_id,
        type: evt('skipped'),
        title: `${adapter.displayName} push: already sent`,
        body: `Invoice ${existingProviderIds.invoice_id} already pushed on a prior send; nothing to do.`,
        metadata: {
          reason: 'already_pushed',
          kind: 'sent',
          invoice_id: existingProviderIds.invoice_id,
          provider: adapter.provider,
        },
      });
      return jsonResponse(200, {
        skipped: 'already_pushed',
        kind: 'sent',
        invoice_id: existingProviderIds.invoice_id,
        invoice_url: existingProviderIds.invoice_url ?? null,
        connected_company: connectedCompany,
      });
    }

    if (!livePush) {
      console.log(
        `[push-to-${adapter.provider}] DRY RUN — ${adapter.provider.toUpperCase()}_LIVE_PUSH=false`,
      );
      await writeJobEvent({
        jobId: job_id,
        type: evt('skipped'),
        title: `${adapter.displayName} push: dry-run`,
        body: `${adapter.provider.toUpperCase()}_LIVE_PUSH=false; no real ${adapter.displayName} calls made.`,
        metadata: { reason: 'dry_run', api_base: apiBase, provider: adapter.provider },
      });
      return jsonResponse(200, { ok: true, dry_run: true, api_base: apiBase, job_id });
    }

    // ── Live push (granular idempotency) ──────────────────────────
    // SPT-178 — refactored from the previous "early-return on
    // existing invoice" model to a step-wise idempotent pipeline.
    // Each step short-circuits if the corresponding ref is already
    // in external_ids. This means a kind='sent' push can later be
    // followed by a kind='paid' push that picks up exactly where
    // 'sent' left off (creates payment + fee bills against the same
    // invoice ID), without duplicating any provider-side rows.
    const totalPounds = Number(job.invoice_amount ?? job.amount_paid ?? 0);
    const sourceQuote = job.official_quote || job.quote || {};
    const customerName: string | null = sourceQuote.customer_name ?? job.customer_name ?? null;
    const customerEmail: string | null = job.customer_email ?? null;
    const customerAddress: string | null = sourceQuote.customer_address ?? null;

    const updatedProviderIds: Record<string, any> = { ...existingProviderIds };

    // Step 1: contact — create on first push, reuse on subsequent.
    const contactRef: string =
      existingProviderIds.contact_url ??
      (await adapter.ensureContact({
        ...ctx,
        customer: { name: customerName, email: customerEmail, address: customerAddress },
      }));
    updatedProviderIds.contact_url = contactRef;

    // Step 2: invoice — create on first push, reuse on subsequent.
    let invoiceId: string;
    let invoiceUrl: string;
    const invoiceWasFreshlyCreated =
      !existingProviderIds.invoice_id || !existingProviderIds.invoice_url;
    if (existingProviderIds.invoice_id && existingProviderIds.invoice_url) {
      invoiceId = existingProviderIds.invoice_id;
      invoiceUrl = existingProviderIds.invoice_url;
    } else {
      const created = await adapter.pushInvoice({
        ...ctx,
        contactRef,
        job,
        totalPounds,
      });
      invoiceId = created.id;
      invoiceUrl = created.url;
      updatedProviderIds.invoice_id = invoiceId;
      updatedProviderIds.invoice_url = invoiceUrl;
    }

    // Step 3: markSent — provider-side idempotent (no-op if already
    // transitioned). Run on every call so a 'sent' push always lands
    // the invoice in the Sent state, even if a prior 'sent' push
    // crashed between pushInvoice and markSent.
    await adapter.markInvoiceSent({ ...ctx, invoiceUrl });

    // SPT-178 — kind='sent' exits here. Persist what we have and
    // emit a success event scoped to "sent".
    if (kind === 'sent') {
      await supabase
        .from('jobs')
        .update({
          external_ids: {
            ...externalIds,
            [adapter.provider]: updatedProviderIds,
          },
        })
        .eq('id', job_id);

      await writeJobEvent({
        jobId: job_id,
        type: evt('succeeded'),
        title: `${adapter.displayName} push completed (sent)`,
        body: `Invoice ${invoiceId} ${invoiceWasFreshlyCreated ? 'created' : 'reused'} and marked as sent. Payment + fee bills will follow on payment.`,
        metadata: {
          kind: 'sent',
          invoice_id: invoiceId,
          api_base: apiBase,
          connected_company: connectedCompany,
          provider: adapter.provider,
        },
      });

      return jsonResponse(200, {
        ok: true,
        kind: 'sent',
        provider: adapter.provider,
        invoice_id: invoiceId,
        api_base: apiBase,
        job_id,
        connected_company: connectedCompany,
      });
    }

    // Step 4: markPaid — only when no payment record exists yet.
    // payment_record_url is the canonical key; payment_explanation_url
    // is the legacy FA-specific name kept for back-compat.
    const alreadyPaidOnProvider =
      existingProviderIds.payment_record_url ||
      existingProviderIds.payment_explanation_url;
    let paymentResult: { payment_record_url?: string } | null = null;
    if (!alreadyPaidOnProvider) {
      let invoiceTotalPounds = totalPounds;
      if (invoiceTotalPounds <= 0) {
        const fetched = await adapter.fetchInvoiceTotal({ ...ctx, invoiceUrl });
        if (fetched && fetched > 0) invoiceTotalPounds = fetched;
      }
      if (invoiceTotalPounds > 0) {
        const paidOn = job.invoice_paid_at
          ? new Date(job.invoice_paid_at).toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10);
        paymentResult = await adapter.markInvoicePaid({
          ...ctx,
          invoiceUrl,
          grossValue: invoiceTotalPounds,
          paidOn,
        });
        if (paymentResult?.payment_record_url) {
          updatedProviderIds.payment_record_url = paymentResult.payment_record_url;
          if (adapter.provider === 'freeagent') {
            updatedProviderIds.payment_explanation_url = paymentResult.payment_record_url;
          }
        }
      }
    }

    // Step 5: fee bills — platform fee + referrer fee. Idempotent
    // per-bill on existence in external_ids. Failures are swallowed:
    // invoice + payment are the primary records and bills can be
    // retried out-of-band.
    const today = new Date().toISOString().slice(0, 10);
    const platformFeePence = Number(job.platform_fee_pence ?? 0);
    const referrerFeePence = Number(job.referrer_fee_pence ?? 0);

    let supplierRef: string | null = existingProviderIds.tradepals_supplier_url ?? null;
    const ensureTradePalsSupplier = async (): Promise<string> => {
      if (supplierRef) return supplierRef;
      supplierRef = await adapter.ensureContact({
        ...ctx,
        customer: { name: 'TradePals', email: 'fees@tradepals.co' },
      });
      return supplierRef;
    };

    let feeBillId: string | undefined = existingProviderIds.fee_bill_id;
    if (!feeBillId && platformFeePence > 0) {
      try {
        const ref = await ensureTradePalsSupplier();
        const bill = await adapter.pushBill({
          ...ctx,
          params: {
            contactRef: ref,
            totalPounds: platformFeePence / 100,
            reference: `TP-FEE-${String(job.id).slice(0, 8)}`,
            comment: `TradePals platform fee for job ${job.id}`,
            datedOn: today,
          },
        });
        feeBillId = bill.id;
      } catch (err: any) {
        console.error(`[push-to-${adapter.provider}] platform fee bill failed:`, err?.message || err);
      }
    }

    let referrerBillId: string | undefined = existingProviderIds.referrer_bill_id;
    if (!referrerBillId && referrerFeePence > 0) {
      try {
        const ref = await ensureTradePalsSupplier();
        const bill = await adapter.pushBill({
          ...ctx,
          params: {
            contactRef: ref,
            totalPounds: referrerFeePence / 100,
            reference: `TP-REF-${String(job.id).slice(0, 8)}`,
            comment: `Referrer fee for job ${job.id} (TradePals network)`,
            datedOn: today,
          },
        });
        referrerBillId = bill.id;
      } catch (err: any) {
        console.error(`[push-to-${adapter.provider}] referrer bill failed:`, err?.message || err);
      }
    }

    if (supplierRef) updatedProviderIds.tradepals_supplier_url = supplierRef;
    if (feeBillId) updatedProviderIds.fee_bill_id = feeBillId;
    if (referrerBillId) updatedProviderIds.referrer_bill_id = referrerBillId;

    await supabase
      .from('jobs')
      .update({
        external_ids: {
          ...externalIds,
          [adapter.provider]: updatedProviderIds,
        },
      })
      .eq('id', job_id);

    await writeJobEvent({
      jobId: job_id,
      type: evt('succeeded'),
      title: `${adapter.displayName} push completed`,
      body: `Invoice ${invoiceId} ${invoiceWasFreshlyCreated ? 'created' : 'reused'}${paymentResult ? ', payment recorded' : alreadyPaidOnProvider ? ', payment already on file' : ''}${feeBillId ? `, platform-fee bill ${feeBillId}` : ''}${referrerBillId ? `, referrer-fee bill ${referrerBillId}` : ''}.`,
      metadata: {
        kind: 'paid',
        invoice_id: invoiceId,
        invoice_was_freshly_created: invoiceWasFreshlyCreated,
        payment_record_url: paymentResult?.payment_record_url ?? null,
        fee_bill_id: feeBillId ?? null,
        referrer_bill_id: referrerBillId ?? null,
        api_base: apiBase,
        connected_company: connectedCompany,
        provider: adapter.provider,
      },
    });

    return jsonResponse(200, {
      ok: true,
      provider: adapter.provider,
      invoice_id: invoiceId,
      invoice_was_freshly_created: invoiceWasFreshlyCreated,
      fee_bill_id: feeBillId ?? null,
      referrer_bill_id: referrerBillId ?? null,
      api_base: apiBase,
      job_id,
      connected_company: connectedCompany,
    });
  } catch (err: any) {
    console.error(`[push-to-${adapter.provider}] error:`, err?.message || err);
    try {
      const failedJobId = (typeof reqBody?.job_id === 'string' ? reqBody.job_id : null);
      if (failedJobId) {
        await writeJobEvent({
          jobId: failedJobId,
          type: evt('failed'),
          title: `${adapter.displayName} push failed`,
          body: (err?.message || 'unknown').slice(0, 500),
          metadata: {
            error: err?.message ?? null,
            stack: err?.stack?.slice(0, 500) ?? null,
            provider: adapter.provider,
          },
        });
      }
    } catch (_) { /* logging best-effort */ }
    return jsonResponse(200, { ok: false, error: err?.message || 'unknown' });
  }
}
