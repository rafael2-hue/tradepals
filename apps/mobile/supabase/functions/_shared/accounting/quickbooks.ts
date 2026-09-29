// SPT-155 / SPT-191 follow-up — QuickBooks Online adapter. Built on
// the SPT-190 AccountingAdapter shape; the pipeline (auth gate,
// idempotency, event logging, diag modes) is shared via pipeline.ts
// and dispatches to this adapter for any per-provider API call.
//
// QuickBooks Online specifics that differ from FreeAgent / Xero:
//
//   * **OAuth 2.0 with realmId.** When the user authorises us, the
//     callback receives a `realmId` query param identifying the
//     specific QuickBooks Company they connected. Every subsequent
//     API call goes to /v3/company/{realmId}/<resource>. We stash
//     realmId in `integrations.metadata.realm_id` (parallel to
//     Xero's tenant_id pattern).
//
//   * **Sandbox vs production base URLs.** QBO has separate hosts
//     (`sandbox-quickbooks.api.intuit.com` vs
//     `quickbooks.api.intuit.com`). Switched via env var so we can
//     test against sandbox without a code change.
//
//   * **Customer + Vendor are separate resources** (not unified
//     Contacts like Xero). We use `Customer` for the buyer of an
//     invoice and `Vendor` for the supplier of a Bill — our
//     'TradePals' fee-bill supplier is a Vendor, not a Customer.
//
//   * **Invoice doesn't have a 'Sent' transition.** QBO invoices
//     default to 'Sent' status when created with EmailStatus=
//     EmailSent, but the more reliable signal is just creating
//     the invoice — it shows up in the Invoices list immediately.
//     markInvoiceSent is a no-op here.
//
//   * **Payments via /payment endpoint.** Apply the customer's
//     payment to their open invoice via a Payment object that
//     references the InvoiceId via Line.LinkedTxn[]. Once posted,
//     QBO flips the invoice to 'Paid' automatically.
//
//   * **Bills (purchases) are POST /bill.** Different shape from
//     invoices: VendorRef + Line[] with AccountBasedExpenseLineDetail
//     pointing at a Bank Charges expense account.
//
//   * **Account discovery.** We need:
//       - An Income account for the invoice line items (Type=Income)
//       - A Bank account to post the payment to (Type=Bank)
//       - An Expense account for the platform-fee bill
//         (AccountSubType=BankCharges or generic Expense)
//     Picked by querying /v3/company/{realmId}/query?query=SELECT *
//     FROM Account WHERE ... LIMIT 1.

import type {
  AccountingAdapter,
  CompanyInfo,
  Integration,
  InvoiceHandle,
  MarkPaidResult,
  MarkSentResult,
} from './types.ts';

const CLIENT_ID = Deno.env.get('QUICKBOOKS_CLIENT_ID') ?? '';
const CLIENT_SECRET = Deno.env.get('QUICKBOOKS_CLIENT_SECRET') ?? '';

const QBO_API_BASE =
  Deno.env.get('QUICKBOOKS_API_BASE') ?? 'https://sandbox-quickbooks.api.intuit.com';

const QBO_TOKEN_URL =
  Deno.env.get('QUICKBOOKS_TOKEN_URL') ?? 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';

function qboHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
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

function realmId(integration: Integration): string {
  const r = integration.metadata?.realm_id;
  if (typeof r !== 'string' || !r) {
    throw new Error('quickbooks: integration missing metadata.realm_id — re-connect required');
  }
  return r;
}

/**
 * Run a QBO query (`SELECT * FROM X WHERE ...`) and return the rows.
 * QBO returns results under a property keyed by the entity name, e.g.
 * { QueryResponse: { Customer: [...], maxResults, startPosition } }.
 */
