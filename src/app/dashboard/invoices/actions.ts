"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Mark an invoice paid (WEB-40). Mirrors the app's markInvoicePaid + writes the
 * timeline event; the Stripe webhook does this automatically for real payments,
 * this is the manual "I was paid out-of-band" path. */
export async function markInvoicePaid(jobId: string): Promise<{ error: string | null }> {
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
  revalidatePath(`/dashboard/invoices/${jobId}`);
  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard");
  return { error: null };
}
