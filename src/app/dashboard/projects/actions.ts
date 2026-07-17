"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { createContact } from "@/app/dashboard/customers/actions";
import type { ProjectStatus } from "@/lib/projects-types";

/**
 * Projects actions (WEB-98). Mirror the Jobs pattern: getAuthContext → supabase
 * write (RLS enforces org scope) → revalidatePath.
 */

function revalidate(id?: string) {
  if (id) revalidatePath(`/dashboard/projects/${id}`);
  revalidatePath("/dashboard/projects");
  revalidatePath("/dashboard");
}

/** Append a project activity event (best-effort; never blocks the write). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function logEvent(supabase: any, projectId: string, userId: string, type: string, title: string) {
  try {
    await supabase.from("project_events").insert({ project_id: projectId, type, title, created_by: userId });
  } catch {
    /* activity logging is non-critical */
  }
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * WEB-338 — app-layer ownership gate for Projects mutations (defense-in-depth,
 * parallel to the jobs fix in WEB-279). Confirms the caller can actually reach
 * the project before we touch its members / snags / events or link resources to
 * it, instead of trusting a client-supplied id and leaning on RLS alone.
 *
 * Returns true when the project is visible to the caller — their own project, an
 * account admin's org project, or one they're a member of (exactly what the
 * projects SELECT policies allow) — and false when it isn't (wrong account /
 * deleted). Deliberately NOT filtered by `electrician_id = ctx.userId`: the
 * "Account admins update org projects" RLS policy lets an admin manage a team
 * member's project, so a hard owner filter would block legitimate in-account
 * access. The write itself is still RLS-scoped; this just refuses obviously
 * out-of-account ids up front.
 */
async function canAccessProject(supabase: SupabaseServerClient, projectId: string): Promise<boolean> {
  const { data } = await supabase.from("projects").select("id").eq("id", projectId).maybeSingle();
  return Boolean(data);
}

export async function createProject(input: {
  name: string;
  clientCompany?: string;
  contactId?: string | null;
  siteAddress?: string;
  description?: string;
  startsOn?: string;
  dueOn?: string;
}): Promise<{ error: string | null; id?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!input.name.trim()) return { error: "Give the project a name." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .insert({
      electrician_id: ctx.userId,
      name: input.name.trim(),
      client_company: input.clientCompany?.trim() || null,
      contact_id: input.contactId || null,
      site_address: input.siteAddress?.trim() || null,
      description: input.description?.trim() || null,
      starts_on: input.startsOn || null,
      due_on: input.dueOn || null,
      status: "active",
    })
    .select("id")
    .single();
  if (error) {
    console.error("[createProject] insert failed:", error.message);
    return { error: "Couldn't create the project just now — please try again." };
  }
  const newId = (data as { id: string }).id;
  await logEvent(supabase, newId, ctx.userId, "created", "Project created");
  revalidate();
  return { error: null, id: newId };
}

/**
 * Create an empty, editable project and return its id (WEB-250) — the "Create A
 * New Project" entry point. Mirrors createEmptyJob: lands on the editable detail
 * page (no modal); the user fills it in inline there.
 */
export async function createEmptyProject(): Promise<{ error: string | null; id?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .insert({ electrician_id: ctx.userId, name: "", status: "active" })
    .select("id")
    .single();
  if (error) {
    console.error("[createEmptyProject] insert failed:", error.message);
    return { error: "Couldn't create the project just now — please try again." };
  }
  const id = (data as { id: string }).id;
  await logEvent(supabase, id, ctx.userId, "created", "Project created");
  revalidate();
  return { error: null, id };
}

/** Duplicate a project (WEB-250) — a fresh project copying the source's fields. */
export async function duplicateProject(projectId: string): Promise<{ error: string | null; id?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-338: this read is RLS-scoped (own / admin org / member-visible project),
  // so a cross-account id returns no row → "Project not found"; the copy is then
  // always inserted under the caller's own electrician_id below.
  const { data: src } = await supabase
    .from("projects")
    .select("name, client_company, contact_id, site_address, description, starts_on, due_on")
    .eq("id", projectId)
    .maybeSingle();
  if (!src) return { error: "Project not found." };
  const s = src as {
    name: string | null;
    client_company: string | null;
    contact_id: string | null;
    site_address: string | null;
    description: string | null;
    starts_on: string | null;
    due_on: string | null;
  };
  const { data, error } = await supabase
    .from("projects")
    .insert({
      electrician_id: ctx.userId,
      name: `${s.name?.trim() || "Project"} (copy)`,
      client_company: s.client_company,
      contact_id: s.contact_id,
      site_address: s.site_address,
      description: s.description,
      starts_on: s.starts_on,
      due_on: s.due_on,
      status: "active",
    })
    .select("id")
    .single();
  if (error) return { error: "Couldn't duplicate the project." };
  const id = (data as { id: string }).id;
  await logEvent(supabase, id, ctx.userId, "created", "Project created (duplicate)");
  revalidate();
  return { error: null, id };
}

