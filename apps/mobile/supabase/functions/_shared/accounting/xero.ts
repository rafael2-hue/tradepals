// SPT-191 — Xero adapter. Built on the SPT-190 AccountingAdapter
// shape. End-to-end behaviour is parallel to the FreeAgent adapter —
// the pipeline (auth gate, idempotency, event logging, diag modes)
// stays in pipeline.ts and dispatches to the methods here for any
// per-provider API call.
//
// Xero API specifics that differ from FreeAgent:
//
//   * **OAuth 2.0 with PKCE.** Token URL is identity.xero.com.
//     Refresh tokens are single-use and rotate on every refresh, so
//     persistUpdate must run on every refresh — losing the rotated
//     token means the integration breaks.
//
//   * **Tenants.** A Xero login can have access to multiple
//     organisations ('tenants'). The `xero-tenant-id` header is
//     required on every Accounting API request. We capture the chosen
//     tenant during OAuth callback and store it in
//     `integrations.metadata.tenant_id` (+ `tenant_name` for diag).
//     Phase 1 picks the first tenant returned by /connections; a
//     multi-tenant picker UI is out-of-scope here.
//
//   * **Bills are invoices with Type=ACCPAY.** Xero unifies sales
//     and purchase invoices into one /Invoices endpoint with a Type
//     discriminator. ACCREC = sales (customer invoice), ACCPAY =
//     purchase (a bill against TradePals).
//
//   * **No mark_as_sent transition.** Xero invoices created with
//     Status=AUTHORISED are immediately Sent (Authorised in their
//     terminology). markInvoiceSent is a no-op since pushInvoice
//     already sets the right status.
//
//   * **Payments record via /Payments endpoint.** To flip an invoice
//     to Paid, POST a Payment object referencing the Invoice + an
//     Account. We use a synthetic 'TradePals Stripe Clearing'
//     account; if absent, fall back to the first BANK-type account.
//
//   * **Contact unification.** Customers and suppliers are both
//     Contacts; the same `TradePals` contact is used as supplier
//     for our fee Bills.

import type {
  AccountingAdapter,
  CompanyInfo,
  Integration,
  InvoiceHandle,
  MarkPaidResult,
  MarkSentResult,
} from './types.ts';

const CLIENT_ID = Deno.env.get('XERO_CLIENT_ID') ?? '';
const CLIENT_SECRET = Deno.env.get('XERO_CLIENT_SECRET') ?? '';

// Xero's accounting API base. There's no separate sandbox URL the
// way FA has — Xero's Demo Company is simulated within the live API.
const XERO_API_BASE =
  Deno.env.get('XERO_API_BASE') ?? 'https://api.xero.com/api.xro/2.0';

const XERO_IDENTITY_BASE =
  Deno.env.get('XERO_IDENTITY_BASE') ?? 'https://identity.xero.com';

function xeroHeaders(token: string, tenantId: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    'xero-tenant-id': tenantId,
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'User-Agent': 'TradePals/1.0',
  };
}

function isValidEmail(email: string | null | undefined): email is string {
  return (
    typeof email === 'string' &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  );
}

function tenantId(integration: Integration): string {
  const t = integration.metadata?.tenant_id;
  if (typeof t !== 'string' || !t) {
    throw new Error('xero: integration missing metadata.tenant_id — re-connect required');
  }
  return t;
}

