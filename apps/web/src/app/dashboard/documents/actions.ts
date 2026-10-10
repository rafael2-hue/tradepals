"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";

/**
 * Index a freshly-uploaded file in the documents table (WEB-128). Optionally
 * attaches it to a job or project + tags a kind (image/document/receipt) — the
 * Linked-section file attachments (WEB-223). The Document Folder page itself was
 * removed (founder, 9 Oct 2026); files live on their job, customer or project.
 */
export async function addDocument(meta: {
  name: string;
  path: string;
  size: number;
  mime: string;
  jobId?: string | null;
  projectId?: string | null;
  contactId?: string | null;
  kind?: string | null;
  folderId?: string | null;
}): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-337: never index a storage path outside the caller's own account.
  // Legit paths are prefixed with the uploader's uid (Documents library, PDF
  // editor, Tests, assistant uploads) OR the job/project OWNER's uid = the
  // account root (attachments a staff member adds to an account job/project).
  // Anything else means a client is pointing at another account's object.
  const firstSeg = (meta.path ?? "").split("/")[0];
  const { data: acct } = await supabase
    .from("electricians")
    .select("account_owner_id")
    .eq("id", ctx.userId)
    .maybeSingle();
  const accountRoot = ((acct?.account_owner_id as string | null) ?? null) || ctx.userId;
  if (firstSeg !== ctx.userId && firstSeg !== accountRoot) {
    return { error: "Invalid file path." };
  }
  const { error } = await supabase.from("documents").insert({
    electrician_id: ctx.userId,
    name: meta.name,
    path: meta.path,
    size: meta.size,
    mime: meta.mime,
    job_id: meta.jobId ?? null,
    project_id: meta.projectId ?? null,
    contact_id: meta.contactId ?? null,
    kind: meta.kind ?? null,
    folder_id: meta.folderId ?? null,
  });
  if (error) return { error: error.message };
  if (meta.jobId) revalidatePath(`/dashboard/jobs/${meta.jobId}`);
  if (meta.projectId) revalidatePath(`/dashboard/projects/${meta.projectId}`);
  return { error: null };
}

/** Remove a document — the storage object + its index row. */
export async function deleteDocument(
  id: string,
  // The caller passes the file path, but we deliberately IGNORE it for the
  // storage delete (WEB-337): a client-supplied path let a caller aim
  // `storage.remove()` at any object. We resolve the path from the OWNED row
  // instead. Kept in the signature for call-site compatibility.
  _path: string,
  opts?: { jobId?: string | null; projectId?: string | null },
): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-337: verify the caller owns this document row BEFORE touching storage,
  // and delete the object at the row's OWN stored path — never a caller-chosen
  // one. Row scope stays `electrician_id = ctx.userId` (unchanged semantics).
  const { data: row } = await supabase
    .from("documents")
    .select("path")
    .eq("id", id)
    .eq("electrician_id", ctx.userId)
    .maybeSingle();
  if (!row) return { error: "Not found, or you don't have access." };
  const { error } = await supabase.from("documents").delete().eq("id", id).eq("electrician_id", ctx.userId);
  if (error) return { error: error.message };
  if (row.path) await supabase.storage.from("documents").remove([row.path]);
  if (opts?.jobId) revalidatePath(`/dashboard/jobs/${opts.jobId}`);
  if (opts?.projectId) revalidatePath(`/dashboard/projects/${opts.projectId}`);
  return { error: null };
}