export async function updateProject(
  id: string,
  input: Partial<{
    name: string;
    clientCompany: string;
    contactId: string | null;
    siteAddress: string;
    description: string;
    startsOn: string | null;
    dueOn: string | null;
    meta: Record<string, unknown>; // WEB-426 — shallow-merged into projects.meta jsonb (e.g. { type })
  }>,
): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };

  const supabase = await createClient();

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.name !== undefined) patch.name = input.name.trim() || null;
  if (input.clientCompany !== undefined) patch.client_company = input.clientCompany.trim() || null;
  if (input.contactId !== undefined) patch.contact_id = input.contactId || null;
  if (input.siteAddress !== undefined) patch.site_address = input.siteAddress.trim() || null;
  if (input.description !== undefined) patch.description = input.description.trim() || null;
  if (input.startsOn !== undefined) patch.starts_on = input.startsOn || null;
  if (input.dueOn !== undefined) patch.due_on = input.dueOn || null;
  // WEB-426 — Type lives in projects.meta jsonb (no migration; column already exists).
  // Shallow-merge onto the current meta so we never clobber sibling keys.
  if (input.meta !== undefined) {
    const { data: cur } = await supabase.from("projects").select("meta").eq("id", id).maybeSingle();
    const existing =
      cur && typeof (cur as { meta?: unknown }).meta === "object" && (cur as { meta?: unknown }).meta !== null
        ? ((cur as { meta: Record<string, unknown> }).meta)
        : {};
    patch.meta = { ...existing, ...input.meta };
  }

  // WEB-338: scope by RLS (own / account-admin org project) and treat a 0-row
  // write as "not yours" — surfaces a cross-account id instead of silently
  // no-op'ing. Not `.eq(electrician_id)`: that would block account admins who
  // legitimately edit a team member's project.
  const { data: updated, error } = await supabase.from("projects").update(patch).eq("id", id).select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0)
    return { error: "Couldn't save — this project may have been removed, or you don't have access to it." };
  revalidate(id);
  return { error: null };
}

/**
 * Create a customer from the Project's Customer property and link it (WEB-448).
 *
 * Mirrors the Job fix (WEB-447/`createJobContact`): the Project detail's Customer
 * row was a picker of *existing* contacts only — on an account with none it showed
 * a bare "—" with no way to set or create one. This restores creation without a
 * parallel path: the contact is written by the Customers CRM's own `createContact`
 * (same `contacts` row, same validation, same "created" activity event), then
 * linked through the existing `updateProject({ contactId })`, so projects.contact_id
 * and the derived customer name stay in lockstep with the picker.
 */
export async function createProjectContact(
  projectId: string,
  input: { name: string; phone: string; email: string; address: string },
): Promise<{ error: string | null; id?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const created = await createContact({ ...input, notes: "" });
  if (created.error || !created.id) return { error: created.error ?? "Couldn't create the customer." };
  const linked = await updateProject(projectId, { contactId: created.id });
  if (linked.error) return { error: linked.error };
  return { error: null, id: created.id };
}

export async function updateProjectStatus(id: string, status: ProjectStatus): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-338: verify the row is ours (own / admin org project) before logging.
  const { data: updated, error } = await supabase
    .from("projects")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0)
    return { error: "Couldn't update — this project may have been removed, or you don't have access to it." };
  await logEvent(supabase, id, ctx.userId, "status", `Marked ${status.replace(/_/g, " ")}`);
  revalidate(id);
  return { error: null };
}

