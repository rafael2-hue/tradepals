"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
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
  const target = row.official_quote ? "official_quote" : "quote";
  const base = (row[target] ?? {}) as Record<string, unknown>;

  const { error } = await supabase
    .from("jobs")
    .update({ [target]: { ...base, notes: joinNotes(notes) } })
    .eq("id", jobId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/dashboard/jobs/${jobId}`);
  return { ok: true };
}
