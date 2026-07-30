import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess, type AuthCtx } from "@/lib/access";
import { resolveCustomerName, resolveCustomerPhone, resolveCustomerEmail } from "@/lib/job-customer";
import { splitNotes } from "@/lib/notes";
import {
  effectiveStatus,
  type JobRow,
  type JobDetail,
  type JobEvent,
  type LinkedCert,
  type StaffLite,
  type ProofEntry,
} from "@/lib/jobs-types";

/**
 * Jobs / leads server data layer for the control center (WEB-38).
 *
 * Scoping mirrors the app's `storage.loadJobs`: a user sees jobs they own
 * (`electrician_id`) or are assigned (`assigned_to`), minus any they've passed
 * away via a referral. RLS is the real boundary; this matches the app so the
 * web shows the same rows. Employees (no admin) therefore see only their
 * assigned work. Client-safe types/constants live in `lib/jobs-types.ts`.
 */

// Re-export the client-safe surface so server pages can import from one place.
export {
  JOB_STATUS_META,
  JOB_STATUS_ORDER,
  pickableStatuses,
  effectiveStatus,
} from "@/lib/jobs-types";
export type { JobStatus, JobRow, JobDetail, JobEvent, LinkedCert, StaffLite } from "@/lib/jobs-types";

// WEB-258 Phase 3 — the quote content + value come from the quotes/invoices tables;
// scheduling comes from the relocated jobs columns. payment_status/invoice_status stay on
// jobs (effectiveStatus reads them — that shared derivation moves in the step-7 status pass).
export type QuoteEmbed = {
  stage: "estimate" | "final";
  customer_name: string | null;
  customer_address: string | null;
  customer_description: string | null;
  job_summary: string | null;
  notes: string | null;
  total_estimate_low: number | null;
  total_estimate_high: number | null;
};

export type JobRowDb = {
  id: string;
  customer_name: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  payment_status: string | null;
  invoice_status: string | null;
  work_status: string | null;
  amount_held: number | null;
  estimated_duration: number | null;
  source: string | null;
  assigned_to: string | null;
  completed_at: string | null;
  created_at: string | null;
  favourite?: boolean | null;
  // relocated scheduling columns (WEB-258 Phase 4a)
  scheduled_at: string | null;
  target_date: string | null;
  priority: string | null;
  labels: string[] | null;
  // embedded from the new tables
  quotes: QuoteEmbed[] | null;
  invoices: { amount: number | null; status: string | null }[] | null;
};

const qFinal = (j: JobRowDb) => (j.quotes ?? []).find((q) => q.stage === "final");
const qEstimate = (j: JobRowDb) => (j.quotes ?? []).find((q) => q.stage === "estimate");
export const qActive = (j: JobRowDb) => qFinal(j) ?? qEstimate(j);

/** {customer_name, quote, official_quote} shape the resolveCustomer* helpers expect. */
export function cf(j: JobRowDb) {
  return {
    customer_name: j.customer_name,
    customer_phone: j.customer_phone ?? null,
    customer_email: j.customer_email ?? null,
    quote: { customer_name: qEstimate(j)?.customer_name ?? null },
    official_quote: { customer_name: qFinal(j)?.customer_name ?? null },
  };
}

export function jobValue(j: JobRowDb): number {
  return (
    j.invoices?.[0]?.amount ??
    qFinal(j)?.total_estimate_high ??
    qEstimate(j)?.total_estimate_high ??
    qEstimate(j)?.total_estimate_low ??
    j.amount_held ??
    0
  );
}

/** Staff in the account (admins only get a populated list), for assign + filter. */
export async function listStaff(ctx: AuthCtx): Promise<StaffLite[]> {
  if (!deriveAccess(ctx).isAdmin) return [];
  return listAccountMembers();
}

/**
 * Every member of the account (NOT admin-gated) — for resolving an assignee's NAME
 * to everyone, including the assignee themselves (WEB-271). `listStaff` stays
 * admin-only because it also feeds the reassign PICKER; name display must not be.
 * `list_account_staff` is account-scoped + SECURITY DEFINER, so any member can call it.
 */
export async function listAccountMembers(): Promise<StaffLite[]> {
  const supabase = await createClient();
  // `list_account_staff` doesn't return avatar_url; RLS blocks reading teammates'
  // rows directly, so pull photos through the account-scoped SECURITY DEFINER
  // helper and merge by id (WEB-177).
  const [{ data }, { data: avatars }] = await Promise.all([
    supabase.rpc("list_account_staff"),
    supabase.rpc("account_staff_avatars"),
  ]);
  const avatarById = new Map(
    ((avatars ?? []) as { id: string; avatar_url: string | null }[]).map((a) => [a.id, a.avatar_url ?? null]),
  );
  return ((data ?? []) as { id: string; contact_name: string; is_self?: boolean }[]).map((m) => ({
    id: m.id,
    name: m.contact_name,
    isSelf: Boolean(m.is_self),
    avatarUrl: avatarById.get(m.id) ?? null,
  }));
}

