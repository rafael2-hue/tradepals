"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { listJobs, listStaff, type StaffLite } from "@/lib/jobs";

/** Owner's jobs as {id, label} for the Inbox "Link to job" picker (WEB-190). */
export async function listLinkableJobs(): Promise<{ id: string; label: string }[]> {
  const { ctx } = await getAuthContext();
  if (!ctx) return [];
  const jobs = await listJobs(ctx);
  return jobs.map((j) => ({ id: j.id, label: j.customer || j.address || "Job" }));
}

/** Assignable staff for the "create job from email" flow (WEB-190) — [] if not an admin. */
export async function listAssignableStaff(): Promise<StaffLite[]> {
  const { ctx } = await getAuthContext();
  if (!ctx) return [];
  return listStaff(ctx);
}

/** Link an inbound email to a job; it then shows on that job's record (WEB-190). */
export async function linkEmailToJob(input: {
  jobId: string;
  messageId: string;
  threadId?: string;
  fromEmail?: string;
  subject?: string;
  snippet?: string;
}): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!input.jobId || !input.messageId) return { error: "Missing email or job" };

  const supabase = await createClient();
  const { error } = await supabase.from("email_links").insert({
    electrician_id: ctx.userId,
    job_id: input.jobId,
    provider: "gmail",
    message_id: input.messageId,
    thread_id: input.threadId ?? null,
    from_email: input.fromEmail ?? null,
    subject: input.subject ?? null,
    snippet: input.snippet ?? null,
  });
  if (error) {
    if (error.code === "23505") return { error: null }; // already linked — fine
    return { error: "Couldn't link the email — please try again." };
  }
  revalidatePath(`/dashboard/jobs/${input.jobId}`);
  return { error: null };
}