async function qboQuery<T = any>(
  apiBase: string,
  realm: string,
  token: string,
  query: string,
  entityKey: string,
): Promise<T[]> {
  const url = `${apiBase}/v3/company/${realm}/query?query=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: qboHeaders(token) });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`qbo query failed ${res.status}: ${text.slice(0, 300)}`);
  }
  const json = await res.json();
  return (json?.QueryResponse?.[entityKey] ?? []) as T[];
}

export const quickbooksAdapter: AccountingAdapter = {
  provider: 'quickbooks',
  displayName: 'QuickBooks',

  apiBase(_integration: Integration): string {
    return QBO_API_BASE;
  },

  async refreshIfNeeded({ integration, persistUpdate }): Promise<Integration> {
    if (!integration.expires_at || !integration.refresh_token) return integration;
    const expiry = new Date(integration.expires_at).getTime();
    const fiveMinutes = 5 * 60 * 1000;
    if (expiry - Date.now() > fiveMinutes) return integration;

    const basic = btoa(`${CLIENT_ID}:${CLIENT_SECRET}`);
    const res = await fetch(QBO_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: integration.refresh_token,
      }).toString(),
    });
    const json: any = await res.json();
    if (!res.ok || !json.access_token) {
      await persistUpdate({ status: 'broken' });
      throw new Error('quickbooks refresh_failed');
    }

    // QBO refresh tokens DO rotate occasionally (after ~100 days).
    // Persist the new one whenever the response carries one.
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
    const realm = realmId(integration);
    const validEmail = isValidEmail(customer.email) ? customer.email!.trim() : null;
    if (customer.email && !validEmail) {
      console.warn(
        `[quickbooks] dropping malformed email='${customer.email}' for QBO Customer creation`,
      );
    }

    // Determine if this is a customer (named anything) or our
    // 'TradePals' platform-fee supplier (Vendor in QBO terms). The
    // pipeline calls ensureContact for both — we discriminate by
    // name to pick the right entity.
    const isPlatformVendor = (customer.name ?? '').trim() === 'TradePals';
    const entity = isPlatformVendor ? 'Vendor' : 'Customer';

    if (validEmail) {
      const where = `PrimaryEmailAddr = '${validEmail.replace(/'/g, "''")}'`;
      try {
        const rows = await qboQuery<any>(apiBase, realm, token, `SELECT * FROM ${entity} WHERE ${where}`, entity);
        if (rows[0]?.Id) return `${entity}:${rows[0].Id}`;
      } catch (err: any) {
        // Fall through to create — QBO returns 400 on some queries
        // (e.g. unindexed email column on free-tier orgs).
        console.warn(`[quickbooks] ${entity} search failed:`, err?.message);
      }
    }

    const fullName = (customer.name ?? '').trim() || 'Customer';
    const createUrl = `${apiBase}/v3/company/${realm}/${entity.toLowerCase()}`;
    const body: any = {
      DisplayName: fullName,
      ...(validEmail ? { PrimaryEmailAddr: { Address: validEmail } } : {}),
      ...(customer.address
        ? { BillAddr: { Line1: customer.address } }
        : {}),
    };
    const res = await fetch(createUrl, {
      method: 'POST',
      headers: qboHeaders(token),
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`qbo ensureContact (${entity}) failed ${res.status}: ${text.slice(0, 300)}`);
    }
    const data = await res.json();
    const id = data?.[entity]?.Id;
    if (!id) throw new Error(`qbo ensureContact: no ${entity}.Id returned`);
    // Prefix with entity so downstream pushInvoice / pushBill can
    // tell whether the ref is a Customer or a Vendor without
    // re-querying — the QBO Invoice / Bill payloads need different
    // ref shapes (CustomerRef vs VendorRef).
    return `${entity}:${id}`;
  },

  async pushInvoice({ integration, apiBase, token, contactRef, job, totalPounds }): Promise<InvoiceHandle> {
    const realm = realmId(integration);
    const customerId = contactRef.startsWith('Customer:') ? contactRef.slice('Customer:'.length) : contactRef;

    // Find an Income account for the line items. QBO's Sample
    // Company has 'Sales of Product Income' (id varies by org), so
    // we just pick the first Type=Income account.
    const incomeAccounts = await qboQuery<any>(
      apiBase,
      realm,
      token,
      "SELECT * FROM Account WHERE AccountType = 'Income' MAXRESULTS 1",
      'Account',
    );
    const incomeAccountId = incomeAccounts[0]?.Id;
    if (!incomeAccountId) {
      throw new Error('qbo pushInvoice: no Income account found in chart of accounts');
    }

    const sourceQuote = job.official_quote || job.quote || {};
    const lineItems: any[] = sourceQuote.line_items ?? [];
    const materials: any[] = (sourceQuote.materials ?? []).filter(Boolean);

    const lines: any[] = [];
    lineItems.forEach((li) => {
      lines.push({
        Amount: Number(li.estimated_cost ?? 0),
        DetailType: 'SalesItemLineDetail',
        Description: li.description || 'Electrical work',
        SalesItemLineDetail: {
          ItemAccountRef: { value: incomeAccountId },
        },
      });
    });
    materials.forEach((m) => {
      lines.push({
        Amount: Number(m.estimated_cost ?? 0) * Number(m.quantity ?? 1),
        DetailType: 'SalesItemLineDetail',
        Description: m.name || 'Material',
        SalesItemLineDetail: {
          ItemAccountRef: { value: incomeAccountId },
        },
      });
    });
    if (lines.length === 0) {
      lines.push({
        Amount: totalPounds,
        DetailType: 'SalesItemLineDetail',
        Description: sourceQuote.job_summary || 'Electrical work',
        SalesItemLineDetail: {
          ItemAccountRef: { value: incomeAccountId },
        },
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    const url = `${apiBase}/v3/company/${realm}/invoice`;
    const res = await fetch(url, {
      method: 'POST',
      headers: qboHeaders(token),
      body: JSON.stringify({
        CustomerRef: { value: customerId },
        TxnDate: today,
        DueDate: today,
        Line: lines,
        CurrencyRef: { value: 'GBP' },
        DocNumber: undefined, // Let QBO auto-number
        PrivateNote: `TradePals job ${job.id}`,
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`qbo pushInvoice failed ${res.status}: ${text.slice(0, 300)}`);
    }
    const data = await res.json();
    const id = data?.Invoice?.Id;
    if (!id) throw new Error('qbo pushInvoice: no Invoice.Id returned');
    return { id, url: `${apiBase}/v3/company/${realm}/invoice/${id}` };
  },

  async markInvoiceSent(_args): Promise<MarkSentResult> {
    // No-op for QBO — invoices are immediately visible in the user's
    // Invoices list on creation. There's no 'Sent' transition.
    return { ok: true, status: 200 };
  },

  async markInvoicePaid({ integration, apiBase, token, invoiceUrl, grossValue, paidOn }): Promise<MarkPaidResult | null> {
    try {
      const realm = realmId(integration);
      const invoiceId = invoiceUrl.split('/').pop();
      if (!invoiceId) return null;

      // Need both:
      //   - The Customer the invoice is for (look up via the
      //     invoice itself; saves us threading it from pipeline)
      //   - A Bank account to deposit the payment to
      const invRes = await fetch(`${apiBase}/v3/company/${realm}/invoice/${invoiceId}`, {
        headers: qboHeaders(token),
      });
      if (!invRes.ok) {
        console.error(`[quickbooks] invoice fetch failed: ${invRes.status}`);
        return null;
      }
      const invJson = await invRes.json();
      const customerId = invJson?.Invoice?.CustomerRef?.value;
      if (!customerId) {
        console.error('[quickbooks] invoice has no CustomerRef.value');
        return null;
      }

      const bankAccounts = await qboQuery<any>(
        apiBase,
        realm,
        token,
        "SELECT * FROM Account WHERE AccountType = 'Bank' MAXRESULTS 1",
        'Account',
      );
      const bankAccountId = bankAccounts[0]?.Id;
      if (!bankAccountId) {
        console.error('[quickbooks] no Bank-type account in chart of accounts');
        return null;
      }
      console.log(
        `[quickbooks] markInvoicePaid using account ${bankAccounts[0]?.Name} (id=${bankAccountId})`,
      );

      // POST a Payment against the invoice. LinkedTxn applies the
      // amount to the invoice; QBO flips status to Paid when the
      // sum of payments >= invoice total.
      const url = `${apiBase}/v3/company/${realm}/payment`;
      const res = await fetch(url, {
        method: 'POST',
        headers: qboHeaders(token),
        body: JSON.stringify({
          CustomerRef: { value: customerId },
          DepositToAccountRef: { value: bankAccountId },
          TotalAmt: grossValue,
          TxnDate: paidOn,
          PrivateNote: 'Stripe payment via TradePals',
          Line: [
            {
              Amount: grossValue,
              LinkedTxn: [{ TxnId: invoiceId, TxnType: 'Invoice' }],
            },
          ],
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        console.error(`[quickbooks] payment create failed ${res.status}: ${text.slice(0, 300)}`);
        return null;
      }
      const data = await res.json();
      const paymentId = data?.Payment?.Id;
      if (!paymentId) return null;
      return { payment_record_url: `${apiBase}/v3/company/${realm}/payment/${paymentId}` };
    } catch (err: any) {
      console.error('[quickbooks] markInvoicePaid threw:', err?.message || err);
      return null;
    }
  },

  async pushBill({ integration, apiBase, token, params }) {
    const realm = realmId(integration);
    const vendorId = params.contactRef.startsWith('Vendor:')
      ? params.contactRef.slice('Vendor:'.length)
      : params.contactRef;

    // Pick an expense account. Prefer Bank Charges if present,
    // otherwise any Expense-type account.
    const expenseAccounts = await qboQuery<any>(
      apiBase,
      realm,
      token,
      "SELECT * FROM Account WHERE AccountType = 'Expense' MAXRESULTS 50",
      'Account',
    );
    const bankCharges = expenseAccounts.find(
      (a) =>
        a.AccountSubType === 'BankCharges' ||
        /bank charge|fee/i.test(a.Name ?? ''),
    );
    const expenseAccountId = bankCharges?.Id ?? expenseAccounts[0]?.Id;
    if (!expenseAccountId) {
      throw new Error('qbo pushBill: no Expense account found');
    }

    const url = `${apiBase}/v3/company/${realm}/bill`;
    const res = await fetch(url, {
      method: 'POST',
      headers: qboHeaders(token),
      body: JSON.stringify({
        VendorRef: { value: vendorId },
        TxnDate: params.datedOn,
        DueDate: params.datedOn,
        DocNumber: params.reference,
        PrivateNote: params.comment,
        CurrencyRef: { value: 'GBP' },
        Line: [
          {
            Amount: params.totalPounds,
            DetailType: 'AccountBasedExpenseLineDetail',
            Description: params.comment,
            AccountBasedExpenseLineDetail: {
              AccountRef: { value: expenseAccountId },
            },
          },
        ],
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`qbo pushBill failed ${res.status}: ${text.slice(0, 300)}`);
    }
    const data = await res.json();
    const id = data?.Bill?.Id;
    if (!id) throw new Error('qbo pushBill: no Bill.Id returned');
    return { id, url: `${apiBase}/v3/company/${realm}/bill/${id}` };
  },

  async fetchInvoiceTotal({ integration, apiBase, token, invoiceUrl }): Promise<number | null> {
    try {
      const realm = realmId(integration);
      const invoiceId = invoiceUrl.split('/').pop();
      const res = await fetch(`${apiBase}/v3/company/${realm}/invoice/${invoiceId}`, {
        headers: qboHeaders(token),
      });
      if (!res.ok) return null;
      const json = await res.json();
      const tv = Number(json?.Invoice?.TotalAmt ?? 0);
      return tv > 0 ? tv : null;
    } catch {
      return null;
    }
  },

  async fetchConnectedCompany({ integration, apiBase, token }): Promise<CompanyInfo | null> {
    try {
      const realm = realmId(integration);
      const res = await fetch(
        `${apiBase}/v3/company/${realm}/companyinfo/${realm}`,
        { headers: qboHeaders(token) },
      );
      if (!res.ok) return null;
      const json = await res.json();
      const info = json?.CompanyInfo;
      return {
        name: info?.CompanyName ?? null,
        type: info?.LegalName ?? null,
        identifier: realm,
      };
    } catch {
      return null;
    }
  },
};
