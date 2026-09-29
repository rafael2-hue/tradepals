// SPT-190 — provider-agnostic types for accounting integrations
// (FreeAgent / Xero / Sage / QuickBooks / Wave). Each provider ships
// an `AccountingAdapter` implementation; the shared pipeline.ts
// dispatches to it for any per-provider API call.

export type ProviderId =
  | 'freeagent'
  | 'xero'
  | 'sage'
  | 'quickbooks'
  | 'wave';

export type IntegrationStatus = 'connected' | 'broken' | 'disconnected';

/**
 * Mirror of the public.integrations row shape. Adapter implementations
 * read access_token / refresh_token from here and may persist updates
 * via the supabase client (passed through pipeline). `metadata` is the
 * provider-scoped scratch space (api_base, tenant_id, business_id…).
 */
export type Integration = {
  id: string;
  electrician_id: string;
  provider: ProviderId;
  access_token: string;
  refresh_token: string | null;
  expires_at: string | null;
  account_id: string | null;
  status: IntegrationStatus;
  metadata: Record<string, unknown>;
};

/**
 * What an accounting provider needs to know to create/find a contact
 * for a customer. Providers will turn this into their own contact
 * shape (FA splits first/last; Xero just has Name; Sage uses
 * contact_type_ids…).
 */
export type CustomerInfo = {
  name?: string | null;
  email?: string | null;
  address?: string | null;
};

/**
 * Result of pushInvoice — provider-agnostic handle for the new
 * invoice. `url` is the full provider URL (FA returns these as URLs;
 * Xero returns IDs that we'll wrap into a self-link; same shape for
 * downstream callers).
 */
export type InvoiceHandle = {
  id: string;
  url: string;
};

export type BillHandle = {
  id: string;
  url: string;
};

export type MarkSentResult = {
  ok: boolean;
  status?: number;
  body?: string;
};

export type MarkPaidResult = {
  /**
   * Provider-specific URL/identifier for whatever record was created
   * to mark the invoice as paid (FA: bank_transaction_explanation;
   * Xero: payment record; Sage: contact_payment).
   */
  payment_record_url: string;
};

export type PushBillParams = {
  /** Supplier contact reference returned by ensureContact for the platform contact ('TradePals'). */
  contactRef: string;
  totalPounds: number;
  reference: string;
  comment: string;
  datedOn: string;
};

export type CompanyInfo = {
  name?: string | null;
  type?: string | null;
  identifier?: string | null;
};

/**
 * Context passed to every adapter method. Contains the resolved
 * api_base + access_token plus the entire integration row so
 * adapters can read provider-specific metadata (Xero tenant_id,
 * Sage business_id, etc) without the pipeline having to know
 * about each provider's quirks.
 */
export type ProviderContext = {
  integration: Integration;
  apiBase: string;
  token: string;
};

/**
 * Per-provider implementation. Keep this small: anything generic
 * (idempotency, event logging, auth gating, diag modes) lives in
 * pipeline.ts and is shared across providers.
 */
export interface AccountingAdapter {
  /** Provider key — must match `integrations.provider`. */
  readonly provider: ProviderId;

  /** Display name for log lines + error messages. */
  readonly displayName: string;

  /** Resolve the API base URL from the integration's metadata or env. */
  apiBase(integration: Integration): string;

  /**
   * Refresh the access token if it's about to expire. Persists the
   * new tokens via the supabase client and returns the (possibly
   * mutated) integration row.
   */
  refreshIfNeeded(args: {
    integration: Integration;
    persistUpdate: (
      partial: Partial<Pick<Integration, 'access_token' | 'refresh_token' | 'expires_at' | 'status'>>,
    ) => Promise<void>;
  }): Promise<Integration>;

  /** Search-or-create a contact for the customer. Returns the provider URL/id. */
  ensureContact(args: ProviderContext & { customer: CustomerInfo }): Promise<string>;

  /** Create the gross invoice for a paid job. Provider may also auto-mark it 'Sent'. */
  pushInvoice(args: ProviderContext & {
    contactRef: string;
    job: any;
    totalPounds: number;
  }): Promise<InvoiceHandle>;

  /** Flip the invoice to 'Sent' / 'Open' / 'Authorised' on providers that need an explicit transition. */
  markInvoiceSent(args: ProviderContext & { invoiceUrl: string }): Promise<MarkSentResult>;

  /** Record the customer's payment so the invoice flips to Paid. */
  markInvoicePaid(args: ProviderContext & {
    invoiceUrl: string;
    grossValue: number;
    paidOn: string;
  }): Promise<MarkPaidResult | null>;

  /** Create a Bill / supplier invoice for the platform fee or referrer fee. */
  pushBill(args: ProviderContext & { params: PushBillParams }): Promise<BillHandle>;

  /** Read provider's authoritative invoice total — used when local job.invoice_amount is stale. */
  fetchInvoiceTotal(args: ProviderContext & { invoiceUrl: string }): Promise<number | null>;

  /** What's the connected company called? Used by operator diagnostics. */
  fetchConnectedCompany(args: ProviderContext): Promise<CompanyInfo | null>;
}
