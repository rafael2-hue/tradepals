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

// WEB-258 Phase 3 — quote/invoice/payment data is now read from the real `quotes` /
// `invoices` / `payments` tables (embedded off the jobs fetch, kept in exact sync with the
// legacy jobs columns by the dual-write trigger), NOT the jobs quote/official_quote JSONB or
// the invoice_*/payment_* columns. Ownership/scoping still comes from jobs. `amount_held`
// stays a jobs column (no table equivalent — payments only carries amount_pence) and is still
// read as the last jobValue fallback. 'estimate' ← the old jobs.quote, 'final' ← official_quote.
type QuoteEmbed = {
  stage: "estimate" | "final";
  job_summary?: string | null;
  total_estimate_low: number | null;
  total_estimate_high: number | null;
};
type InvoiceEmbed = { status: string | null; amount: number | null };
type PaymentEmbed = { status: string | null };

type JobRowDb = {
  id: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  contact_id: string | null;
  amount_held: number | null;
  work_status: string | null;
  created_at: string | null;
  quotes: QuoteEmbed[] | null;
  invoices: InvoiceEmbed[] | null;
  payments: PaymentEmbed[] | null;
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
  "id, customer_name, customer_phone, customer_email, contact_id, amount_held, work_status, created_at, " +
  "quotes(stage, job_summary, total_estimate_low, total_estimate_high), " +
  "invoices(status, amount), " +
  "payments(status)";

/** The job's single embedded invoice / payment row (one per job). */
function jobInvoice(j: JobRowDb): InvoiceEmbed | undefined {
  return j.invoices?.[0] ?? undefined;
}
function jobPayment(j: JobRowDb): PaymentEmbed | undefined {
  return j.payments?.[0] ?? undefined;
}
/** The job's quote row for a stage ('estimate' ← jobs.quote, 'final' ← official_quote). */
function quoteRow(j: JobRowDb, stage: "estimate" | "final"): QuoteEmbed | undefined {
  return (j.quotes ?? []).find((q) => q.stage === stage);
}

function jobValue(j: JobRowDb): number {
  const est = quoteRow(j, "estimate");
  const fin = quoteRow(j, "final");
  return (
    jobInvoice(j)?.amount ??
    fin?.total_estimate_high ??
    est?.total_estimate_high ??
    est?.total_estimate_low ??
    j.amount_held ??
    0
  );
}

function isPaid(j: JobRowDb): boolean {
  return jobPayment(j)?.status === "paid" || jobInvoice(j)?.status === "paid";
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
  return ((jobsRes.data ?? []) as unknown as JobRowDb[]).filter((j) => !passedAway.has(j.id));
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
  /** The job's title (its quote's summary, as on the Jobs list); "" when it has none. */
  title: string;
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
    title: (quoteRow(j, "final") ?? quoteRow(j, "estimate"))?.job_summary?.trim() || "",
    // effectiveStatus only cares about the "paid" comparison — feed it the derived
    // invoice/payment statuses off the tables (kept in sync with the old jobs columns).
    status: effectiveStatus({
      work_status: j.work_status,
      payment_status: jobPayment(j)?.status ?? null,
      invoice_status: jobInvoice(j)?.status ?? null,
    }),
    value: jobValue(j),
    paid: isPaid(j),
    createdAt: j.created_at,
  }));

  // Invoices + Quotes derived from the customer's jobs (WEB-244), now off the
  // invoices / quotes tables (WEB-258 Phase 3) — same logic, same outputs.
  const invoices: CustomerInvoiceRow[] = mine
    .filter((j) => {
      const inv = jobInvoice(j);
      return inv?.amount != null || isPaid(j) || (!!inv?.status && inv.status !== "none" && inv.status !== "unpaid");
    })
    .map((j) => ({
      jobId: j.id,
      amount: jobInvoice(j)?.amount ?? jobValue(j),
      paid: isPaid(j),
      status: isPaid(j) ? "Paid" : "Invoiced",
      createdAt: j.created_at,
    }));

  const quotes: CustomerQuoteRow[] = mine
    .map((j) => {
      const fin = quoteRow(j, "final");
      const q = fin ?? quoteRow(j, "estimate");
      return {
        jobId: j.id,
        estimate: q?.total_estimate_high ?? q?.total_estimate_low ?? 0,
        official: !!fin,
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
