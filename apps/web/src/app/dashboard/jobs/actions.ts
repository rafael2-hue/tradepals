"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { createQuote } from "@/app/dashboard/quotes/actions";
import { createContact } from "@/app/dashboard/customers/actions";
import { sendInvoice } from "@/app/dashboard/invoices/actions";
import type { Quote } from "@/lib/types";

export type SendReferralResult =
  | { ok: true; kind: "assigned"; referee_name: string; referral_id: string }
  | { ok: true; kind: "invited"; email: string; invite_id: string }
  | { ok: false; error: string };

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
  // A name / schedule / assignee edit must show on the calendar + customers list too (WEB-214).
  revalidatePath("/dashboard/schedule");
  revalidatePath("/dashboard/customers");
}

/**
 * Create an empty, editable job and return its id (WEB-218) — the "+ Create A New
 * Job" entry point. Reuses the quote flow's create_guest_job path with no customer
 * and an empty quote; work_status defaults to New. The detail page is fully
 * inline-editable (WEB-212), so the blank job is immediately fillable.
 */
export async function createEmptyJob(): Promise<{ error: string | null; jobId?: string }> {
  // WEB-413 — creating a whole job is owner/admin-only; employees change existing
  // jobs (status/photos/details) but never create them. The Jobs surface is already
  // admin-gated in nav, this is the server-side backstop.
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).isAdmin) return { error: "You don't have permission to create jobs." };
  return createQuote({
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
}

/* ── Proof of work (jobs.proof_of_work jsonb; WEB-216) ─────────────────────────
   before/after photos + a caption per entry. Photos upload client-side to the
   org-scoped `project-media` bucket; we store the paths here and sign them in
   getJob — mirrors the Projects proof-of-work actions. */
type ProofItem = {
  id: string;
  caption: string;
  createdAt: string;
  beforePath?: string | null;
  afterPath?: string | null;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readProof(supabase: any, jobId: string): Promise<ProofItem[]> {
  const { data } = await supabase.from("jobs").select("proof_of_work").eq("id", jobId).maybeSingle();
  return Array.isArray(data?.proof_of_work) ? (data.proof_of_work as ProofItem[]) : [];
}

async function writeProof(jobId: string, items: ProofItem[]): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.from("jobs").update({ proof_of_work: items }).eq("id", jobId);
  if (error) return { error: error.message };
  revalidate(jobId);
  return { error: null };
}

export async function addProofEntry(jobId: string, input?: { caption?: string }): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const items = await readProof(supabase, jobId);
  const entry: ProofItem = {
    id: crypto.randomUUID(),
    caption: input?.caption?.trim() || "",
    createdAt: new Date().toISOString(),
    beforePath: null,
    afterPath: null,
  };
  return writeProof(jobId, [...items, entry]);
}

export async function updateProofEntry(
  jobId: string,
  entryId: string,
  patch: Partial<{ caption: string; beforePath: string | null; afterPath: string | null }>,
): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const items = await readProof(supabase, jobId);
  const next = items.map((e) =>
    e.id === entryId
      ? {
          ...e,
          ...(patch.caption !== undefined ? { caption: patch.caption.trim() } : {}),
          ...(patch.beforePath !== undefined ? { beforePath: patch.beforePath } : {}),
          ...(patch.afterPath !== undefined ? { afterPath: patch.afterPath } : {}),
        }
      : e,
  );
  return writeProof(jobId, next);
}

export async function removeProofEntry(jobId: string, entryId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const items = await readProof(supabase, jobId);
  return writeProof(jobId, items.filter((e) => e.id !== entryId));
}

/* ── Linked certificates (eicr_certificates.job_id; WEB-222) ── */

