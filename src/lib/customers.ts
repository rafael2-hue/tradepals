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
import { getLinkedEmailsForJobs, type LinkedEmail } from "@/lib/email-links";
import { listCustomerAttachments, type DocItem } from "@/lib/documents";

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
  favourite?: boolean | null;
  tags?: string[] | null;
  assigned_to?: string | null;
  updated_at?: string | null;
  kind?: string | null;
  company_name?: string | null;
  phone_alt?: string | null;
  email_billing?: string | null;
  preferred_contact?: string | null;
  vat_number?: string | null;
  payment_terms?: string | null;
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
    .select("id, name, email, phone, address, notes, created_at, favourite, tags")
    .eq("electrician_id", ctx.userId)
    .eq("archived", false)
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
  // One source of truth: every customer is a `contacts` row (WEB-248 — a trigger
  // find-or-creates + links a contact for every job). Jobs join via contact_id.
  const [jobs, contacts] = await Promise.all([fetchAccountJobs(ctx), fetchContacts(ctx)]);
  const byContact = new Map<string, JobRowDb[]>();
  for (const j of jobs) {
    if (!j.contact_id) continue;
    const arr = byContact.get(j.contact_id);
    if (arr) arr.push(j);
    else byContact.set(j.contact_id, [j]);
  }

  return contacts
    .map((ct): Customer => {
      const mine = byContact.get(ct.id) ?? [];
      return {
        key: `c:${ct.id}`,
        contactId: ct.id,
        name: ct.name?.trim() || "Unnamed customer",
        email: ct.email,
        phone: ct.phone,
        address: ct.address || "",
        notes: ct.notes,
        jobCount: mine.length,
        lifetimeValue: mine.filter(isPaid).reduce((s, j) => s + jobValue(j), 0),
        lastActivity: mine[0]?.created_at ?? ct.created_at,
        favourite: ct.favourite ?? false,
        tags: ct.tags ?? [],
      };
    })
    .sort((a, b) => (b.lastActivity ? +new Date(b.lastActivity) : 0) - (a.lastActivity ? +new Date(a.lastActivity) : 0));
}

export type CustomerHistoryRow = {
  id: string;
  status: JobStatus;
  value: number;
  paid: boolean;
  createdAt: string | null;
};

/** A customer's invoice, derived from one of their jobs (WEB-244). */
export type CustomerInvoiceRow = {
  jobId: string;
  amount: number;
  paid: boolean;
  status: string;
  createdAt: string | null;
};

/** A customer's quote/estimate, derived from one of their jobs (WEB-244). */
export type CustomerQuoteRow = {
  jobId: string;
  estimate: number;
  official: boolean;
  createdAt: string | null;
};

export type CustomerDetail = {
  customer: Customer;
  isContact: boolean;
  history: CustomerHistoryRow[];
  certs: LinkedCert[];
  invoices: CustomerInvoiceRow[];
  quotes: CustomerQuoteRow[];
  // Records already linked to the customer, surfaced on the 360 view (WEB-252).
  emails: LinkedEmail[];
  documents: DocItem[];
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

  // Invoices + Quotes derived from the customer's jobs (WEB-244) — no schema change.
  const invoices: CustomerInvoiceRow[] = mine
    .filter((j) => j.invoice_amount != null || isPaid(j) || (!!j.invoice_status && j.invoice_status !== "none" && j.invoice_status !== "unpaid"))
    .map((j) => ({
      jobId: j.id,
      amount: j.invoice_amount ?? jobValue(j),
      paid: isPaid(j),
      status: isPaid(j) ? "Paid" : "Invoiced",
      createdAt: j.created_at,
    }));

  const quotes: CustomerQuoteRow[] = mine
    .map((j) => {
      const q = j.official_quote ?? j.quote;
      return {
        jobId: j.id,
        estimate: q?.total_estimate_high ?? q?.total_estimate_low ?? 0,
        official: !!j.official_quote,
        createdAt: j.created_at,
      };
    })
    .filter((x) => x.estimate > 0);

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

  // Emails + documents already linked to the customer, never surfaced before (WEB-252).
  // Read-only joins — emails via the customer's job ids, documents via contact_id ∪ job_id.
  const [emails, documents] = await Promise.all([
    getLinkedEmailsForJobs(jobIds),
    customer.contactId ? listCustomerAttachments(customer.contactId, jobIds) : Promise.resolve([] as DocItem[]),
  ]);

  return { customer, isContact, history, certs, invoices, quotes, emails, documents };
}

export async function getCustomer(ctx: AuthCtx, key: string): Promise<CustomerDetail | null> {
  // Contacts-only (WEB-248) — every customer is a `contacts` row; jobs join via contact_id.
  const contactId = key.startsWith("c:") ? key.slice(2) : key;
  const supabase = await createClient();
  const { data } = await supabase
    .from("contacts")
    .select(
      "id, name, email, phone, address, notes, created_at, assigned_to, updated_at, favourite, tags, kind, company_name, phone_alt, email_billing, preferred_contact, vat_number, payment_terms",
    )
    .eq("id", contactId)
    .eq("electrician_id", ctx.userId)
    .maybeSingle();
  if (!data) return null;
  const ct = data as ContactRow;
  const jobs = await fetchAccountJobs(ctx);
  const mine = jobs.filter((j) => j.contact_id === contactId);
  const customer: Customer = {
    key: `c:${ct.id}`,
    contactId: ct.id,
    // Raw (empty allowed) so a brand-new customer shows the "Add a name" placeholder (WEB-250).
    name: (ct.name ?? "").trim(),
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
    favourite: ct.favourite ?? false,
    tags: ct.tags ?? [],
    kind: ct.kind ?? "individual",
    companyName: ct.company_name ?? null,
    phoneAlt: ct.phone_alt ?? null,
    emailBilling: ct.email_billing ?? null,
    preferredContact: ct.preferred_contact ?? null,
    vatNumber: ct.vat_number ?? null,
    paymentTerms: ct.payment_terms ?? null,
  };
  return buildDetail(ctx, customer, true, mine);
}

/** Other contacts that look like duplicates of this one — same email / phone / name (WEB-245). */
export async function findContactDuplicates(ctx: AuthCtx, contactId: string): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data: self } = await supabase
    .from("contacts")
    .select("name, email, phone")
    .eq("id", contactId)
    .eq("electrician_id", ctx.userId)
    .maybeSingle();
  if (!self) return [];
  const s = self as { name: string | null; email: string | null; phone: string | null };
  const email = s.email?.trim().toLowerCase() || "";
  const phone = s.phone?.trim() || "";
  const name = s.name?.trim().toLowerCase() || "";
  if (!email && !phone && !name) return [];

  const { data } = await supabase
    .from("contacts")
    .select("id, name, email, phone")
    .eq("electrician_id", ctx.userId)
    .eq("archived", false)
    .neq("id", contactId);
  return ((data ?? []) as { id: string; name: string | null; email: string | null; phone: string | null }[])
    .filter(
      (r) =>
        (!!email && r.email?.trim().toLowerCase() === email) ||
        (!!phone && r.phone?.trim() === phone) ||
        (!!name && r.name?.trim().toLowerCase() === name),
    )
    .map((r) => ({ id: r.id, name: r.name?.trim() || "Unnamed customer" }));
}
