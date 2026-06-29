"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { addJobNote } from "@/lib/job-notes-actions";

/** Mark a whole thread (one job's messages) read — fired when it's opened. */
export async function markThreadRead(jobId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!jobId) return { error: "No thread" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("messages")
    .update({ read: true })
    .eq("electrician_id", ctx.userId)
    .eq("job_id", jobId)
    .eq("read", false);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/inbox");
  return { error: null };
}

/** Clear the current user's unread notifications (WEB-268) — fired when the Inbox opens. */
export async function markNotificationsRead(): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("recipient_id", ctx.userId)
    .is("read_at", null);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/inbox");
  return { error: null };
}

/** Clear the whole unread queue. */
export async function markAllRead(): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("messages")
    .update({ read: true })
    .eq("electrician_id", ctx.userId)
    .eq("read", false);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/inbox");
  return { error: null };
}

/**
 * Reply in place on a job thread (WEB-267). A reply IS a job note — written to
 * `job_notes` (one channel) so it shows in the job's Notes AND the unified Inbox,
 * and is visible to everyone on the job (owner + assignee + admins) via the
 * job_notes RLS, not just the sender. (Was: an owner-scoped `messages` insert that
 * only the author ever saw.)
 */
export async function replyToJob(jobId: string, body: string): Promise<{ error: string | null }> {
  if (!jobId) return { error: "No thread to reply to" };
  const res = await addJobNote(jobId, body);
  return { error: res.ok ? null : res.error ?? "Couldn't send your reply." };
}
