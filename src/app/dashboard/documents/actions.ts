"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";

/**
 * Index a freshly-uploaded file in the documents table (WEB-128). Optionally
 * attaches it to a job or project + tags a kind (image/document/receipt) — the
 * Linked-section file attachments (WEB-223).
 */
export async function addDocument(meta: {
  name: string;
  path: string;
  size: number;
  mime: string;
  jobId?: string | null;
  projectId?: string | null;
  kind?: string | null;
}): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.from("documents").insert({
    electrician_id: ctx.userId,
    name: meta.name,
    path: meta.path,
    size: meta.size,
    mime: meta.mime,
    job_id: meta.jobId ?? null,
    project_id: meta.projectId ?? null,
    kind: meta.kind ?? null,
  });
  if (error) return { error: error.message };
  revalidatePath("/dashboard/documents");
  if (meta.jobId) revalidatePath(`/dashboard/jobs/${meta.jobId}`);
  if (meta.projectId) revalidatePath(`/dashboard/projects/${meta.projectId}`);
  return { error: null };
}

/** Remove a document — the storage object + its index row. */
export async function deleteDocument(
  id: string,
  path: string,
  opts?: { jobId?: string | null; projectId?: string | null },
): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  await supabase.storage.from("documents").remove([path]);
  const { error } = await supabase.from("documents").delete().eq("id", id).eq("electrician_id", ctx.userId);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/documents");
  if (opts?.jobId) revalidatePath(`/dashboard/jobs/${opts.jobId}`);
  if (opts?.projectId) revalidatePath(`/dashboard/projects/${opts.projectId}`);
  return { error: null };
}