export async function linkCertToJob(jobId: string, certId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-339: prove the target job resolves to a row the caller may access (RLS
  // scopes jobs to owner OR assignee) before pointing a cert at it — otherwise a
  // caller could attach their cert to another business's job (cross-record IDOR).
  const { data: job } = await supabase.from("jobs").select("id").eq("id", jobId).maybeSingle();
  if (!job) return { error: "Job not found" };
  // Scope the mutated cert to the caller (certs are owner-scoped) and require a
  // row to come back, so an RLS-blocked / foreign cert is denied explicitly.
  const { data: updated, error } = await supabase
    .from("eicr_certificates")
    .update({ job_id: jobId })
    .eq("id", certId)
    .eq("electrician_id", ctx.userId)
    .select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0) return { error: "Certificate not found" };
  revalidate(jobId);
  revalidatePath("/dashboard/certificates");
  revalidatePath("/dashboard/projects"); // WEB-254 — a job's cert links show on its project
  return { error: null };
}

export async function unlinkCertFromJob(jobId: string, certId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // WEB-339: scope the write to a cert the caller owns; deny explicitly if none.
  const { data: updated, error } = await supabase
    .from("eicr_certificates")
    .update({ job_id: null })
    .eq("id", certId)
    .eq("electrician_id", ctx.userId)
    .select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0) return { error: "Certificate not found" };
  revalidate(jobId);
  revalidatePath("/dashboard/certificates");
  revalidatePath("/dashboard/projects"); // WEB-254 — a job's cert links show on its project
  return { error: null };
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
  // Notify the new assignee (WEB-268).
  if (assigneeId) await supabase.rpc("notify_user", { p_recipient: assigneeId, p_type: "job_assigned", p_job_id: jobId, p_body: null });
  revalidate(jobId);
  return { error: null };
}

/**
 * Persist editable Properties (priority / target date / labels) into the job's
 * quote JSONB (WEB-115) — additive keys, no schema migration. Writes to the
 * active quote (official_quote if present, else quote), preserving other keys.
 */
export async function updateJobMeta(
  jobId: string,
  patch: {
    priority?: string | null;
    targetDate?: string | null;
    scheduledAt?: string | null;
    labels?: string[];
    estimatedDuration?: number; // minutes (WEB-203) — a real column, not the quote JSONB
  },
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  // WEB-258 Phase 6 — scheduling + duration are real jobs columns now (relocated out of the
  // quote JSONB in Phase 4a); write them directly, no quote read/merge.
  const payload: Record<string, unknown> = {};
  if (patch.priority !== undefined) payload.priority = patch.priority;
  if (patch.targetDate !== undefined) payload.target_date = patch.targetDate;
  if (patch.scheduledAt !== undefined) payload.scheduled_at = patch.scheduledAt;
  if (patch.labels !== undefined) payload.labels = patch.labels;
  if (patch.estimatedDuration !== undefined) payload.estimated_duration = patch.estimatedDuration;
  if (Object.keys(payload).length === 0) return { error: null };

  const { error } = await supabase.from("jobs").update(payload).eq("id", jobId);
  if (error) return { error: error.message };
  revalidate(jobId);
  return { error: null };
}

/**
 * Inline-edit the free-text job + customer fields (WEB-212). Writes to the active quote
 * JSONB (official_quote if present, else quote) — and the top-level name/phone/email
 * columns where they exist — so resolveCustomer* + jobValue reflect the edit. Empty
 * strings are allowed (clears the field; the UI shows a placeholder).
 */
