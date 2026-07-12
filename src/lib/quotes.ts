import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";
import { type QuoteStage, type QuoteRow } from "@/lib/quotes-types";
import type { Quote } from "@/lib/types";
import { resolveCustomerName, resolveCustomerPhone, resolveCustomerEmail } from "@/lib/job-customer";

export type { QuoteStage, QuoteRow } from "@/lib/quotes-types";
export { QUOTE_STAGE_META } from "@/lib/quotes-types";

/**
 * Quotes server layer (WEB-39).
 *
 * WEB-258 Phase 3 — reads come from the real `quotes` table (rows per job×stage:
 * 'estimate' ← the AI quote, 'final' ← the official quote), kept in sync with jobs by
 * the dual-write trigger. Ownership scoping still comes from `jobs` (source of truth for
 * who owns/was assigned a job). `id` stays = job_id (every route keys on it). The
 * `invoiced` flag reads the invoices/payments tables.
 */

type QuoteRowDb = {
  stage: "estimate" | "final";
  customer_name: string | null;
  customer_address: string | null;
  customer_description: string | null;
  job_summary: string | null;
  service_category: string | null;
  line_items: unknown;
  materials: unknown;
  total_estimate_low: number | null;
  total_estimate_high: number | null;
  notes: string | null;
  urgency: string | null;
};

type JobJoinRow = {
  id: string;
  created_at: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  quote_stage: string | null;
  quotes: QuoteRowDb[] | null;
  invoices: { status: string | null }[] | null;
  payments: { status: string | null }[] | null;
};

const SELECT =
  "id, created_at, customer_name, customer_phone, customer_email, quote_stage, " +
  "quotes(stage, customer_name, customer_address, customer_description, job_summary, service_category, line_items, materials, total_estimate_low, total_estimate_high, notes, urgency), " +
  "invoices(status), payments(status)";

function pick(row: JobJoinRow, stage: "estimate" | "final"): QuoteRowDb | undefined {
  return (row.quotes ?? []).find((q) => q.stage === stage);
}

/** Reconstruct the Quote JSONB shape the app/PDF consume, from a quotes-table row. */
function toQuote(q: QuoteRowDb | undefined): Quote | null {
  if (!q) return null;
  return {
    customer_name: q.customer_name ?? "",
    customer_address: q.customer_address ?? undefined,
    customer_description: q.customer_description ?? "",
    job_summary: q.job_summary ?? "",
    service_category: q.service_category ?? undefined,
    line_items: (Array.isArray(q.line_items) ? q.line_items : []) as Quote["line_items"],
    materials: (Array.isArray(q.materials) ? q.materials : []) as Quote["materials"],
    total_estimate_low: q.total_estimate_low ?? 0,
    total_estimate_high: q.total_estimate_high ?? 0,
    notes: q.notes ?? "",
    urgency: (q.urgency as Quote["urgency"]) ?? "routine",
    timestamp: "",
  };
}

/** resolveCustomer* input: prefer the final quote's name, then the estimate, then the job. */
function customerFields(row: JobJoinRow) {
  return {
    customer_name: row.customer_name,
    customer_phone: row.customer_phone,
    customer_email: row.customer_email,
    quote: { customer_name: pick(row, "estimate")?.customer_name ?? null },
    official_quote: { customer_name: pick(row, "final")?.customer_name ?? null },
  };
}

function stageOf(row: JobJoinRow): QuoteStage {
  // Matches the legacy `quote_stage==='final' || official_quote!=null` derivation.
  return row.quote_stage === "final" || pick(row, "final") ? "official" : "estimate";
}

function valueOf(row: JobJoinRow): number {
  const q = pick(row, "final") ?? pick(row, "estimate");
  return q?.total_estimate_high ?? q?.total_estimate_low ?? 0;
}

function isInvoiced(row: JobJoinRow): boolean {
  const inv = row.invoices?.[0]?.status;
  const pay = row.payments?.[0]?.status;
  return inv === "sent" || inv === "paid" || pay === "paid";
}

async function scopedJobIds(ctx: AuthCtx): Promise<string[]> {
  const supabase = await createClient();
  const uid = ctx.userId;
  const [jobsRes, refsRes] = await Promise.all([
    supabase.from("jobs").select("id").or(`electrician_id.eq.${uid},assigned_to.eq.${uid}`),
    supabase.from("referrals").select("job_id").eq("referrer_id", uid).in("status", ["active", "paid"]),
  ]);
  const passedAway = new Set((refsRes.data ?? []).map((r: { job_id: string }) => r.job_id));
  return ((jobsRes.data ?? []) as { id: string }[]).map((j) => j.id).filter((id) => !passedAway.has(id));
}

export async function listQuotes(ctx: AuthCtx): Promise<QuoteRow[]> {
  const ids = await scopedJobIds(ctx);
  if (ids.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("jobs")
    .select(SELECT)
    .in("id", ids)
    .order("created_at", { ascending: false });
  return ((data ?? []) as unknown as JobJoinRow[])
    .filter((row) => pick(row, "estimate") !== undefined) // has an estimate (== old j.quote != null)
    .map((row) => ({
      id: row.id,
      customer: resolveCustomerName(customerFields(row)),
      stage: stageOf(row),
      value: valueOf(row),
      invoiced: isInvoiced(row),
      createdAt: row.created_at,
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
  const row = data as unknown as JobJoinRow;
  const cf = customerFields(row);
  return {
    id: row.id,
    customer: resolveCustomerName(cf),
    phone: resolveCustomerPhone(cf),
    email: resolveCustomerEmail(cf),
    stage: stageOf(row),
    invoiced: isInvoiced(row),
    estimate: toQuote(pick(row, "estimate")),
    official: toQuote(pick(row, "final")),
    createdAt: row.created_at,
  };
}
