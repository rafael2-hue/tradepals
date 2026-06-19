import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";
import { deriveStatus, type JobStatus, type LinkedCert } from "@/lib/jobs-types";
import type { Customer } from "@/lib/customers-types";
import {
  resolveCustomerName,
  resolveCustomerPhone,
  resolveCustomerEmail,
  type JobCustomerFields,
} from "@/lib/job-customer";

export type { Customer } from "@/lib/customers-types";

/**
 * Customers (CRM) server layer for the control center (WEB-42).
 *
 * Derived from `jobs` — the account's jobs grouped by customer (email → phone →
 * name), so every customer the account has ever quoted appears with their full
 * history. Scoping matches the Jobs surface (own or assigned, minus passed-away).
 */

type Quote = {
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  customer_address?: string;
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
  amount_held: number | null;
  quote: Quote;
  official_quote: Quote;
  quote_stage: string | null;
  created_at: string | null;
};

const SELECT =
  "id, customer_name, customer_phone, customer_email, payment_status, invoice_status, invoice_amount, amount_held, quote, official_quote, quote_stage, created_at";

function jobValue(j: JobRowDb): number {
  return (
    j.invoice_amount ??
    j.official_quote?.total_estimate_high ??
    j.quote?.total_estimate_high ??
    j.quote?.total_estimate_low ??
    j.amount_held ??
    0
  );
}

function isPaid(j: JobRowDb): boolean {
  return j.payment_status === "paid" || j.invoice_status === "paid";
}

/** Stable grouping key for a job's customer (resolved like the app — WEB-59). */
export function customerKey(j: JobCustomerFields): string {
  return (
    resolveCustomerEmail(j)?.toLowerCase() ||
    resolveCustomerPhone(j) ||
    resolveCustomerName(j, "").toLowerCase() ||
    "unknown"
  );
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

export async function listCustomers(ctx: AuthCtx): Promise<Customer[]> {
  const jobs = await fetchAccountJobs(ctx);
  const map = new Map<string, Customer>();

  // Jobs arrive newest-first, so the first time we see a key carries the
  // latest name/address.
  for (const j of jobs) {
    const key = customerKey(j);
    const existing = map.get(key);
    const value = isPaid(j) ? jobValue(j) : 0;
    const email = resolveCustomerEmail(j);
    const phone = resolveCustomerPhone(j);
    if (existing) {
      existing.jobCount += 1;
      existing.lifetimeValue += value;
      if (!existing.address && j.quote?.customer_address) existing.address = j.quote.customer_address;
      if (!existing.email && email) existing.email = email;
      if (!existing.phone && phone) existing.phone = phone;
    } else {
      map.set(key, {
        key,
        name: resolveCustomerName(j, "Unnamed customer"),
        email,
        phone,
        address: j.quote?.customer_address || "",
        jobCount: 1,
        lifetimeValue: value,
        lastActivity: j.created_at,
      });
    }
  }

  return [...map.values()].sort(
    (a, b) => (b.lastActivity ? +new Date(b.lastActivity) : 0) - (a.lastActivity ? +new Date(a.lastActivity) : 0),
  );
}

export type CustomerHistoryRow = {
  id: string;
  status: JobStatus;
  value: number;
  paid: boolean;
  createdAt: string | null;
};

export type CustomerDetail = {
  customer: Customer;
  history: CustomerHistoryRow[];
  certs: LinkedCert[];
};

export async function getCustomer(ctx: AuthCtx, key: string): Promise<CustomerDetail | null> {
  const jobs = await fetchAccountJobs(ctx);
  const mine = jobs.filter((j) => customerKey(j) === key);
  if (mine.length === 0) return null;

  const latest = mine[0];
  const customer: Customer = {
    key,
    name: resolveCustomerName(mine.find((j) => resolveCustomerName(j, "") !== "") ?? latest, "Unnamed customer"),
    email: mine.map((j) => resolveCustomerEmail(j)).find((v) => v) ?? null,
    phone: mine.map((j) => resolveCustomerPhone(j)).find((v) => v) ?? null,
    address: mine.find((j) => j.quote?.customer_address)?.quote?.customer_address || "",
    jobCount: mine.length,
    lifetimeValue: mine.reduce((s, j) => s + (isPaid(j) ? jobValue(j) : 0), 0),
    lastActivity: latest.created_at,
  };

  const history: CustomerHistoryRow[] = mine.map((j) => ({
    id: j.id,
    status: deriveStatus(j),
    value: jobValue(j),
    paid: isPaid(j),
    createdAt: j.created_at,
  }));

  let certs: LinkedCert[] = [];
  const jobIds = mine.map((j) => j.id);
  if (jobIds.length > 0) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("eicr_certificates")
      .select("id, certificate_type, status")
      .in("job_id", jobIds);
    certs = ((data ?? []) as { id: string; certificate_type: string | null; status: string | null }[]).map((c) => ({
      id: c.id,
      type: (c.certificate_type ?? "cert").toUpperCase(),
      status: c.status,
    }));
  }

  return { customer, history, certs };
}
