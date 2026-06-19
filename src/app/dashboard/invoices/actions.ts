"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { resolveCustomerName, resolveCustomerEmail, resolveCustomerPhone } from "@/lib/job-customer";

type QuoteAmt = {
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  total_estimate_low?: number;
  total_estimate_high?: number;
  job_summary?: string | null;
} | null;

/**
 * Create & send an invoice via Stripe (WEB-51, live money). Reuses the app's
 * `send-invoice` edge fn through the user's session, so it's the same Stripe
 * payment link + webhook + 2.9% commission as the app. The amount is derived
 * SERVER-SIDE from the job's quote (WEB-15 — never trust a client amount) and
 * the electrician is the signed-in user. After the link is minted we mirror the
 * app's post-send write (invoice_amount/sent/status) with the already-paid guard.
 */
export async function sendInvoice(jobId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "You're not signed in." };
  if (!deriveAccess(ctx).can("view_financials"))
    return { error: "You don't have permission to send invoices." };

  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select(
      "id, customer_name, customer_phone, customer_email, quote, official_quote, invoice_amount, invoice_status, invoice_sent_at, payment_status",
    )
    .eq("id", jobId)
    .maybeSingle();
  if (!job) return { error: "Job not found." };

  const row = job as {
    customer_name: string | null;
    customer_phone: string | null;
    customer_email: string | null;
    quote: QuoteAmt;
    official_quote: QuoteAmt;
    invoice_amount: number | null;
    invoice_status: string | null;
    invoice_sent_at: string | null;
    payment_status: string | null;
  };

  // WEB-15 — derive the charge server-side from the job, never from the client.
  const q = row.official_quote ?? row.quote;
  const amount = row.invoice_amount ?? q?.total_estimate_high ?? q?.total_estimate_low ?? 0;
  if (!amount || amount <= 0) return { error: "This job has no amount to invoice yet." };

  // Dedup: already sent in the last 5 minutes → no-op (mirror the app).
  if (
    row.invoice_status === "sent" &&
    row.invoice_sent_at &&
    Date.now() - new Date(row.invoice_sent_at).getTime() < 5 * 60 * 1000
  ) {
    return { error: null };
  }

  const { data, error } = await supabase.functions.invoke("send-invoice", {
    body: {
      job_id: jobId,
      electrician_id: ctx.userId,
      amount,
      customer_name: resolveCustomerName(row, "") || null,
      customer_email: resolveCustomerEmail(row),
      customer_phone: resolveCustomerPhone(row),
      job_summary: q?.job_summary ?? null,
    },
  });
  if (error) return { error: error.message || "Couldn't send the invoice." };
  if (!data?.success) return { error: data?.error || "Invoice creation failed." };

  // Post-send write (mirror app storage.markInvoiceSent): don't downgrade a
  // payment that already landed via the Stripe link before this call.
  const alreadyPaid = row.payment_status === "paid";
  const updates: Record<string, unknown> = {
    invoice_amount: amount,
    invoice_sent_at: new Date().toISOString(),
    invoice_status: alreadyPaid ? "paid" : "sent",
  };
  if (!alreadyPaid) updates.payment_status = "invoiced";
  await supabase.from("jobs").update(updates).eq("id", jobId);
  await supabase.rpc("append_job_event", {
    p_job_id: jobId,
    p_type: "invoice_sent",
    p_title: "Invoice sent",
  });

  revalidatePath(`/dashboard/invoices/${jobId}`);
  revalidatePath(`/dashboard/jobs/${jobId}`);
  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard");
  return { error: null };
}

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