export async function updateJobFields(
  jobId: string,
  patch: {
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    customerAddress?: string;
    customerLat?: number | null;
    customerLng?: number | null;
    customerAddressVerified?: boolean;
    jobSummary?: string;
    description?: string;
    value?: number;
  },
): Promise<{ error: string | null }> {
  // WEB-276: editing the money value requires view_financials (other fields don't).
  if (patch.value !== undefined) {
    const { ctx } = await getAuthContext();
    if (!ctx) return { error: "Not signed in" };
    if (!deriveAccess(ctx).can("view_financials")) return { error: "You don't have permission to change the job value." };
  }
  const supabase = await createClient();
  const { data, error: readErr } = await supabase.from("jobs").select("official_quote, quote").eq("id", jobId).maybeSingle();
  if (readErr) return { error: readErr.message };

  const which = data?.official_quote ? "official_quote" : "quote";
  const current = (data?.[which] ?? {}) as Record<string, unknown>;
  const next: Record<string, unknown> = { ...current };
  const payload: Record<string, unknown> = {};

  if (patch.customerName !== undefined) {
    next.customer_name = patch.customerName;
    payload.customer_name = patch.customerName;
  }
  if (patch.customerPhone !== undefined) {
    next.customer_phone = patch.customerPhone;
    payload.customer_phone = patch.customerPhone;
  }
  if (patch.customerEmail !== undefined) {
    next.customer_email = patch.customerEmail;
    payload.customer_email = patch.customerEmail;
  }
  if (patch.customerAddress !== undefined) next.customer_address = patch.customerAddress;
  // Coordinates live on dedicated columns (the location map reads job.lat/lng) —
  // captured from the Mapbox address pick or backfilled by geocoding (WEB-215).
  if (patch.customerLat !== undefined) payload.customer_lat = patch.customerLat;
  if (patch.customerLng !== undefined) payload.customer_lng = patch.customerLng;
  if (patch.customerAddressVerified !== undefined) payload.customer_address_verified = patch.customerAddressVerified;
  if (patch.jobSummary !== undefined) next.job_summary = patch.jobSummary;
  if (patch.description !== undefined) next.customer_description = patch.description;
  if (patch.value !== undefined) {
    next.total_estimate_high = patch.value;
    next.total_estimate_low = patch.value;
  }
  // WEB-258 Phase 6 — quote content → the quotes table via the RPC (reverse-sync mirrors it
  // back to jobs.official_quote/quote); the scalar customer/location columns stay on jobs.
  // The RPC raises on bad id / no access (owner/assignee/admin), so it covers the guard the
  // .select("id") check gave for the pure-scalar case too.
  const stage = which === "official_quote" ? "final" : "estimate";
  const { error: rpcErr } = await supabase.rpc("web258_write_quote", { p_job_id: jobId, p_stage: stage, p_content: next });
  if (rpcErr) return { error: rpcErr.message };

  if (Object.keys(payload).length > 0) {
    // .select() surfaces a 0-row write (bad id / no access under account RLS) as an
    // error instead of a silent no-op that reverts in the UI (WEB-308).
    const { data: updated, error } = await supabase.from("jobs").update(payload).eq("id", jobId).select("id");
    if (error) return { error: error.message };
    if (!updated || updated.length === 0)
      return { error: "Couldn't save — this job may have been removed, or you don't have access." };
  }
  revalidate(jobId);
  return { error: null };
}

/** Delete a job (WEB-213). RLS restricts this to the owner. */
export async function deleteJob(jobId: string): Promise<{ error: string | null }> {
  const r = await deleteJobs([jobId]);
  return { error: r.error ?? (r.deleted ? null : "Couldn't delete this job.") };
}

/**
 * Delete several jobs at once (the Jobs list's bulk bar; founder, 14 Oct 2026) — and the
 * one-job delete above. Owner/admin only (WEB-413), and the database lets only the
 * account owner remove a job ("Users can delete own jobs"), so it counts what actually
 * went rather than trusting a silent 0-row delete. Each batch goes in one statement; if
 * the database refuses a batch, its jobs go one by one so the rest still delete.
 */