/**
 * WEB-413 — money-hiding is server-side. When the caller can't view financials
 * (a default employee), we DON'T even SELECT the money columns (quote totals,
 * invoice amount, amount_held), so a job's value never reaches the server payload,
 * the client, or logs — not just the UI. `jobValue` then resolves to 0 and callers
 * hide the field. `view_financials` is the single money-READ gate (mirrors the
 * job-detail + Schedule UI gates and the app's isAdmin/can rules).
 */
export function jobSelect(canMoney: boolean): string {
  const quoteCols = canMoney
    ? "quotes(stage, customer_name, customer_address, customer_description, job_summary, notes, total_estimate_low, total_estimate_high)"
    : "quotes(stage, customer_name, customer_address, customer_description, job_summary, notes)";
  const base =
    "id, customer_name, payment_status, invoice_status, work_status, estimated_duration, source, assigned_to, completed_at, created_at, favourite, scheduled_at, target_date, priority, labels";
  return canMoney ? `${base}, amount_held, ${quoteCols}, invoices(amount, status)` : `${base}, ${quoteCols}`;
}

/**
 * Assignee name + avatar lookup maps from a staff list (WEB-426). The single
 * source for turning a job's `assigned_to` id into a display name/avatar; shared
 * by the Jobs list and the project detail's mini jobs table so they never drift.
 */
export function buildStaffMaps(staff: StaffLite[]): {
  nameById: Map<string, string>;
  avatarById: Map<string, string | null>;
} {
  return {
    nameById: new Map(staff.map((s) => [s.id, s.isSelf ? `${s.name} (you)` : s.name])),
    avatarById: new Map(staff.map((s) => [s.id, s.avatarUrl ?? null])),
  };
}

/** Assignee lookup maps for the caller's account (WEB-426) — `buildStaffMaps` over `listStaff`. */
export async function staffMaps(ctx: AuthCtx) {
  return buildStaffMaps(await listStaff(ctx));
}

export async function listJobs(ctx: AuthCtx): Promise<JobRow[]> {
  const supabase = await createClient();
  const uid = ctx.userId;
  const canMoney = deriveAccess(ctx).can("view_financials");

  const [jobsRes, refsRes, staff] = await Promise.all([
    supabase
      .from("jobs")
      .select(jobSelect(canMoney))
      .or(`electrician_id.eq.${uid},assigned_to.eq.${uid}`)
      .eq("archived", false)
      .order("created_at", { ascending: false }),
    supabase.from("referrals").select("job_id").eq("referrer_id", uid).in("status", ["active", "paid"]),
    listStaff(ctx),
  ]);

  const passedAway = new Set((refsRes.data ?? []).map((r: { job_id: string }) => r.job_id));
  const { nameById, avatarById } = buildStaffMaps(staff);

  // `unknown` bridge: a computed (non-literal) select string types `.data` as
  // GenericStringError[], so we assert the shape we selected (WEB-413).
  return ((jobsRes.data ?? []) as unknown as JobRowDb[])
    .filter((row) => !passedAway.has(row.id))
    .map((j) => ({
      id: j.id,
      jobSummary: qActive(j)?.job_summary?.trim() || "",
      customer: resolveCustomerName(cf(j), "Unnamed job"),
      address: qEstimate(j)?.customer_address || "",
      status: effectiveStatus(j),
      paid: j.payment_status === "paid" || j.invoice_status === "paid",
      value: canMoney ? jobValue(j) : 0, // WEB-413 — money hidden server-side for money-blind staff
      assignedTo: j.assigned_to,
      assignedName: j.assigned_to ? nameById.get(j.assigned_to) ?? "Assigned" : "Unassigned",
      assignedAvatar: j.assigned_to ? avatarById.get(j.assigned_to) ?? null : null,
      source: j.source || "—",
      createdAt: j.created_at,
      scheduledAt: j.scheduled_at ?? null,
      estimatedDuration: j.estimated_duration ?? 60,
      priority: j.priority ?? null,
      targetDate: j.target_date ?? null,
      labels: Array.isArray(j.labels) ? j.labels : [],
      favourite: j.favourite ?? false,
    }));
}

