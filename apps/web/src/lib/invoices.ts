import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";
import { type InvoiceStatus, type InvoiceRow } from "@/lib/invoices-types";
import { resolveCustomerName, resolveCustomerPhone, resolveCustomerEmail } from "@/lib/job-customer";
import { commissionOf } from "@/lib/fees";

export type { InvoiceStatus, InvoiceRow } from "@/lib/invoices-types";
export { INVOICE_STATUS_META } from "@/lib/invoices-types";

/**
 * Invoices server layer for the control center (WEB-40).
 *
 * WEB-258 Phase 3 — reads now come from the real `invoices` table (kept in exact sync
 * with jobs by the Phase 2 trigger; parity verified 33/33, 0 status + 0 amount mismatch).
 * OWNERSHIP scoping still comes from `jobs` (the source of truth for who owns/was assigned
 * a job) — that stays correct and lets us drop the invoice columns off jobs later without
 * changing who sees which invoices. The invoice DATA (amount / status / dates / pay link)
 * comes from the invoices + payments tables. `id` stays = job_id because every route/link
 * keys on the job id.
 */

// PAYG platform fee — the single source of truth now lives in `@/lib/fees` (client-safe,
// imported above and re-exported below) so the Invoice/Quote builders can preview the net
// without pulling in this server-only module. Kept in lockstep with the edge-fn constant
// `supabase/functions/_shared/fees.ts`.
// Branded pay link (next.config rewrites /p → pay-redirect edge fn).
const PAY_BASE = "https://tradepals.co/p?token=";

type Quote = {
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  total_estimate_low?: number;
  total_estimate_high?: number;
} | null;

// Re-exported so existing importers of `@/lib/invoices` keep working.
export { commissionOf };

/** Displayed status from the invoices + payments tables. Mirrors the legacy
 *  jobs-column derivation (verified equal for every invoice). */
function deriveInvoiceStatus(invStatus: string | null, payStatus: string | null | undefined): InvoiceStatus {
  if (payStatus === "refunded") return "refunded";
  if (payStatus === "paid" || invStatus === "paid") return "paid";
  if (invStatus === "sent") return "invoiced";
  return "unpaid";
}

// The job fields embedded off an invoice row (customer resolution + amount fallback + date).
type InvoiceJobEmbed = {
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  quote: Quote;
  official_quote: Quote;
  created_at: string | null;
};
type InvoiceJoinRow = {
  job_id: string;
  amount: number | null;
  status: string | null;
  sent_at: string | null;
  paid_at: string | null;
  pay_token: string | null;
  jobs: InvoiceJobEmbed | InvoiceJobEmbed[] | null;
  payments: { status: string | null; commission_amount: number | null }[] | null;
};

const INVOICE_SELECT =
  "job_id, amount, status, sent_at, paid_at, pay_token, jobs!inner(customer_name, customer_phone, customer_email, quote, official_quote, created_at), payments(status, commission_amount)";

/** Normalise the embedded job (PostgREST returns a to-one embed as an object, but be
 *  defensive about an array shape) → a `JobCustomerFields`-compatible value. */
function embeddedJob(row: InvoiceJoinRow): InvoiceJobEmbed | undefined {
  return (Array.isArray(row.jobs) ? row.jobs[0] : row.jobs) ?? undefined;
}

/** The fee taken on a paid invoice, as recorded; for an unpaid one, today's fee. */
function feeOn(row: InvoiceJoinRow, amount: number): number {
  return row.payments?.[0]?.commission_amount ?? commissionOf(amount);
}

export async function listInvoices(ctx: AuthCtx): Promise<InvoiceRow[]> {
  const supabase = await createClient();
  const uid = ctx.userId;
  // Scope from jobs (source of truth for ownership/assignment); minus jobs passed away
  // via a referral. Invoice DATA comes from the invoices table below.
  const [jobIdsRes, refsRes] = await Promise.all([
    supabase.from("jobs").select("id").or(`electrician_id.eq.${uid},assigned_to.eq.${uid}`),
    supabase.from("referrals").select("job_id").eq("referrer_id", uid).in("status", ["active", "paid"]),
  ]);
  const passedAway = new Set((refsRes.data ?? []).map((r: { job_id: string }) => r.job_id));
  const ids = ((jobIdsRes.data ?? []) as { id: string }[]).map((j) => j.id).filter((id) => !passedAway.has(id));
  if (ids.length === 0) return [];

  const { data } = await supabase
    .from("invoices")
    .select(INVOICE_SELECT)
    .in("job_id", ids)
    .order("sent_at", { ascending: false, nullsFirst: false });

  return ((data ?? []) as unknown as InvoiceJoinRow[])
    // Match the legacy isInvoice() set exactly: an invoiced/paid/refunded job. Excludes
    // rows that only have a minted pay link (invoice_total_pence) but were never confirmed
    // sent — the invoices table keeps those, the list historically hid them.
    .filter((row) => {
      const pay = row.payments?.[0]?.status;
      return row.amount != null || row.status === "sent" || row.status === "paid" || pay === "paid" || pay === "refunded";
    })
    .map((row) => {
      const j = embeddedJob(row);
      const amount = row.amount ?? j?.official_quote?.total_estimate_high ?? j?.quote?.total_estimate_high ?? 0;
      return {
        id: row.job_id,
        customer: resolveCustomerName(j ?? {}),
        amount,
        commission: feeOn(row, amount),
        status: deriveInvoiceStatus(row.status, row.payments?.[0]?.status),
        payUrl: row.pay_token ? `${PAY_BASE}${row.pay_token}` : null,
        date: row.sent_at ?? j?.created_at ?? null,
        paidAt: row.paid_at ?? null,
      };
    });
}

export type InvoiceDetail = {
  id: string;
  customer: string;
  phone: string | null;
  email: string | null;
  amount: number;
  commission: number;
  net: number;
  status: InvoiceStatus;
  payUrl: string | null;
  sentAt: string | null;
  paidAt: string | null;
};

export async function getInvoice(ctx: AuthCtx, id: string): Promise<InvoiceDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("invoices").select(INVOICE_SELECT).eq("job_id", id).maybeSingle();
  if (!data) return null;
  const row = data as unknown as InvoiceJoinRow;
  const j = embeddedJob(row);
  const amount = row.amount ?? j?.official_quote?.total_estimate_high ?? j?.quote?.total_estimate_high ?? 0;
  const commission = feeOn(row, amount);
  return {
    id: row.job_id,
    customer: resolveCustomerName(j ?? {}),
    phone: resolveCustomerPhone(j ?? {}),
    email: resolveCustomerEmail(j ?? {}),
    amount,
    commission,
    net: Math.round((amount - commission) * 100) / 100,
    status: deriveInvoiceStatus(row.status, row.payments?.[0]?.status),
    payUrl: row.pay_token ? `${PAY_BASE}${row.pay_token}` : null,
    sentAt: row.sent_at,
    paidAt: row.paid_at,
  };
}