export async function deleteJobs(
  jobIds: string[],
): Promise<{ deleted: number; failed: number; error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { deleted: 0, failed: jobIds.length, error: "You're not signed in." };
  if (!deriveAccess(ctx).isAdmin) return { deleted: 0, failed: jobIds.length, error: "You don't have permission to delete jobs." };
  const ids = [...new Set(jobIds.filter(Boolean))];
  if (!ids.length) return { deleted: 0, failed: 0, error: null };

  const supabase = await createClient();
  let deleted = 0;
  for (let i = 0; i < ids.length; i += 100) {
    const batch = ids.slice(i, i + 100);
    const all = await supabase.from("jobs").delete().in("id", batch).select("id");
    if (!all.error) {
      deleted += all.data?.length ?? 0;
      continue;
    }
    for (const id of batch) {
      const one = await supabase.from("jobs").delete().eq("id", id).select("id");
      if (!one.error) deleted += one.data?.length ?? 0;
    }
  }
  if (deleted) {
    revalidatePath("/dashboard/jobs");
    revalidatePath("/dashboard");
  }
  const failed = ids.length - deleted;
  if (failed && !deleted && ctx.role !== "owner") {
    return { deleted, failed, error: "Only the account owner can delete jobs." };
  }
  return { deleted, failed, error: null };
}

/** Favourite / archive a job (WEB-251) — row-menu standard actions. */
export async function setJobFavourite(jobId: string, favourite: boolean): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.from("jobs").update({ favourite }).eq("id", jobId);
  if (error) return { error: error.message };
  revalidate(jobId);
  return { error: null };
}

export async function setJobArchived(jobId: string, archived: boolean): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.from("jobs").update({ archived }).eq("id", jobId);
  if (error) return { error: error.message };
  revalidate(jobId);
  return { error: null };
}

/**
 * Duplicate a job (WEB-213) — a fresh manual job copying the source's quote + customer,
 * "(copy)" appended to the title, unscheduled. Returns the new id so the UI can open it.
 */
export async function duplicateJob(jobId: string): Promise<{ jobId: string | null }> {
  // WEB-413 — duplicating creates a whole job → owner/admin-only (see createEmptyJob).
  const { ctx } = await getAuthContext();
  if (!ctx || !deriveAccess(ctx).isAdmin) return { jobId: null };
  const supabase = await createClient();
  const { data } = await supabase
    .from("jobs")
    .select("quote, official_quote, customer_name, customer_phone, customer_email, estimated_duration")
    .eq("id", jobId)
    .maybeSingle();
  if (!data) return { jobId: null };

  const active = (data.official_quote ?? data.quote ?? {}) as Record<string, unknown>;
  const name = (active.customer_name as string) || (data.customer_name as string) || "";
  const title = typeof active.job_summary === "string" && active.job_summary ? `${active.job_summary} (copy)` : "";
  const quote: Quote = {
    customer_name: name,
    customer_address: (active.customer_address as string) || "",
    customer_description: (active.customer_description as string) || "",
    job_summary: title,
    line_items: Array.isArray(active.line_items) ? (active.line_items as Quote["line_items"]) : [],
    total_estimate_low: Number(active.total_estimate_low) || 0,
    total_estimate_high: Number(active.total_estimate_high) || 0,
    notes: "",
    urgency: (active.urgency as Quote["urgency"]) || "routine",
    timestamp: new Date().toISOString(),
  };

  const r = await createQuote({
    name,
    phone: (data.customer_phone as string) || "",
    email: (data.customer_email as string) || "",
    quote,
  });
  if (r.error || !r.jobId) return { jobId: null };

  // Carry over the non-quote meta (priority / target date / labels / duration); leave it unscheduled.
  await updateJobMeta(r.jobId, {
    priority: (active.priority as string) ?? null,
    targetDate: (active.target_date as string) ?? null,
    labels: Array.isArray(active.labels) ? (active.labels as string[]) : [],
    estimatedDuration: typeof data.estimated_duration === "number" ? data.estimated_duration : 60,
  });
  return { jobId: r.jobId };
}

