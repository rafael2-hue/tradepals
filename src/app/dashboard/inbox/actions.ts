"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";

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

/** Reply in place — sends an electrician message on the job thread. */
export async function replyToJob(jobId: string, body: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const text = body.trim();
  if (!text) return { error: "Message is empty" };
  if (!jobId) return { error: "No thread to reply to" };
  const supabase = await createClient();
  const { error } = await supabase.from("messages").insert({
    job_id: jobId,
    electrician_id: ctx.userId,
    sender_type: "electrician",
    body: text,
    read: true,
  });
  if (error) return { error: error.message };
  revalidatePath("/dashboard/inbox");
  return { error: null };
}
