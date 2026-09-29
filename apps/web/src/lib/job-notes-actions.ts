"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { joinNotes } from "@/lib/notes";

/**
 * Persist a job's notes (WEB-67). Notes live in the quote JSONB as one string
 * (record-separator delimited) — same model + format as the app's
 * `updateJobNotes`, so notes written here show up in the app and vice-versa.
 * Writes to `official_quote.notes` when an official quote exists, else
 * `quote.notes`. RLS scopes the update to jobs the signed-in account owns or is
 * assigned, so a forged jobId can't touch another account's data.
 */
export async function saveJobNotes(
  jobId: string,
  notes: string[],
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();

  const { data, error: readErr } = await supabase
    .from("jobs")
    .select("quote, official_quote")
    .eq("id", jobId)
    .maybeSingle();
  if (readErr) return { ok: false, error: readErr.message };
  if (!data) return { ok: false, error: "Job not found." };

  const row = data as {
    quote: Record<string, unknown> | null;
    official_quote: Record<string, unknown> | null;
  };
  // WEB-258 Phase 6 — notes live on the quote; write the right stage's quotes row via the
  // RPC (reverse-sync mirrors it back to jobs). Official quote if one exists, else estimate.
  const stage = row.official_quote ? "final" : "estimate";
  const base = (row.official_quote ?? row.quote ?? {}) as Record<string, unknown>;
  const { error } = await supabase.rpc("web258_write_quote", {
    p_job_id: jobId,
    p_stage: stage,
    p_content: { ...base, notes: joinNotes(notes) },
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/dashboard/jobs/${jobId}`);
  return { ok: true };
}

/** Add an authored note (WEB-196) — captures who wrote it + when (job_notes table). */
export async function addJobNote(jobId: string, body: string): Promise<{ ok: boolean; error?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  const text = body.trim();
  if (!text) return { ok: false, error: "Note is empty" };

  const supabase = await createClient();
  const { error } = await supabase.from("job_notes").insert({ job_id: jobId, author_id: ctx.userId, body: text });
  if (error) return { ok: false, error: "Couldn't save your note — please try again." };
  // Notify everyone else on the job (WEB-268) — covers inbox replies too (they're notes now).
  await supabase.rpc("notify_job", { p_job_id: jobId, p_type: "job_note", p_body: text });
  revalidatePath(`/dashboard/jobs/${jobId}`);
  revalidatePath("/dashboard/inbox");
  return { ok: true };
}

/** Delete your own authored note. */
export async function deleteJobNote(id: string, jobId: string): Promise<{ ok: boolean; error?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };

  const supabase = await createClient();
  const { error } = await supabase.from("job_notes").delete().eq("id", id);
  if (error) return { ok: false, error: "Couldn't delete the note." };
  revalidatePath(`/dashboard/jobs/${jobId}`);
  revalidatePath("/dashboard/inbox");
  return { ok: true };
}