/**
 * Create a customer from the Job's Customer property and link it to this job (WEB-447).
 *
 * The Job-detail redesign (WEB-446) dropped the right rail that held the editable
 * customer block (WEB-210/212), leaving the Customer row a picker of *existing*
 * contacts only — so a fresh account (no contacts) could neither create nor set one.
 * This restores creation without a parallel path: the contact itself is written by the
 * Customers CRM's own `createContact` (same `contacts` row, same validation, same
 * "created" activity event), then linked through the existing `setJobContact` so
 * jobs.contact_id (WEB-50) and the quote's customer_name stay in lockstep with the
 * picker path.
 */
export async function createJobContact(
  jobId: string,
  input: { name: string; phone: string; email: string; address: string },
  // WEB-453 — coords from the Mapbox address pick. Persisted on the JOB
  // (customer_lat/lng), which the location map + "Get directions" already read.
  coords?: { lat: number; lng: number } | null,
): Promise<{ error: string | null; id?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const created = await createContact({ ...input, notes: "" });
  if (created.error || !created.id) return { error: created.error ?? "Couldn't create the customer." };
  const linked = await setJobContact(jobId, created.id, input.name.trim());
  if (linked.error) return { error: linked.error };
  // Mirror the picked address + coords onto the job so its map renders immediately
  // (the contact row stores the address; the job stores the geocoded point).
  if (input.address.trim() || coords) {
    await updateJobFields(jobId, {
      customerAddress: input.address.trim(),
      ...(coords
        ? { customerLat: coords.lat, customerLng: coords.lng, customerAddressVerified: true }
        : {}),
    });
  }
  return { error: null, id: created.id };
}

/**
 * Relink a job to a different customer/contact (WEB-115/127). Sets contact_id and
 * syncs the displayed name (customer_name + the active quote's customer_name, which
 * resolveCustomerName reads first) so the record reflects the new customer.
 */
export async function setJobContact(
  jobId: string,
  contactId: string,
  name: string,
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { data } = await supabase.from("jobs").select("official_quote, quote").eq("id", jobId).maybeSingle();
  const which = data?.official_quote ? "official_quote" : "quote";
  const stage = which === "official_quote" ? "final" : "estimate";
  const current = (data?.[which] ?? {}) as Record<string, unknown>;
  // WEB-258 Phase 6 — customer_name on the quote → quotes table via the RPC (reverse-sync
  // mirrors it to jobs); contact_id + the scalar customer_name column stay on jobs.
  const { error: rpcErr } = await supabase.rpc("web258_write_quote", {
    p_job_id: jobId,
    p_stage: stage,
    p_content: { ...current, customer_name: name },
  });
  if (rpcErr) return { error: rpcErr.message };
  const { error } = await supabase.from("jobs").update({ contact_id: contactId, customer_name: name }).eq("id", jobId);
  if (error) return { error: error.message };
  revalidate(jobId);
  return { error: null };
}

export async function markComplete(jobId: string): Promise<{ error: string | null; invoiceSent?: boolean; note?: string }> {
  const supabase = await createClient();
  // WEB-264: don't set the dead `payment_status:'released'` (never read; and if the
  // auto-send below failed it stranded the job there). Completion is a work-stage
  // change only — sendInvoice sets payment_status to 'invoiced'/'paid' when it runs.
  const { error } = await supabase
    .from("jobs")
    .update({ completed_at: new Date().toISOString(), work_status: "completed" })
    .eq("id", jobId);
  if (error) return { error: error.message };
  await supabase.rpc("append_job_event", {
    p_job_id: jobId,
    p_type: "job_completed",
    p_title: "Job completed",
  });

  // Auto-send the customer's invoice on completion (WEB-195) — best-effort: never fails the
  // completion, and keeps the displayed stage on "Completed" (keepWorkStatus). Skips cleanly
  // when there's no amount / no email / already sent (sendInvoice returns the reason).
  let invoiceSent = false;
  let note: string | undefined;
  const sent = await sendInvoice(jobId, { keepWorkStatus: true });
  if (sent.error) note = sent.error;
  else invoiceSent = true;

  revalidate(jobId);
  return { error: null, invoiceSent, note };
}