export async function deleteProject(id: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-338: delete is owner-only at the DB (no admin-delete policy), so scope
  // explicitly by electrician_id to mirror that and detect a 0-row (denied) delete.
  const { data: deleted, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .eq("electrician_id", ctx.userId)
    .select("id");
  if (error) return { error: error.message };
  if (!deleted || deleted.length === 0)
    return { error: "Couldn't delete — this project may have been removed, or you don't have access to it." };
  revalidate();
  return { error: null };
}

/** Favourite / archive a project (WEB-251) — row-menu standard actions. */
export async function setProjectFavourite(id: string, favourite: boolean): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-338: RLS-scoped write + 0-row denial detection (own / admin org project).
  const { data: updated, error } = await supabase.from("projects").update({ favourite }).eq("id", id).select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0)
    return { error: "Couldn't update — this project may have been removed, or you don't have access to it." };
  revalidate(id);
  return { error: null };
}

export async function setProjectArchived(id: string, archived: boolean): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-338: RLS-scoped write + 0-row denial detection (own / admin org project).
  const { data: updated, error } = await supabase.from("projects").update({ archived }).eq("id", id).select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0)
    return { error: "Couldn't update — this project may have been removed, or you don't have access to it." };
  revalidate(id);
  return { error: null };
}

export async function addProjectMember(
  projectId: string,
  input: {
    electricianId?: string | null;
    externalName?: string;
    externalCompany?: string;
    externalTrade?: string;
    externalEmail?: string;
    role?: string;
  },
): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!input.electricianId && !input.externalName?.trim())
    return { error: "Pick a staff member or enter a name." };

  const supabase = await createClient();
  // WEB-338: confirm the project is one the caller can reach before adding a
  // member for a client-supplied projectId (RLS WITH CHECK still backstops the write).
  if (!(await canAccessProject(supabase, projectId)))
    return { error: "Couldn't find that project, or you don't have access to it." };
  const { error } = await supabase.from("project_members").insert({
    project_id: projectId,
    electrician_id: input.electricianId || null,
    external_name: input.electricianId ? null : input.externalName?.trim() || null,
    external_company: input.electricianId ? null : input.externalCompany?.trim() || null,
    external_trade: input.electricianId ? null : input.externalTrade?.trim() || null,
    external_email: input.electricianId ? null : input.externalEmail?.trim() || null,
    role: input.role || "member",
    added_by: ctx.userId,
  });
  if (error) return { error: error.message };
  await logEvent(supabase, projectId, ctx.userId, "member_added", "Member added");
  revalidate(projectId);
  return { error: null };
}

export async function removeProjectMember(projectId: string, memberId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-338: confirm the project is one the caller can reach before removing a
  // member for a client-supplied projectId (RLS still backstops the delete).
  if (!(await canAccessProject(supabase, projectId)))
    return { error: "Couldn't find that project, or you don't have access to it." };
  const { error } = await supabase.from("project_members").delete().eq("id", memberId).eq("project_id", projectId);
  if (error) return { error: error.message };
  revalidate(projectId);
  return { error: null };
}

export async function linkJobToProject(projectId: string, jobId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-338/339: prove the target project resolves to a caller-visible row before
  // pointing a job at it (defense-in-depth, matches the other project mutations) —
  // otherwise a caller could file their job under another business's project.
  if (!(await canAccessProject(supabase, projectId)))
    return { error: "Couldn't find that project, or you don't have access to it." };
  // Scope the mutated job to a row the caller may update (RLS: owner OR assignee)
  // and require a row back, so an RLS-blocked / foreign job is denied explicitly.
  const { data: updated, error } = await supabase
    .from("jobs")
    .update({ project_id: projectId })
    .eq("id", jobId)
    .select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0) return { error: "Job not found" };
  // Cascade the project onto that job's certificates (WEB-353) so the project's
  // Certificates section is complete and project-keyed reporting + the WEB-265
  // cert-retention rules stay correct. Additive; eicr_certificates is shared with
  // the mobile app, so this only sets project_id and never blanks other fields.
  await supabase.from("eicr_certificates").update({ project_id: projectId }).eq("job_id", jobId);
  await logEvent(supabase, projectId, ctx.userId, "job_linked", "Job linked");
  revalidate(projectId);
  revalidatePath("/dashboard/jobs");
  revalidatePath("/dashboard/certificates");
  return { error: null };
}

export async function unlinkJobFromProject(projectId: string, jobId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-339: scope the write to a job the caller may update (RLS: owner OR
  // assignee); deny explicitly if no such row.
  const { data: updated, error } = await supabase
    .from("jobs")
    .update({ project_id: null })
    .eq("id", jobId)
    .select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0) return { error: "Job not found" };
  // Reverse the cascade (WEB-353): drop the project from this job's certs, but ONLY
  // where they still point at THIS project — never blank a cert that was manually
  // re-linked to a different project. Reversible + additive for the shared mobile app.
  await supabase
    .from("eicr_certificates")
    .update({ project_id: null })
    .eq("job_id", jobId)
    .eq("project_id", projectId);
  revalidate(projectId);
  revalidatePath("/dashboard/jobs");
  revalidatePath("/dashboard/certificates");
  return { error: null };
}

