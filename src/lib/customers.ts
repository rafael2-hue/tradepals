import { createClient } from "@/lib/supabase/server";
import { effectiveStatus, type JobStatus, type LinkedCert } from "@/lib/jobs-types";
import { type AuthCtx } from "@/lib/access";
import type { Customer } from "@/lib/customers-types";
import {
  resolveCustomerName,
  resolveCustomerPhone,
  resolveCustomerEmail,
  type JobCustomerFields,
} from "@/lib/job-customer";

export type { Customer } from "@/lib/customers-types";

/**
 * Customers (CRM) server layer (WEB-42, WEB-50). Unifies two sources: the
 * electrician-owned `contacts` table (first-class, created/edited on web) and
 * customers derived from `jobs`. A contact that matches a job-derived customer
 * (same email/phone/name key, or linked via jobs.contact_id) absorbs its jobs
 * and becomes editable. Scoping matches the Jobs surface.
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
  contact_id: string | null;
  payment_status: string | null;
  invoice_status: string | null;
  invoice_amount: number | null;
  amount_held: number | null;
  quote: Quote;
  official_quote: Quote;
  quote_stage: string | null;
  work_status: string | null;
  created_at: string | null;
};

type ContactRow = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  created_at: string | null;
  assigned_to?: string | null;
  updated_at?: string | null;
};

const SELECT =
  "id, customer_name, customer_phone, customer_email, contact_id, payment_status, invoice_status, invoice_amount, amount_held, quote, official_quote, quote_stage, work_status, created_at";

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

/** Key for a contact, using the same precedence as job-derived customers. */
function contactKey(ct: ContactRow): string {
  return customerKey({ customer_email: ct.email, customer_phone: ct.phone, customer_name: ct.name });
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

async function fetchContacts(ctx: AuthCtx): Promise<ContactRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("contacts")
    .select("id, name, email, phone, address, notes, created_at")
    .eq("electrician_id", ctx.userId)
    .order("created_at", { ascending: false });
  return (data ?? []) as ContactRow[];
}

/** Other contacts (id + name) for the merge picker. */
export async function listContactsLite(ctx: AuthCtx, exceptId?: string): Promise<{ id: string; name: string }[]> {
  const contacts = await fetchContacts(ctx);
  return contacts
    .filter((ct) => ct.id !== exceptId)
    .map((ct) => ({ id: ct.id, name: ct.name?.trim() || "Unnamed customer" }));
}

export async function listCustomers(ctx: AuthCtx): Promise<Customer[]> {
  const [jobs, contacts] = await Promise.all([fetchAccountJobs(ctx), fetchContacts(ctx)]);
  const map = new Map<string, Customer>();

  // Job-derived customers first (newest-first, so first sighting carries latest).
  for (const j of jobs) {
    const key = customerKey(j);
    const value = isPaid(j) ? jobValue(j) : 0;
    const existing = map.get(key);
    if (existing) {
      existing.jobCount += 1;
      existing.lifetimeValue += value;
      if (!existing.address && j.quote?.customer_address) existing.address = j.quote.customer_address;
      if (!existing.email) existing.email = resolveCustomerEmail(j);
      if (!existing.phone) existing.phone = resolveCustomerPhone(j);
    } else {
      map.set(key, {
        key,
        contactId: null,
        name: resolveCustomerName(j, "Unnamed customer"),
        email: resolveCustomerEmail(j),
        phone: resolveCustomerPhone(j),
        address: j.quote?.customer_address || "",
        notes: null,
        jobCount: 1,
        lifetimeValue: value,
        lastActivity: j.created_at,
      });
    }
  }

  // Overlay first-class contacts: they're authoritative for identity + editable.
  for (const ct of contacts) {
    const key = contactKey(ct);
    const existing = map.get(key);
    const linked = jobs.filter((j) => j.contact_id === ct.id);
    if (existing && !existing.contactId) {
      existing.contactId = ct.id;
      existing.key = `c:${ct.id}`;
      existing.name = ct.name?.trim() || existing.name;
      existing.email = ct.email ?? existing.email;
      existing.phone = ct.phone ?? existing.phone;
      existing.address = ct.address || existing.address;
      existing.notes = ct.notes;
    } else {
      map.set(`c:${ct.id}`, {
        key: `c:${ct.id}`,
        contactId: ct.id,
        name: ct.name?.trim() || "Unnamed customer",
        email: ct.email,
        phone: ct.phone,
        address: ct.address || "",
        notes: ct.notes,
        jobCount: linked.length,
        lifetimeValue: linked.filter(isPaid).reduce((s, j) => s + jobValue(j), 0),
        lastActivity: linked[0]?.created_at ?? ct.created_at,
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
  isContact: boolean;
  history: CustomerHistoryRow[];
  certs: LinkedCert[];
};

async function buildDetail(
  ctx: AuthCtx,
  customer: Customer,
  isContact: boolean,
  mine: JobRowDb[],
): Promise<CustomerDetail> {
  const history: CustomerHistoryRow[] = mine.map((j) => ({
    id: j.id,
    status: effectiveStatus(j),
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

  return { customer, isContact, history, certs };
}

export async function getCustomer(ctx: AuthCtx, key: string): Promise<CustomerDetail | null> {
  // First-class contact.
  if (key.startsWith("c:")) {
    const contactId = key.slice(2);
    const supabase = await createClient();
    const { data } = await supabase
      .from("contacts")
      .select("id, name, email, phone, address, notes, created_at, assigned_to, updated_at")
      .eq("id", contactId)
      .eq("electrician_id", ctx.userId)
      .maybeSingle();
    if (!data) return null;
    const ct = data as ContactRow;
    const ckey = contactKey(ct);
    const jobs = await fetchAccountJobs(ctx);
    const mine = jobs.filter((j) => j.contact_id === contactId || customerKey(j) === ckey);
    const customer: Customer = {
      key,
      contactId: ct.id,
      name: ct.name?.trim() || "Unnamed customer",
      email: ct.email,
      phone: ct.phone,
      address: ct.address || "",
      notes: ct.notes,
      jobCount: mine.length,
      lifetimeValue: mine.filter(isPaid).reduce((s, j) => s + jobValue(j), 0),
      lastActivity: mine[0]?.created_at ?? ct.created_at,
      assignedTo: ct.assigned_to ?? null,
      createdAt: ct.created_at,
      updatedAt: ct.updated_at ?? null,
    };
    return buildDetail(ctx, customer, true, mine);
  }

  // Job-derived customer.
  const jobs = await fetchAccountJobs(ctx);
  const mine = jobs.filter((j) => customerKey(j) === key);
  if (mine.length === 0) return null;
  const latest = mine[0];
  const named = mine.find((j) => resolveCustomerName(j, "") !== "");
  const customer: Customer = {
    key,
    contactId: null,
    name: resolveCustomerName(named ?? latest, "Unnamed customer"),
    email: mine.map((j) => resolveCustomerEmail(j)).find((v) => v) ?? null,
    phone: mine.map((j) => resolveCustomerPhone(j)).find((v) => v) ?? null,
    address: mine.find((j) => j.quote?.customer_address)?.quote?.customer_address || "",
    notes: null,
    jobCount: mine.length,
    lifetimeValue: mine.reduce((s, j) => s + (isPaid(j) ? jobValue(j) : 0), 0),
    lastActivity: latest.created_at,
  };
  return buildDetail(ctx, customer, false, mine);
}