/** Lock the invoice amount from the job at invoice/paid time (WEB-264) — mirrors sendInvoice. */
type LockAmtRow = {
  quote: { total_estimate_high?: number | null; total_estimate_low?: number | null } | null;
  official_quote: { total_estimate_high?: number | null; total_estimate_low?: number | null } | null;
  invoice_amount: number | null;
};
async function lockedInvoiceAmount(
  supabase: Awaited<ReturnType<typeof createClient>>,
  jobId: string,
): Promise<number | null> {
  const { data } = await supabase.from("jobs").select("quote, official_quote, invoice_amount").eq("id", jobId).maybeSingle();
  const r = (data ?? {}) as LockAmtRow;
  const q = r.official_quote ?? r.quote;
  return r.invoice_amount ?? q?.total_estimate_high ?? q?.total_estimate_low ?? null;
}

export async function markInvoiced(jobId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("view_financials")) return { error: "You don't have permission to manage invoices." }; // WEB-276
  const supabase = await createClient();
  const sentAt = new Date().toISOString();
  // WEB-264: lock the amount so it can't float if the job value is edited afterwards.
  const amount = await lockedInvoiceAmount(supabase, jobId);
  const { error } = await supabase
    .from("jobs")
    .update({ invoice_amount: amount, invoice_status: "sent", invoice_sent_at: sentAt, work_status: "invoiced" })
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
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("view_financials")) return { error: "You don't have permission to mark jobs paid." }; // WEB-276
  const supabase = await createClient();
  const paidAt = new Date().toISOString();
  // WEB-264: lock the amount (keeps an already-set invoice_amount; else derives from the quote).
  const amount = await lockedInvoiceAmount(supabase, jobId);
  const { error } = await supabase
    .from("jobs")
    .update({ invoice_amount: amount, payment_status: "paid", invoice_status: "paid", invoice_paid_at: paidAt, work_status: "paid" })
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

/**
 * Set a job's work stage (WEB-188). Money stages route through the money actions so
 * payment/invoice state stays correct; pure work stages go through the set_work_status
 * RPC (owner / assignee / account-admin) — both end up reflected in work_status.
 */
export async function setJobStatus(jobId: string, status: string): Promise<{ error: string | null }> {
  if (status === "invoiced") return markInvoiced(jobId);
  if (status === "paid") return markPaid(jobId);
  if (status === "completed") return markComplete(jobId);
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_work_status", { p_job_id: jobId, p_status: status });
  if (error) return { error: error.message };
  await supabase.rpc("append_job_event", {
    p_job_id: jobId,
    p_type: "status_changed",
    p_title: `Status: ${status.replace(/_/g, " ")}`,
  });
  revalidate(jobId);
  return { error: null };
}

/**
 * Pass a lead to another electrician (WEB-49). Reuses the app's `send-referral`
 * edge fn (match → reassign + referrals row, or invite → pending_invites + email)
 * via the user's session so the referrer is the signed-in electrician. The sender
 * picks the commission rate (server clamps to [0.01, 0.30]). Gated by pass_leads.
 */
export async function passLead(
  jobId: string,
  refereeEmail: string,
  note: string,
  commissionRate: number,
): Promise<SendReferralResult> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "You're not signed in." };
  if (!deriveAccess(ctx).can("pass_leads"))
    return { ok: false, error: "You don't have permission to pass leads." };

  const email = refereeEmail.trim().toLowerCase();
  if (!email) return { ok: false, error: "Enter the electrician's email." };

  const supabase = await createClient();
  const { data, error } = await supabase.functions.invoke("send-referral", {
    body: {
      job_id: jobId,
      referee_email: email,
      note: note.trim() || null,
      commission_rate: commissionRate,
    },
  });
  if (error) return { ok: false, error: error.message || "Couldn't send the lead." };
  revalidate(jobId);
  return data as SendReferralResult;
}
