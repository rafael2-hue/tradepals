"use server";

import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { createQuote } from "@/app/dashboard/quotes/actions";
import { updateJobMeta } from "@/app/dashboard/jobs/actions";

/** Rotate the caller's calendar feed token (WEB-202) — revokes the old .ics URL. */
export async function rotateCalendarToken(): Promise<{ token: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { token: null };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rotate_calendar_token");
  if (error) return { token: null };
  return { token: (data as string) ?? null };
}

/**
 * Quick-create a job from an empty calendar slot (WEB-207) — a blank job scheduled at
 * the picked day+time(+duration), landing on the editable job. Reuses createQuote
 * (create_guest_job) for the record, then stamps the schedule via updateJobMeta.
 */
export async function quickCreateJob(scheduledAt: string, durationMinutes: number): Promise<{ jobId: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { jobId: null };
  // Empty fields (not "New job") so the detail opens with editable placeholders (WEB-212).
  const r = await createQuote({
    name: "",
    phone: "",
    email: "",
    quote: {
      customer_name: "",
      customer_address: "",
      customer_description: "",
      job_summary: "",
      line_items: [],
      total_estimate_low: 0,
      total_estimate_high: 0,
      notes: "",
      urgency: "routine",
      timestamp: new Date().toISOString(),
    },
  });
  if (r.error || !r.jobId) return { jobId: null };
  await updateJobMeta(r.jobId, { scheduledAt, estimatedDuration: durationMinutes });
  return { jobId: r.jobId };
}
