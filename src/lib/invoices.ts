import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";
import { type InvoiceStatus, type InvoiceRow } from "@/lib/invoices-types";
import { resolveCustomerName, resolveCustomerPhone, resolveCustomerEmail } from "@/lib/job-customer";

export type { InvoiceStatus, InvoiceRow } from "@/lib/invoices-types";
export { INVOICE_STATUS_META } from "@/lib/invoices-types";

/**
 * Invoices server layer for the control center (WEB-40) — the track + manage
 * surface. An "invoice" is a job that's been invoiced or paid. Live create/send
 * via Stripe is a separate sub-issue (must reuse the app's edge fns + derive the
 * amount server-side, WEB-15). Scoping matches the Jobs surface.
 */

// Display-only commission rate (used to show the electrician their net on the
// invoice ledger). SOURCE OF TRUTH: `supabase/functions/_shared/fees.ts` (PLATFORM_FEE_RATE = 0.039, WEB-305).
// That Deno module can't be imported into the Next/Node build, so this is a
// hand-mirrored copy — keep it in LOCKSTEP: if the fee changes there, change it
// here in the SAME commit, or the displayed net will drift from what's charged (WEB-324).
const COMMISSION_RATE = 0.039; // display-only mirror of _shared/fees.ts PLATFORM_FEE_RATE
// Branded pay link (next.config rewrites /p → pay-redirect edge fn).
const PAY_BASE = "https://tradepals.co/p?token=";

type Quote = {
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  total_estimate_low?: number;
  total_estimate_high?: number;
} | null;

type JobRowDb = {
  id: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  payment_status: string | null;
  invoice_status: string | null;
  invoice_amount: number | null;
  invoice_sent_at: string | null;
  invoice_paid_at: string | null;
  quote: Quote;
  official_quote: Quote;
  pay_token: string | null;
  created_at: string | null;
};

const SELECT =
  "id, customer_name, customer_phone, customer_email, payment_status, invoice_status, invoice_amount, invoice_sent_at, invoice_paid_at, quote, official_quote, pay_token, created_at";

function amountOf(j: JobRowDb): number {
  return j.invoice_amount ?? j.official_quote?.total_estimate_high ?? j.quote?.total_estimate_high ?? 0;
}

function statusOf(j: JobRowDb): InvoiceStatus {
  if (j.payment_status === "refunded") return "refunded";
  if (j.payment_status === "paid" || j.invoice_status === "paid") return "paid";
  if (j.invoice_status === "sent" || j.payment_status === "invoiced") return "invoiced";
  return "unpaid";
}

function isInvoice(j: JobRowDb): boolean {
  return (
    j.invoice_amount != null ||
    j.invoice_status === "sent" ||
    j.invoice_status === "paid" ||
    j.payment_status === "paid" ||
    j.payment_status === "refunded"
  );
}

function payUrl(j: JobRowDb): string | null {
  return j.pay_token ? `${PAY_BASE}${j.pay_token}` : null;
}

export function commissionOf(amount: number): number {
  return Math.round(amount * COMMISSION_RATE * 100) / 100;
}

async function fetchAccountJobs(ctx: AuthCtx): Promise<JobRowDb[]> {
  const supabase = await createClient();
  const uid = ctx.userId;
  const [jobsRes, refsRes] = await Promise.all([
    supabase
      .from("jobs")
      .select(SELECT)
      .or(`electrician_id.eq.${uid},assigned_to.eq.${uid}`)
      .order("invoice_sent_at", { ascending: false, nullsFirst: false }),
    supabase.from("referrals").select("job_id").eq("referrer_id", uid).in("status", ["active", "paid"]),
  ]);
  const passedAway = new Set((refsRes.data ?? []).map((r: { job_id: string }) => r.job_id));
  return ((jobsRes.data ?? []) as JobRowDb[]).filter((j) => !passedAway.has(j.id));
}

export async function listInvoices(ctx: AuthCtx): Promise<InvoiceRow[]> {
  const jobs = (await fetchAccountJobs(ctx)).filter(isInvoice);
  return jobs.map((j) => {
    const amount = amountOf(j);
    return {
      id: j.id,
      customer: resolveCustomerName(j),
      amount,
      commission: commissionOf(amount),
      status: statusOf(j),
      payUrl: payUrl(j),
      date: j.invoice_sent_at ?? j.created_at,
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
  const { data } = await supabase.from("jobs").select(SELECT).eq("id", id).maybeSingle();
  if (!data) return null;
  const j = data as JobRowDb;
  const amount = amountOf(j);
  const commission = commissionOf(amount);
  return {
    id: j.id,
    customer: resolveCustomerName(j),
    phone: resolveCustomerPhone(j),
    email: resolveCustomerEmail(j),
    amount,
    commission,
    net: Math.round((amount - commission) * 100) / 100,
    status: statusOf(j),
    payUrl: payUrl(j),
    sentAt: j.invoice_sent_at,
    paidAt: j.invoice_paid_at,
  };
}
