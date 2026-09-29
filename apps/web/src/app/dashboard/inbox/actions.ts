"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { addJobNote } from "@/lib/job-notes-actions";

/**
 * Mark a whole thread (one job's messages) read — fired when it's opened.
 *
 * WEB-266: scope by the thread's `job_id` only, NOT by `electrician_id`. Post-WEB-267
 * `messages` are job-keyed shared inbound customer emails whose `electrician_id` is the
 * capturing owner, not the viewer, so filtering on `ctx.userId` made an assignee's open
 * match zero rows and their unread badge never cleared. RLS still scopes the update to
 * this account's rows. `messages.read` is a single boolean, so this is a shared/account
 * read flag (one staffer reading clears it for all) — same as job_notes.
 */
export async function markThreadRead(jobId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!jobId) return { error: "No thread" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("messages")
    .update({ read: true })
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

/**
 * Clear the whole unread queue for the account.
 *
 * WEB-266: drop the `electrician_id` filter and mark the account's unread shared
 * messages read — RLS scopes the update to this account. Same reason as markThreadRead:
 * these are shared job-keyed emails, so an `electrician_id = ctx.userId` filter matched
 * zero rows for a non-capturing staffer and left their badge stuck. Shared/account-level
 * read semantics (one staffer clears it for all).
 */
export async function markAllRead(): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("messages")
    .update({ read: true })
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
