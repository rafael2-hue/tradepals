"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Job actions for the control center (WEB-38). Reassignment goes through the
 * `assign_job` RPC and status changes write a `job_events` row via
 * `append_job_event` — exactly the app's pattern, so the timeline + assignment
 * sync straight back to the phone. RLS/RPC guards enforce permission server-side.
 */

function revalidate(jobId: string) {
  revalidatePath(`/dashboard/jobs/${jobId}`);
  revalidatePath("/dashboard/jobs");
  revalidatePath("/dashboard");
}

export async function reassignJob(
  jobId: string,
  assigneeId: string,
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("assign_job", {
    p_job_id: jobId,
    p_assignee_id: assigneeId,
  });
  if (error) return { error: error.message };
  revalidate(jobId);
  return { error: null };
}

export async function markComplete(jobId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("jobs")
    .update({ payment_status: "released", completed_at: new Date().toISOString() })
    .eq("id", jobId);
  if (error) return { error: error.message };
  await supabase.rpc("append_job_event", {
    p_job_id: jobId,
    p_type: "job_completed",
    p_title: "Job completed",
  });
  revalidate(jobId);
  return { error: null };
}

export async function markInvoiced(jobId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const sentAt = new Date().toISOString();
  const { error } = await supabase
    .from("jobs")
    .update({ invoice_status: "sent", invoice_sent_at: sentAt })
    .eq("id", jobId);
  if (error) return { error: error.message };
  await supabase.rpc("append_job_event", {
    p_job_id: jobId,
    p_type: "invoice_sent",
    p_title: "Marked as invoiced",
    p_occurred_at: sentAt,
  });
  revalidate(jobId);
  return { error: null };
}

export async function markPaid(jobId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const paidAt = new Date().toISOString();
  const { error } = await supabase
    .from("jobs")
    .update({ payment_status: "paid", invoice_status: "paid", invoice_paid_at: paidAt })
    .eq("id", jobId);
  if (error) return { error: error.message };
  await supabase.rpc("append_job_event", {
    p_job_id: jobId,
    p_type: "payment_succeeded",
    p_title: "Marked as paid",
    p_occurred_at: paidAt,
  });
  revalidate(jobId);
  return { error: null };
}