export async function getJob(id: string): Promise<JobDetail | null> {
  const supabase = await createClient();
  // WEB-413 — resolve the caller's money access and omit the money columns from the
  // read entirely when they can't view financials, so a job's value is never fetched
  // server-side for a money-blind employee (the detail UI already hides the field).
  const { ctx } = await getAuthContext();
  const canMoney = ctx ? deriveAccess(ctx).can("view_financials") : false;
  const detailBase =
    "id, electrician_id, customer_name, customer_phone, customer_email, customer_lat, customer_lng, customer_photos, proof_of_work, project_id, payment_status, invoice_status, work_status, estimated_duration, source, assigned_to, completed_at, created_at, scheduled_at, target_date, priority, labels";
  const detailQuote = canMoney
    ? "quotes(stage, customer_name, customer_address, customer_description, job_summary, notes, total_estimate_low, total_estimate_high)"
    : "quotes(stage, customer_name, customer_address, customer_description, job_summary, notes)";
  const detailSelect = canMoney
    ? `${detailBase}, amount_held, ${detailQuote}, invoices(amount, status)`
    : `${detailBase}, ${detailQuote}`;
  const { data: j } = await supabase.from("jobs").select(detailSelect).eq("id", id).maybeSingle();
  if (!j) return null;
  // `unknown` bridge — computed select string (see listJobs) (WEB-413).
  const row = j as unknown as JobRowDb & {
    electrician_id: string;
    customer_phone: string | null;
    customer_email: string | null;
    customer_lat: number | null;
    customer_lng: number | null;
    customer_photos: string[] | null;
  };
  const active = qActive(row);
  const signMedia = async (p: string | null) => {
    if (!p) return null;
    const { data } = await supabase.storage.from("project-media").createSignedUrl(p, 3600);
    return data?.signedUrl ?? null;
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const proofRaw = (row as any).proof_of_work;
  const proofOfWork: ProofEntry[] = await Promise.all(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (Array.isArray(proofRaw) ? proofRaw : []).map(async (e: any): Promise<ProofEntry> => {
      const beforePath = e.beforePath || null;
      const afterPath = e.afterPath || null;
      return {
        id: String(e.id ?? ""),
        caption: String(e.caption ?? ""),
        createdAt: String(e.createdAt ?? ""),
        beforePath,
        afterPath,
        beforeUrl: await signMedia(beforePath),
        afterUrl: await signMedia(afterPath),
      };
    }),
  );
  return {
    id: row.id,
    // Raw (no "Unnamed" fallback) so inline edit shows empty → placeholder (WEB-212).
    customer: resolveCustomerName(cf(row), ""),
    phone: resolveCustomerPhone(cf(row)),
    email: resolveCustomerEmail(cf(row)),
    address: active?.customer_address || "",
    status: effectiveStatus(row),
    completed: Boolean(row.completed_at),
    value: canMoney ? jobValue(row) : 0, // WEB-413 — never expose value to money-blind staff
    source: row.source || "—",
    createdAt: row.created_at,
    assignedTo: row.assigned_to,
    electricianId: row.electrician_id,
    lat: row.customer_lat,
    lng: row.customer_lng,
    notes: splitNotes(active?.notes),
    priority: row.priority ?? null,
    targetDate: row.target_date ?? null,
    scheduledAt: row.scheduled_at ?? null,
    estimatedDuration: row.estimated_duration ?? 60,
    labels: Array.isArray(row.labels) ? row.labels : [],
    description: active?.customer_description?.trim() || null,
    jobSummary: active?.job_summary?.trim() || null,
    photos: (row.customer_photos ?? []).filter(
      (p): p is string => typeof p === "string" && p.startsWith("http"),
    ),
    proofOfWork,
    projectId: (row as { project_id?: string | null }).project_id ?? null,
  };
}

/** Certificates not yet attached to any job (WEB-222) — for the "+ Add Certificate" picker. */
export async function listLinkableCerts(): Promise<{ id: string; type: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("eicr_certificates")
    .select("id, certificate_type")
    .is("job_id", null)
    .order("created_at", { ascending: false });
  return ((data ?? []) as { id: string; certificate_type: string | null }[]).map((c) => ({
    id: c.id,
    type: (c.certificate_type ?? "cert").toUpperCase(),
  }));
}

export async function getJobEvents(id: string): Promise<JobEvent[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("job_events")
    .select("id, type, title, body, occurred_at")
    .eq("job_id", id)
    .order("occurred_at", { ascending: false });
  return ((data ?? []) as { id: string; type: string; title: string; body: string | null; occurred_at: string }[]).map(
    (e) => ({ id: e.id, type: e.type, title: e.title, body: e.body, occurredAt: e.occurred_at }),
  );
}

export async function getLinkedCerts(jobId: string): Promise<LinkedCert[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("eicr_certificates")
    .select("id, certificate_type, status")
    .eq("job_id", jobId);
  return ((data ?? []) as { id: string; certificate_type: string | null; status: string | null }[]).map((c) => ({
    id: c.id,
    type: (c.certificate_type ?? "cert").toUpperCase(),
    status: c.status,
  }));
}
