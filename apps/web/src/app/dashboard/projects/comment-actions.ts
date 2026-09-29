"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";

/** Post a comment to a project (WEB-172). RLS enforces project access + self-authorship. */
export async function addProjectComment(projectId: string, body: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const text = body.trim();
  if (!text) return { error: "Comment is empty" };

  const supabase = await createClient();
  const { error } = await supabase.from("project_comments").insert({ project_id: projectId, user_id: ctx.userId, body: text });
  if (error) return { error: "Couldn't post the comment — please try again." };
  // Notify the project's owner + members (WEB-268).
  await supabase.rpc("notify_project", { p_project_id: projectId, p_type: "project_comment", p_body: text });
  revalidatePath(`/dashboard/projects/${projectId}`);
  revalidatePath("/dashboard/inbox");
  return { error: null };
}

/** Delete your own comment (RLS: author only). */
export async function deleteProjectComment(id: string, projectId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };

  const supabase = await createClient();
  const { error } = await supabase.from("project_comments").delete().eq("id", id);
  if (error) return { error: "Couldn't delete the comment." };
  revalidatePath(`/dashboard/projects/${projectId}`);
  revalidatePath("/dashboard/inbox");
  return { error: null };
}
