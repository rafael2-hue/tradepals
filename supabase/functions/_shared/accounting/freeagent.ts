// SPT-190 — FreeAgent adapter. Extracted from the original
// push-to-freeagent edge function so the same code can be reused by
// the dispatcher pipeline (and so Xero / Sage adapters in SPT-191 /
// SPT-192 follow the same contract without duplicating ~600 lines of
// per-provider logic).
//
// All FreeAgent-specific knowledge lives here:
//   * OAuth token-refresh shape
//   * /v2/contacts search-by-email + create
//   * /v2/invoices create + transitions/mark_as_sent
//   * /v2/bank_transaction_explanations to flip invoice → Paid
//   * /v2/bills create for platform-fee + referrer-fee bills
//   * /v2/company name lookup for diag
//
// Anything generic (idempotency, event logging, integration row
// lookup, auth gating, diag-mode endpoints) belongs in pipeline.ts.

import type {
  AccountingAdapter,
  CompanyInfo,
  CustomerInfo,
  Integration,
  InvoiceHandle,
  MarkPaidResult,
  MarkSentResult,
} from './types.ts';

const CLIENT_ID = Deno.env.get('FREEAGENT_CLIENT_ID') ?? '';
const CLIENT_SECRET = Deno.env.get('FREEAGENT_CLIENT_SECRET') ?? '';

// SPT-171 — FreeAgent /v2/bills requires a category URL. Default to
// 285 (Bank/Finance Charges) which is part of FreeAgent's standard UK
// chart of accounts and present on every UK account incl. sandbox.
const FEE_CATEGORY_PATH =
  Deno.env.get('FREEAGENT_FEE_CATEGORY_PATH') ?? '/v2/categories/285';

function faHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'User-Agent': 'TradePals/1.0',
  };
}

// SPT-187 follow-up — match the regex in send-invoice + the client-side
// validators so client and server agree on what counts as valid.
function isValidEmail(email: string | null | undefined): email is string {
  return (
    typeof email === 'string' &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  );
}

export const freeagentAdapter: AccountingAdapter = {
  provider: 'freeagent',
  displayName: 'FreeAgent',

  apiBase(integration: Integration): string {
    return (
      (integration.metadata?.api_base as string | undefined) ??
      'https://api.sandbox.freeagent.com'
    );
  },

  async refreshIfNeeded({ integration, persistUpdate }): Promise<Integration> {
    if (!integration.expires_at || !integration.refresh_token) return integration;
    const expiry = new Date(integration.expires_at).getTime();
    const fiveMinutes = 5 * 60 * 1000;
    if (expiry - Date.now() > fiveMinutes) return integration;

    const apiBase =
      (integration.metadata?.api_base as string) ??
      'https://api.sandbox.freeagent.com';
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
    const json: any = await res.json();
    if (!res.ok || !json.access_token) {
      await persistUpdate({ status: 'broken' });
      throw new Error('refresh_failed');
    }

    const newExpiresAt = json.expires_in
      ? new Date(Date.now() + json.expires_in * 1000).toISOString()
      : null;

    const next = {
      ...integration,
      access_token: json.access_token as string,
      refresh_token: (json.refresh_token as string) ?? integration.refresh_token,
      expires_at: newExpiresAt,
    };
    await persistUpdate({
      access_token: next.access_token,
      refresh_token: next.refresh_token,
      expires_at: next.expires_at,
    });
    return next;
  },

  async ensureContact({ apiBase, token, customer }): Promise<string> {
    const headers = faHeaders(token);
    const validEmail = isValidEmail(customer.email) ? customer.email!.trim() : null;
    if (customer.email && !validEmail) {
      console.warn(
        `[freeagent] dropping malformed email='${customer.email}' for FA contact creation`,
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
  },

  async pushInvoice({ apiBase, token, contactRef, job, totalPounds }): Promise<InvoiceHandle> {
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
          contact: contactRef,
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
  },

  async markInvoiceSent({ apiBase: _apiBase, token, invoiceUrl }): Promise<MarkSentResult> {
    try {
      // FA uses PUT for invoice state transitions per their v2 docs.
      const res = await fetch(`${invoiceUrl}/transitions/mark_as_sent`, {
        method: 'PUT',
        headers: faHeaders(token),
      });
      const text = await res.text();
      if (!res.ok && res.status !== 422) {
        console.error(`[freeagent] mark_as_sent failed ${res.status}: ${text.slice(0, 200)}`);
        return { ok: false, status: res.status, body: text.slice(0, 200) };
      }
      return { ok: true, status: res.status, body: text.slice(0, 200) };
    } catch (err: any) {
      console.error('[freeagent] mark_as_sent threw:', err?.message || err);
      return { ok: false };
    }
  },

  /**
   * SPT-177 — flip a Sent FA invoice to Paid by creating a
   * bank-transaction-explanation against the user's first bank
   * account. FA doesn't expose a direct mark_as_paid transition;
   * their data model requires a payment record.
   */
  async markInvoicePaid({ apiBase, token, invoiceUrl, grossValue, paidOn }): Promise<MarkPaidResult | null> {
    try {
      const baRes = await fetch(`${apiBase}/v2/bank_accounts`, {
        headers: faHeaders(token),
      });
      if (!baRes.ok) {
        console.error(`[freeagent] bank_accounts list failed: ${baRes.status}`);
        return null;
      }
      const baJson = await baRes.json();
      const bankAccountUrl = baJson?.bank_accounts?.[0]?.url as string | undefined;
      if (!bankAccountUrl) {
        console.error('[freeagent] no bank account on connected FA');
        return null;
      }

      const explRes = await fetch(`${apiBase}/v2/bank_transaction_explanations`, {
        method: 'POST',
        headers: faHeaders(token),
        body: JSON.stringify({
          bank_transaction_explanation: {
            bank_account: bankAccountUrl,
            dated_on: paidOn,
            gross_value: grossValue.toFixed(2),
            paid_invoice: invoiceUrl,
            description: 'Stripe payment via TradePals',
          },
        }),
      });
      if (!explRes.ok) {
        const text = await explRes.text();
        console.error(`[freeagent] explanation failed ${explRes.status}: ${text.slice(0, 300)}`);
        return null;
      }
      const ej = await explRes.json();
      const explanationUrl = ej?.bank_transaction_explanation?.url as string | undefined;
      if (!explanationUrl) return null;
      return { payment_record_url: explanationUrl };
    } catch (err: any) {
      console.error('[freeagent] markInvoicePaid threw:', err?.message || err);
      return null;
    }
  },

  async pushBill({ apiBase, token, params }) {
    const res = await fetch(`${apiBase}/v2/bills`, {
      method: 'POST',
      headers: faHeaders(token),
      body: JSON.stringify({
        bill: {
          contact: params.contactRef,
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
  },

  async fetchInvoiceTotal({ token, invoiceUrl }): Promise<number | null> {
    try {
      const res = await fetch(invoiceUrl, { headers: faHeaders(token) });
      if (!res.ok) return null;
      const json = await res.json();
      const tv = Number(json?.invoice?.total_value ?? 0);
      return tv > 0 ? tv : null;
    } catch {
      return null;
    }
  },

  async fetchConnectedCompany({ apiBase, token }): Promise<CompanyInfo | null> {
    try {
      const res = await fetch(`${apiBase}/v2/company`, {
        headers: faHeaders(token),
      });
      if (!res.ok) return null;
      const json = await res.json();
      return {
        name: json?.company?.name ?? null,
        type: json?.company?.type ?? null,
        identifier: json?.company?.subdomain ?? null,
      };
    } catch {
      return null;
    }
  },
};
