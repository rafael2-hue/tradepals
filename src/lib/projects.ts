import { createClient } from "@/lib/supabase/server";
import { deriveAccess, type AuthCtx } from "@/lib/access";
import { resolveCustomerName } from "@/lib/job-customer";
import { qActive, cf, jobValue, jobSelect, staffMaps, type JobRowDb } from "@/lib/jobs";
import { effectiveStatus, type JobStatus } from "@/lib/jobs-types";
import { type ProjectRow, type ProjectDetail, type ProjectMember, type ProjectStatus, type Snag } from "@/lib/projects-types";

export { PROJECT_STATUS_META, PROJECT_STATUSES } from "@/lib/projects-types";
export type { ProjectStatus, ProjectRow, ProjectDetail, ProjectMember, Snag, SnagStatus } from "@/lib/projects-types";

/**
 * Projects server data layer (WEB-98). RLS scopes rows to the org (creator +
 * account admins via account_root + members). Counts come from embedded
 * PostgREST relations (jobs.project_id, project_members.project_id).
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function listProjects(_ctx: AuthCtx): Promise<ProjectRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, name, client_company, contact_id, status, site_address, description, starts_on, due_on, created_at, updated_at, favourite, contacts!contact_id(name), jobs(count), project_members(count)",
    )
    .eq("archived", false)
    .order("updated_at", { ascending: false });
  if (error) return [];
  return ((data ?? []) as any[]).map(mapRow);
}

function mapRow(p: any): ProjectRow {
  return {
    id: p.id,
    name: p.name,
    clientCompany: p.client_company,
    contactId: p.contact_id,
    customerName: p.contacts?.name ?? null,
    status: p.status as ProjectStatus,
    siteAddress: p.site_address,
    description: p.description,
    startsOn: p.starts_on,
    dueOn: p.due_on,
    jobCount: p.jobs?.[0]?.count ?? 0,
    memberCount: p.project_members?.[0]?.count ?? 0,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
    favourite: p.favourite ?? false,
  };
}

export async function getProject(id: string): Promise<ProjectDetail | null> {
  const supabase = await createClient();
  const { data: p } = await supabase
    .from("projects")
    .select(
      "id, name, client_company, contact_id, status, site_address, description, starts_on, due_on, snags, meta, created_at, updated_at, contacts!contact_id(name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!p) return null;
  const pr = p as any;

  const { data: mem } = await supabase
    .from("project_members")
    .select(
      "id, electrician_id, external_name, external_email, external_company, external_trade, role, electricians!electrician_id(contact_name, email)",
    )
    .eq("project_id", id)
    .order("created_at");
  const members: ProjectMember[] = ((mem ?? []) as any[]).map((m) => ({
    id: m.id,
    electricianId: m.electrician_id,
    name: m.electrician_id ? (m.electricians?.contact_name ?? "Staff") : (m.external_name ?? "Contact"),
    company: m.electrician_id ? null : (m.external_company ?? null),
    trade: m.electrician_id ? null : (m.external_trade ?? null),
    email: m.electrician_id ? (m.electricians?.email ?? null) : (m.external_email ?? null),
    role: m.role,
    isExternal: !m.electrician_id,
  }));

  const { count: jobCount } = await supabase
    .from("jobs")
    .select("id", { count: "exact", head: true })
    .eq("project_id", id);

  return {
    id: pr.id,
    name: pr.name,
    clientCompany: pr.client_company,
    contactId: pr.contact_id,
    customerName: pr.contacts?.name ?? null,
    status: pr.status as ProjectStatus,
    siteAddress: pr.site_address,
    description: pr.description,
    startsOn: pr.starts_on,
    dueOn: pr.due_on,
    jobCount: jobCount ?? 0,
    memberCount: members.length,
    createdAt: pr.created_at,
    updatedAt: pr.updated_at,
    members,
    snags: await Promise.all(
      (Array.isArray(pr.snags) ? pr.snags : []).map(async (s: any): Promise<Snag> => {
        const beforePath = s.beforePath || null;
        const afterPath = s.afterPath || null;
        const sign = async (p: string | null) => {
          if (!p) return null;
          const { data } = await supabase.storage.from("project-media").createSignedUrl(p, 3600);
          return data?.signedUrl ?? null;
        };
        return {
          id: String(s.id ?? ""),
          title: String(s.title ?? ""),
          note: String(s.note ?? ""),
          location: String(s.location ?? ""),
          status: s.status === "fixed" ? "fixed" : "open",
          createdAt: String(s.createdAt ?? ""),
          beforePath,
          afterPath,
          beforeUrl: await sign(beforePath),
          afterUrl: await sign(afterPath),
        };
      }),
    ),
    meta: (pr.meta as Record<string, unknown>) ?? {},
  };
}

export type ProjectJobLite = {
  id: string;
  title: string; // WEB-426 — the job's one-line title (active quote's job_summary), NOT the customer
  customer: string; // subtitle under the title ("" when unknown)
  status: JobStatus; // effective status (mirrors the Jobs tab)
  scheduledAt: string | null;
  value: number; // money-gated — 0 for money-blind staff (WEB-413)
  assignedName: string;
  assignedAvatar: string | null;
  createdAt: string;
};

/**
 * Jobs already linked to this project (WEB-426). Mirrors the Jobs-tab list loader
 * (`listJobs`) exactly — same quote embed, same `qActive`/`resolveCustomerName`/
 * `effectiveStatus`/`jobValue` helpers and the same money gate — so the project's
 * mini jobs table shows the identical title/status/value/assignee as the Jobs tab.
 * Titled by the active quote's `job_summary` (fallback "Untitled job"); the customer
 * name is the subtitle, never the title. Scoped to this project by `project_id`.
 */
