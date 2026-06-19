"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Quote } from "@/lib/types";

/**
 * Save the electrician's official quote (WEB-58) — mirrors the app's
 * `saveOfficialQuote`: writes the `official_quote` JSONB + flips
 * `quote_stage` to 'final', so the web-built quote is identical to the app's
 * and feeds the invoice amount the same way. RLS scopes the write to the job's
 * owner/assignee. (PDF preview + email/SMS send are deferred — the app generates
 * those client-side with no shared edge fn to reuse yet.)
 */
export async function saveOfficialQuote(jobId: string, quote: Quote): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };
  if (!quote.line_items?.length && !quote.total_estimate_high) {
    return { error: "Add at least a total or a line item." };
  }

  const { error } = await supabase
    .from("jobs")
    .update({ official_quote: quote, quote_stage: "final" })
    .eq("id", jobId);
  if (error) return { error: error.message };

  await supabase.rpc("append_job_event", {
    p_job_id: jobId,
    p_type: "quote_updated",
    p_title: "Official quote saved",
  });

  revalidatePath(`/dashboard/quotes/${jobId}`);
  revalidatePath(`/dashboard/jobs/${jobId}`);
  revalidatePath("/dashboard/quotes");
  return { error: null };
}
