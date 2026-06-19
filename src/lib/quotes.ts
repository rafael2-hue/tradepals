import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";
import { type QuoteStage, type QuoteRow } from "@/lib/quotes-types";
import type { Quote } from "@/lib/types";
import { resolveCustomerName, resolveCustomerPhone, resolveCustomerEmail } from "@/lib/job-customer";

export type { QuoteStage, QuoteRow } from "@/lib/quotes-types";
export { QUOTE_STAGE_META } from "@/lib/quotes-types";

/**
 * Quotes server layer (WEB-39) — the quote lens over the account's jobs. Every
 * job carries an AI `quote` (estimate); after a site visit the electrician adds
 * an `official_quote` (stage = final). Scoping matches the Jobs surface.
 */

type JobRowDb = {
  id: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  quote: Quote | null;
  official_quote: Quote | null;
  quote_stage: string | null;
  invoice_status: string | null;
  payment_status: string | null;
  created_at: string | null;
};

const SELECT =
  "id, customer_name, customer_phone, customer_email, quote, official_quote, quote_stage, invoice_status, payment_status, created_at";

function stageOf(j: JobRowDb): QuoteStage {
  return j.quote_stage === "final" || j.official_quote != null ? "official" : "estimate";
}

function valueOf(j: JobRowDb): number {
  const q = j.official_quote ?? j.quote;
  return q?.total_estimate_high ?? q?.total_estimate_low ?? 0;
}

function isInvoiced(j: JobRowDb): boolean {
  return j.invoice_status === "sent" || j.invoice_status === "paid" || j.payment_status === "paid";
}

async function fetchAccountJobs(ctx: AuthCtx): Promise<JobRowDb[]> {
  const supabase = await createClient();
  const uid = ctx.userId;
  const [jobsRes, refsRes] = await Promise.all([
    supabase
      .from("jobs")
      .select(SELECT)
      .or(`electrician_id.eq.${uid},assigned_to.eq.${uid}`)
      .order("created_at", { ascending: false }),
    supabase.from("referrals").select("job_id").eq("referrer_id", uid).in("status", ["active", "paid"]),
  ]);
  const passedAway = new Set((refsRes.data ?? []).map((r: { job_id: string }) => r.job_id));
  return ((jobsRes.data ?? []) as JobRowDb[]).filter((j) => !passedAway.has(j.id));
}

export async function listQuotes(ctx: AuthCtx): Promise<QuoteRow[]> {
  const jobs = (await fetchAccountJobs(ctx)).filter((j) => j.quote != null);
  return jobs.map((j) => ({
    id: j.id,
    customer: resolveCustomerName(j),
    stage: stageOf(j),
    value: valueOf(j),
    invoiced: isInvoiced(j),
    createdAt: j.created_at,
  }));
}

export type QuoteDetail = {
  id: string;
  customer: string;
  phone: string | null;
  email: string | null;
  stage: QuoteStage;
  invoiced: boolean;
  estimate: Quote | null;
  official: Quote | null;
  createdAt: string | null;
};

export async function getQuote(ctx: AuthCtx, id: string): Promise<QuoteDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("jobs").select(SELECT).eq("id", id).maybeSingle();
  if (!data) return null;
  const j = data as JobRowDb;
  return {
    id: j.id,
    customer: resolveCustomerName(j),
    phone: resolveCustomerPhone(j),
    email: resolveCustomerEmail(j),
    stage: stageOf(j),
    invoiced: isInvoiced(j),
    estimate: j.quote,
    official: j.official_quote,
    createdAt: j.created_at,
  };
}
