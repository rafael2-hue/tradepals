"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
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
  if (error) return { error: error.message };
  revalidate();
  return { error: null, id: (data as { id: string }).id };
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
  }>,
): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.name !== undefined) patch.name = input.name.trim() || null;
  if (input.clientCompany !== undefined) patch.client_company = input.clientCompany.trim() || null;
  if (input.contactId !== undefined) patch.contact_id = input.contactId || null;
  if (input.siteAddress !== undefined) patch.site_address = input.siteAddress.trim() || null;
  if (input.description !== undefined) patch.description = input.description.trim() || null;
  if (input.startsOn !== undefined) patch.starts_on = input.startsOn || null;
  if (input.dueOn !== undefined) patch.due_on = input.dueOn || null;

  const supabase = await createClient();
  const { error } = await supabase.from("projects").update(patch).eq("id", id);
  if (error) return { error: error.message };
  revalidate(id);
  return { error: null };
}

export async function updateProjectStatus(id: string, status: ProjectStatus): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("projects")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidate(id);
  return { error: null };
}

export async function deleteProject(id: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidate();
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
  revalidate(projectId);
  return { error: null };
}

export async function removeProjectMember(projectId: string, memberId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.from("project_members").delete().eq("id", memberId).eq("project_id", projectId);
  if (error) return { error: error.message };
  revalidate(projectId);
  return { error: null };
}

export async function linkJobToProject(projectId: string, jobId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.from("jobs").update({ project_id: projectId }).eq("id", jobId);
  if (error) return { error: error.message };
  revalidate(projectId);
  revalidatePath("/dashboard/jobs");
  return { error: null };
}

export async function unlinkJobFromProject(projectId: string, jobId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.from("jobs").update({ project_id: null }).eq("id", jobId);
  if (error) return { error: error.message };
  revalidate(projectId);
  revalidatePath("/dashboard/jobs");
  return { error: null };
}