export const xeroAdapter: AccountingAdapter = {
  provider: 'xero',
  displayName: 'Xero',

  apiBase(_integration: Integration): string {
    return XERO_API_BASE;
  },

  async refreshIfNeeded({ integration, persistUpdate }): Promise<Integration> {
    if (!integration.expires_at || !integration.refresh_token) return integration;
    const expiry = new Date(integration.expires_at).getTime();
    const fiveMinutes = 5 * 60 * 1000;
    if (expiry - Date.now() > fiveMinutes) return integration;

    const basic = btoa(`${CLIENT_ID}:${CLIENT_SECRET}`);
    const res = await fetch(`${XERO_IDENTITY_BASE}/connect/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: integration.refresh_token,
      }).toString(),
    });
    const json: any = await res.json();
    if (!res.ok || !json.access_token) {
      await persistUpdate({ status: 'broken' });
      throw new Error('xero refresh_failed');
    }

    // Xero refresh tokens rotate on every refresh — must persist the
    // new one or the integration breaks on the next call.
    const newExpiresAt = json.expires_in
      ? new Date(Date.now() + json.expires_in * 1000).toISOString()
      : null;

    const next: Integration = {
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

  async ensureContact({ integration, apiBase, token, customer }): Promise<string> {
    const validEmail = isValidEmail(customer.email) ? customer.email!.trim() : null;
    if (customer.email && !validEmail) {
      console.warn(
        `[xero] dropping malformed email='${customer.email}' for Xero contact creation`,
      );
    }

    const tenant = tenantId(integration);

    const headers = xeroHeaders(token, tenant);

    if (validEmail) {
      // Xero search via Where parameter on /Contacts.
      const where = encodeURIComponent(`EmailAddress=="${validEmail}"`);
      const search = await fetch(`${apiBase}/Contacts?where=${where}`, { headers });
      if (search.ok) {
        const data = await search.json();
        const match = (data?.Contacts ?? [])[0];
        if (match?.ContactID) return match.ContactID as string;
      }
    }

    const fullName = (customer.name ?? '').trim() || 'Customer';
    const create = await fetch(`${apiBase}/Contacts`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        Contacts: [
          {
            Name: fullName,
            EmailAddress: validEmail || undefined,
            Addresses: customer.address
              ? [{ AddressType: 'POBOX', AddressLine1: customer.address }]
              : undefined,
          },
        ],
      }),
    });
    if (!create.ok) {
      const text = await create.text();
      throw new Error(`xero ensureContact failed ${create.status}: ${text.slice(0, 300)}`);
    }
    const data = await create.json();
    const contactId = (data?.Contacts ?? [])[0]?.ContactID;
    if (!contactId) throw new Error('xero ensureContact: no ContactID returned');
    return contactId as string;
  },

  async pushInvoice({ integration, apiBase, token, contactRef, job, totalPounds }): Promise<InvoiceHandle> {
    const tenant = tenantId(integration);
    const headers = xeroHeaders(token, tenant);
    const sourceQuote = job.official_quote || job.quote || {};
    const lineItems: any[] = sourceQuote.line_items ?? [];
    const materials: any[] = (sourceQuote.materials ?? []).filter(Boolean);

    const items: any[] = [];
    lineItems.forEach((li) => {
      items.push({
        Description: li.description || 'Electrical work',
        Quantity: 1,
        UnitAmount: Number(li.estimated_cost ?? 0),
        AccountCode: '200', // Sales (Xero default chart)
      });
    });
    materials.forEach((m) => {
      items.push({
        Description: m.name || 'Material',
        Quantity: Number(m.quantity ?? 1),
        UnitAmount: Number(m.estimated_cost ?? 0),
        AccountCode: '200',
      });
    });
    if (items.length === 0) {
      items.push({
        Description: sourceQuote.job_summary || 'Electrical work',
        Quantity: 1,
        UnitAmount: totalPounds,
        AccountCode: '200',
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    const res = await fetch(`${apiBase}/Invoices`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        Invoices: [
          {
            Type: 'ACCREC',
            Contact: { ContactID: contactRef },
            Date: today,
            DueDate: today,
            LineItems: items,
            Status: 'AUTHORISED', // Xero's equivalent of "Sent" — visible in default UI list
            Reference: `TradePals job ${job.id}`,
            CurrencyCode: 'GBP',
          },
        ],
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`xero pushInvoice failed ${res.status}: ${text.slice(0, 300)}`);
    }
    const data = await res.json();
    const inv = (data?.Invoices ?? [])[0];
    if (!inv?.InvoiceID) throw new Error('xero pushInvoice: no InvoiceID returned');
    const id = inv.InvoiceID as string;
    return { id, url: `${apiBase}/Invoices/${id}` };
  },

  async markInvoiceSent(_args): Promise<MarkSentResult> {
    // No-op for Xero — pushInvoice already sets Status=AUTHORISED
    // which is the user-facing "Sent" state. Returning ok keeps the
    // pipeline's idempotency-skip path happy.
    return { ok: true, status: 200 };
  },

  async markInvoicePaid({ integration, apiBase, token, invoiceUrl, grossValue, paidOn }): Promise<MarkPaidResult | null> {
    try {
      const tenant = tenantId(integration);
      const headers = xeroHeaders(token, tenant);

      // Find an account that accepts invoice payments. Order of
      // preference:
      //   1. BANK-type with EnablePaymentsToAccount=true (the Xero
      //      norm — sandbox/Demo Company always has at least one)
      //   2. Any account with EnablePaymentsToAccount=true (covers
      //      orgs with no bank account that have manually flagged
      //      a current asset / clearing account for payments)
      //   3. Any BANK account regardless of EnablePaymentsToAccount
      //      (last resort — Xero will accept a payment to any BANK
      //      account even if the flag is off)
      // If still nothing, log + return null so the upstream pipeline
      // logs `xero_push_skipped` rather than throwing.
      const acctRes = await fetch(`${apiBase}/Accounts`, { headers });
      if (!acctRes.ok) {
        console.error(`[xero] /Accounts list failed: ${acctRes.status}`);
        return null;
      }
      const acctJson = await acctRes.json();
      const accounts: any[] = acctJson?.Accounts ?? [];
      const pickAccount = () => {
        const bankWithPayments = accounts.find(
          (a) => a.Type === 'BANK' && a.EnablePaymentsToAccount === true,
        );
        if (bankWithPayments) return bankWithPayments;
        const anyWithPayments = accounts.find((a) => a.EnablePaymentsToAccount === true);
        if (anyWithPayments) return anyWithPayments;
        const anyBank = accounts.find((a) => a.Type === 'BANK');
        return anyBank ?? null;
      };
      const account = pickAccount();
      const accountId = account?.AccountID;
      if (!accountId) {
        console.error(
          '[xero] no payment-capable account found. Org has ' +
            accounts.length +
            ' total accounts; user needs to add a bank account or enable payments on a current asset account.',
        );
        return null;
      }
      console.log(
        `[xero] markInvoicePaid using account ${account.Code} ` +
          `(${account.Name}, type=${account.Type}, payments=${account.EnablePaymentsToAccount})`,
      );

      // Extract InvoiceID from the URL (we constructed it ourselves so
      // the format is known).
      const invoiceId = invoiceUrl.split('/').pop();
      const res = await fetch(`${apiBase}/Payments`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          Payments: [
            {
              Invoice: { InvoiceID: invoiceId },
              Account: { AccountID: accountId },
              Date: paidOn,
              Amount: grossValue,
              Reference: 'Stripe payment via TradePals',
            },
          ],
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        console.error(`[xero] Payment create failed ${res.status}: ${text.slice(0, 300)}`);
        return null;
      }
      const data = await res.json();
      const paymentId = (data?.Payments ?? [])[0]?.PaymentID;
      if (!paymentId) return null;
      return { payment_record_url: `${apiBase}/Payments/${paymentId}` };
    } catch (err: any) {
      console.error('[xero] markInvoicePaid threw:', err?.message || err);
      return null;
    }
  },

  async pushBill({ integration, apiBase, token, params }) {
    const tenant = tenantId(integration);
    const headers = xeroHeaders(token, tenant);
    const res = await fetch(`${apiBase}/Invoices`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        Invoices: [
          {
            Type: 'ACCPAY', // Bill (purchase invoice)
            Contact: { ContactID: params.contactRef },
            Date: params.datedOn,
            DueDate: params.datedOn,
            Reference: params.reference,
            Status: 'AUTHORISED',
            CurrencyCode: 'GBP',
            LineItems: [
              {
                Description: params.comment,
                Quantity: 1,
                UnitAmount: params.totalPounds,
                AccountCode: '404', // Bank Fees (Xero default chart)
              },
            ],
          },
        ],
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`xero pushBill failed ${res.status}: ${text.slice(0, 300)}`);
    }
    const data = await res.json();
    const inv = (data?.Invoices ?? [])[0];
    if (!inv?.InvoiceID) throw new Error('xero pushBill: no InvoiceID returned');
    const id = inv.InvoiceID as string;
    return { id, url: `${apiBase}/Invoices/${id}` };
  },

  async fetchInvoiceTotal({ integration, apiBase, token, invoiceUrl }): Promise<number | null> {
    try {
      const tenant = tenantId(integration);
      const headers = xeroHeaders(token, tenant);
      const invoiceId = invoiceUrl.split('/').pop();
      const res = await fetch(`${apiBase}/Invoices/${invoiceId}`, { headers });
      if (!res.ok) return null;
      const json = await res.json();
      const tv = Number((json?.Invoices ?? [])[0]?.Total ?? 0);
      return tv > 0 ? tv : null;
    } catch {
      return null;
    }
  },

  async fetchConnectedCompany({ integration, apiBase, token }): Promise<CompanyInfo | null> {
    try {
      const tenant = tenantId(integration);
      const headers = xeroHeaders(token, tenant);
      const res = await fetch(`${apiBase}/Organisation`, { headers });
      if (!res.ok) return null;
      const json = await res.json();
      const org = (json?.Organisations ?? [])[0];
      return {
        name: org?.Name ?? null,
        type: org?.OrganisationType ?? null,
        identifier: org?.ShortCode ?? null,
      };
    } catch {
      return null;
    }
  },
};

// Helper kept on the module object for the OAuth callback edge fn —
// avoids it having to know the Identity URL conventions.
export const xeroOAuth = {
  identityBase: XERO_IDENTITY_BASE,
  apiBase: XERO_API_BASE,
  clientId: CLIENT_ID,
  clientSecret: CLIENT_SECRET,
};