/* ── Linked certificates (eicr_certificates.project_id; WEB-223) ── */

export async function linkCertToProject(projectId: string, certId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-338/339: target project must resolve to a caller-visible row before a cert
  // is filed under it and an event logged against it.
  if (!(await canAccessProject(supabase, projectId)))
    return { error: "Couldn't find that project, or you don't have access to it." };
  // Scope the mutated cert to the caller (certs are owner-scoped); require a row
  // back so an RLS-blocked / foreign cert is denied explicitly.
  const { data: updated, error } = await supabase
    .from("eicr_certificates")
    .update({ project_id: projectId })
    .eq("id", certId)
    .eq("electrician_id", ctx.userId)
    .select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0) return { error: "Certificate not found" };
  await logEvent(supabase, projectId, ctx.userId, "cert_linked", "Certificate linked");
  revalidate(projectId);
  revalidatePath("/dashboard/certificates");
  return { error: null };
}

export async function unlinkCertFromProject(projectId: string, certId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-339: scope the write to a cert the caller owns; deny explicitly if none.
  const { data: updated, error } = await supabase
    .from("eicr_certificates")
    .update({ project_id: null })
    .eq("id", certId)
    .eq("electrician_id", ctx.userId)
    .select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0) return { error: "Certificate not found" };
  revalidate(projectId);
  revalidatePath("/dashboard/certificates");
  return { error: null };
}

/* ── Snaglist (stored in projects.snags jsonb; WEB-98) ──────────────────────── */

type SnagItem = {
  id: string;
  title: string;
  note: string;
  location: string;
  status: "open" | "fixed";
  createdAt: string;
  beforePath?: string | null;
  afterPath?: string | null;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readSnags(supabase: any, projectId: string): Promise<SnagItem[]> {
  const { data } = await supabase.from("projects").select("snags").eq("id", projectId).maybeSingle();
  return Array.isArray(data?.snags) ? (data.snags as SnagItem[]) : [];
}

async function writeSnags(projectId: string, snags: SnagItem[]): Promise<{ error: string | null }> {
  const supabase = await createClient();
  // WEB-338: gate the snag write on a project the caller can actually update
  // (RLS: own / admin org project). A 0-row result means it isn't theirs.
  const { data: updated, error } = await supabase
    .from("projects")
    .update({ snags, updated_at: new Date().toISOString() })
    .eq("id", projectId)
    .select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0)
    return { error: "Couldn't save — this project may have been removed, or you don't have access to it." };
  revalidate(projectId);
  return { error: null };
}

export async function addSnag(
  projectId: string,
  input: { title: string; note?: string; location?: string },
): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!input.title.trim()) return { error: "Add a title." };
  const supabase = await createClient();
  const snags = await readSnags(supabase, projectId);
  const snag: SnagItem = {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    note: input.note?.trim() || "",
    location: input.location?.trim() || "",
    status: "open",
    createdAt: new Date().toISOString(),
  };
  return writeSnags(projectId, [...snags, snag]);
}

export async function updateSnag(
  projectId: string,
  snagId: string,
  patch: Partial<{
    title: string;
    note: string;
    location: string;
    status: "open" | "fixed";
    beforePath: string | null;
    afterPath: string | null;
  }>,
): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const snags = await readSnags(supabase, projectId);
  const next = snags.map((s) =>
    s.id === snagId
      ? {
          ...s,
          ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
          ...(patch.note !== undefined ? { note: patch.note.trim() } : {}),
          ...(patch.location !== undefined ? { location: patch.location.trim() } : {}),
          ...(patch.status !== undefined ? { status: patch.status } : {}),
          ...(patch.beforePath !== undefined ? { beforePath: patch.beforePath } : {}),
          ...(patch.afterPath !== undefined ? { afterPath: patch.afterPath } : {}),
        }
      : s,
  );
  return writeSnags(projectId, next);
}

export async function removeSnag(projectId: string, snagId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const snags = await readSnags(supabase, projectId);
  return writeSnags(projectId, snags.filter((s) => s.id !== snagId));
}