export async function listProjectJobs(ctx: AuthCtx, projectId: string): Promise<ProjectJobLite[]> {
  const supabase = await createClient();
  const canMoney = deriveAccess(ctx).can("view_financials"); // WEB-413 — the money-READ gate
  const [jobsRes, maps] = await Promise.all([
    supabase
      .from("jobs")
      .select(jobSelect(canMoney)) // omits money columns entirely when money-blind (WEB-413)
      .eq("project_id", projectId)
      .order("created_at", { ascending: false }),
    staffMaps(ctx),
  ]);
  const { nameById, avatarById } = maps;
  // `unknown` bridge — a computed (non-literal) select string types `.data` as
  // GenericStringError[], so we assert the shape we selected (WEB-413), as `listJobs` does.
  return ((jobsRes.data ?? []) as unknown as JobRowDb[]).map((j) => ({
    id: j.id,
    title: qActive(j)?.job_summary?.trim() || "Untitled job",
    customer: resolveCustomerName(cf(j), ""),
    status: effectiveStatus(j),
    scheduledAt: j.scheduled_at ?? null,
    value: canMoney ? jobValue(j) : 0, // WEB-413 — money hidden server-side for money-blind staff
    assignedName: j.assigned_to ? nameById.get(j.assigned_to) ?? "Assigned" : "Unassigned",
    assignedAvatar: j.assigned_to ? avatarById.get(j.assigned_to) ?? null : null,
    createdAt: j.created_at ?? "",
  }));
}

/**
 * Org jobs not yet attached to any project — the "+ Add job" picker source.
 * Labelled by the active quote's `job_summary` (WEB-426) so the picker matches the
 * mini-table's Job column, falling back to the customer name, then "Untitled job".
 */
export async function listLinkableJobs(_ctx: AuthCtx): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("jobs")
    .select("id, customer_name, created_at, quotes(stage, job_summary, customer_name), contacts!contact_id(name)")
    .is("project_id", null)
    .order("created_at", { ascending: false })
    .limit(100);
  return ((data ?? []) as any[]).map((j) => {
    const quotes = Array.isArray(j.quotes) ? j.quotes : [];
    const active =
      quotes.find((q: any) => q.stage === "final") ?? quotes.find((q: any) => q.stage === "estimate");
    const title = active?.job_summary?.trim();
    const customer = j.customer_name || active?.customer_name || j.contacts?.name;
    return { id: j.id, name: title || customer || "Untitled job" };
  });
}

/**
 * Certificates linked to a project (WEB-223) — either directly (project_id) OR
 * through one of the project's jobs (WEB-353). A cert attached to a job that
 * belongs to the project should surface here even if its project_id was never
 * set manually, so the project's Certificates section is complete.
 */
export async function listProjectCerts(projectId: string): Promise<{ id: string; type: string; status: string | null }[]> {
  const supabase = await createClient();
  const { data: jobRows } = await supabase.from("jobs").select("id").eq("project_id", projectId);
  const jobIds = ((jobRows ?? []) as { id: string }[]).map((j) => j.id);

  let query = supabase.from("eicr_certificates").select("id, certificate_type, status");
  query = jobIds.length
    ? query.or(`project_id.eq.${projectId},job_id.in.(${jobIds.join(",")})`)
    : query.eq("project_id", projectId);
  const { data } = await query;
  return ((data ?? []) as { id: string; certificate_type: string | null; status: string | null }[]).map((c) => ({
    id: c.id,
    type: (c.certificate_type ?? "cert").toUpperCase(),
    status: c.status,
  }));
}

/** Certificates not yet attached to any project (WEB-223) — for the "+ Add Certificate" picker. */
export async function listLinkableProjectCerts(): Promise<{ id: string; type: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("eicr_certificates")
    .select("id, certificate_type")
    .is("project_id", null)
    .order("created_at", { ascending: false });
  return ((data ?? []) as { id: string; certificate_type: string | null }[]).map((c) => ({
    id: c.id,
    type: (c.certificate_type ?? "cert").toUpperCase(),
  }));
}

/** Contacts for the customer picker. */
export async function listProjectContacts(ctx: AuthCtx): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("contacts")
    .select("id, name")
    .eq("electrician_id", ctx.userId)
    .order("name")
    .limit(500);
  return ((data ?? []) as any[]).map((c) => ({ id: c.id, name: c.name || "Customer" }));
}

export type ProjectEvent = { id: string; type: string; title: string; occurredAt: string };

export async function getProjectEvents(id: string): Promise<ProjectEvent[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("project_events")
    .select("id, type, title, occurred_at")
    .eq("project_id", id)
    .order("occurred_at", { ascending: false })
    .limit(50);
  return ((data ?? []) as any[]).map((e) => ({
    id: e.id,
    type: e.type,
    title: e.title || e.type,
    occurredAt: e.occurred_at,
  }));
}
