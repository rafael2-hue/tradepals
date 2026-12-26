"use server";

import { commissionOf } from "@/lib/fees";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { resolveCustomerName, resolveCustomerEmail, resolveCustomerPhone } from "@/lib/job-customer";
import { callGeminiJSON } from "@/lib/gemini";
import { renderInvoicePdf, type InvoicePdfData } from "@/lib/invoice-pdf";
import { getInvoicePdfDataForJob } from "@/lib/invoice-pdf-server";
import { trackServer } from "@/lib/analytics/server";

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
 * payment link + webhook + card fee as the app. The amount is derived
 * SERVER-SIDE from the job's quote (WEB-15 — never trust a client amount) and
 * the electrician is the signed-in user. After the link is minted we mirror the
 * app's post-send write (invoice_amount/sent/status) with the already-paid guard.
 */
export async function sendInvoice(
  jobId: string,
  opts?: { keepWorkStatus?: boolean; message?: string },
): Promise<{ error: string | null; code?: string; emailSent?: boolean; customerEmail?: string | null }> {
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

  // WEB-290 — generate the branded invoice PDF and attach it to the email. Non-fatal:
  // if generation fails, the email still sends (just without the attachment).
  let pdfBase64: string | null = null;
  let pdfFilename: string | null = null;
  // WEB-389 — the structured lines drive the itemised breakdown rendered inline in the
  // email body (so it reads even without opening the PDF attachment).
  let emailLineItems: { description: string; quantity: number; unitPrice: number }[] = [];
  let emailTaxRate = 0;
  try {
    const pdfData = await getInvoicePdfDataForJob(jobId);
    if (pdfData) {
      emailLineItems = pdfData.lineItems.filter((l) => l.description.trim());
      emailTaxRate = Number(pdfData.taxRate) || 0;
      const buf = await renderInvoicePdf(pdfData);
      pdfBase64 = buf.toString("base64");
      pdfFilename = `${pdfData.invoiceNumber || `Invoice-${jobId.slice(0, 8)}`}.pdf`;
      // WEB-286 — also store the PDF so the payment-receipt webhook (which has no web
      // context to regenerate it) can attach the same PDF. Non-fatal.
      const pdfPath = `${ctx.userId}/invoices/${jobId}.pdf`;
      const { error: upErr } = await supabase.storage
        .from("documents")
        .upload(pdfPath, new Uint8Array(buf), { contentType: "application/pdf", upsert: true });
      if (upErr) {
        console.warn("[sendInvoice] PDF storage upload failed:", upErr.message);
      } else {
        await supabase.from("jobs").update({ invoice_pdf_path: pdfPath }).eq("id", jobId);
      }
    }
  } catch (e) {
    console.error("[sendInvoice] PDF generation failed:", e instanceof Error ? e.message : e);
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
      // WEB-281 — the web has no other dispatch channel, so the edge fn sends the
      // branded payment email. (Mobile omits this + sends via its own SMS/email flow.)
      send_email: true,
      // WEB-281 — optional personal note from the editor, rendered in the email.
      custom_message: opts?.message ?? null,
      // WEB-290 — the branded invoice PDF, attached to the email.
      pdf_base64: pdfBase64,
      pdf_filename: pdfFilename,
      // WEB-389 — the itemised breakdown, rendered inline in the email body.
      line_items: emailLineItems,
      tax_rate: emailTaxRate,
    },
  });
  if (error) {
    // WEB-324 — the not-ready path (no connected bank) comes back HTTP 400
    // { error, code: 'payouts_not_ready' }. functions.invoke wraps any non-2xx as a
    // FunctionsHttpError whose `.context` is the raw Response, so read the structured
    // body and surface its { error, code } to the UI rather than swallowing it into a
    // generic "couldn't send" (the UI links to Settings → Payments on payouts_not_ready).
    let body: { error?: string; code?: string } | null = null;
    const ctxResp = (error as { context?: unknown }).context;
    if (ctxResp instanceof Response) {
      try {
        body = (await ctxResp.clone().json()) as { error?: string; code?: string };
      } catch {
        body = null;
      }
    }
    if (body?.error || body?.code) {
      return { error: body.error || "Couldn't send the invoice.", code: body.code };
    }
    return { error: error.message || "Couldn't send the invoice." };
  }
  if (!data?.success) return { error: data?.error || "Invoice creation failed.", code: data?.code };

  // Post-send write (mirror app storage.markInvoiceSent): don't downgrade a
  // payment that already landed via the Stripe link before this call.
  const alreadyPaid = row.payment_status === "paid";
  const updates: Record<string, unknown> = {
    invoice_amount: amount,
    invoice_sent_at: new Date().toISOString(),
    invoice_status: alreadyPaid ? "paid" : "sent",
  };
  // Auto-advance the work stage (WEB-188) — unless the caller keeps it as-is (the auto-send
  // on Complete leaves the job on "Completed", WEB-195).
  if (!opts?.keepWorkStatus) updates.work_status = alreadyPaid ? "paid" : "invoiced";
  if (!alreadyPaid) updates.payment_status = "invoiced";
  await supabase.from("jobs").update(updates).eq("id", jobId);
  await supabase.rpc("append_job_event", {
    p_job_id: jobId,
    p_type: "invoice_sent",
    p_title: "Invoice sent",
  });

  // WEB-407 — analytics: invoice sent to the customer (amount is server-derived above).
  await trackServer(ctx.userId, "invoice_sent", { invoice_id: jobId, amount });

  revalidatePath(`/dashboard/invoices/${jobId}`);
  revalidatePath(`/dashboard/jobs/${jobId}`);
  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard/quotes"); // WEB-254 — invoicing changes the quote's + customer's views
  revalidatePath("/dashboard/customers");
  revalidatePath("/dashboard");
  return { error: null, emailSent: !!data?.emailSent, customerEmail: data?.customerEmail ?? null };
}

/** Mark an invoice paid (WEB-40). Mirrors the app's markInvoicePaid + writes the
 * timeline event; the Stripe webhook does this automatically for real payments,
 * this is the manual "I was paid out-of-band" path. */
export async function markInvoicePaid(jobId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("view_financials")) return { error: "You don't have permission to mark invoices paid." }; // WEB-276
  const supabase = await createClient();
  const paidAt = new Date().toISOString();
  const { error } = await supabase
    .from("jobs")
    .update({ payment_status: "paid", invoice_status: "paid", invoice_paid_at: paidAt, work_status: "paid" })
    .eq("id", jobId);
  if (error) return { error: error.message };
  await supabase.rpc("append_job_event", {
    p_job_id: jobId,
    p_type: "payment_succeeded",
    p_title: "Marked as paid",
    p_occurred_at: paidAt,
  });

  // WEB-407 — analytics: invoice paid (manual/out-of-band path). Card payments fire the
  // authoritative invoice_paid from the Stripe webhook (mobile repo — follow-up). Include the
  // card fee as the revenue signal (gap #5).
  const { data: paidJob } = await supabase.from("jobs").select("invoice_amount").eq("id", jobId).maybeSingle();
  const paidAmount = (paidJob as { invoice_amount: number | null } | null)?.invoice_amount ?? undefined;
  await trackServer(ctx.userId, "invoice_paid", {
    invoice_id: jobId,
    amount: paidAmount,
    fee: paidAmount != null ? commissionOf(paidAmount) : undefined,
  });

  revalidatePath(`/dashboard/invoices/${jobId}`);
  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard");
  return { error: null };
}

/** An invoice line drafted by the AI — matches the builder's `Line` shape. */
export type InvoiceDraftLine = { description: string; quantity: number; unitPrice: number };
export type InvoiceDraftBillTo = { name?: string; email?: string; phone?: string; address?: string };

/**
 * WEB-376 — draft a WHOLE invoice from a spoken/typed description (mirrors
 * `generateQuoteDraft`). Returns priced line items (labour AND materials, each a
 * separate line) plus any bill-to details the electrician mentioned, to prefill the
 * builder. Voice/typed only — no image path (an invoice has no artifact to photograph
 * per WEB-375). Reuses the shared Gemini proxy.
 */
export async function generateInvoiceDraft(input: {
  description?: string;
  audioBase64?: string;
  audioMime?: string;
}): Promise<{ ok: true; lines: InvoiceDraftLine[]; billTo: InvoiceDraftBillTo } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!input.description?.trim() && !input.audioBase64) {
    return { ok: false, error: "Describe the work and parts, or record a voice note first." };
  }

  const prompt = [
    "You are helping a UK electrician draft an invoice from their notes.",
    input.description?.trim() ? `The job: ${input.description.trim()}` : null,
    input.audioBase64 ? "The job is described in the attached audio — transcribe it and base the invoice on it." : null,
    "Return ONLY a JSON object (no markdown) with exactly these keys:",
    '{"billTo": {"name": string, "email": string, "phone": string, "address": string}, "lineItems": [{"description": string, "quantity": number, "unitPrice": number}]}',
    "lineItems = every billable line, LABOUR and MATERIALS both, each as its own line with a quantity and a unit price in GBP (typical UK trade prices the electrician can adjust). Keep descriptions short and trade-standard.",
    "billTo = only the customer details actually mentioned; use \"\" for anything not stated. Do not invent a customer.",
  ]
    .filter(Boolean)
    .join("\n");

  let parsed: Record<string, unknown>;
  try {
    parsed = await callGeminiJSON({ prompt, audioBase64: input.audioBase64, audioMime: input.audioMime });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "AI generation failed." };
  }

  const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
  const lines: InvoiceDraftLine[] = Array.isArray(parsed.lineItems)
    ? (parsed.lineItems as Record<string, unknown>[])
        .map((l) => ({ description: String(l.description ?? "").trim(), quantity: num(l.quantity) || 1, unitPrice: num(l.unitPrice) }))
        .filter((l) => l.description)
    : [];

  const billTo: InvoiceDraftBillTo = {};
  const b = (parsed.billTo && typeof parsed.billTo === "object" ? parsed.billTo : {}) as Record<string, unknown>;
  for (const k of ["name", "email", "phone", "address"] as const) {
    const v = typeof b[k] === "string" ? (b[k] as string).trim() : "";
    if (v) billTo[k] = v;
  }

  if (lines.length === 0 && Object.keys(billTo).length === 0) {
    return { ok: false, error: "Couldn't draft an invoice from that — try adding more detail." };
  }
  return { ok: true, lines, billTo };
}

export type InvoiceLine = { description: string; quantity: number; unitPrice: number };

/**
 * Live PDF preview for the invoice builder (WEB-329). Renders the current (unsaved)
 * builder state through the SAME generator that produces the emailed/downloaded
 * invoice (`renderInvoicePdf`), so the preview IS the real artifact rather than a
 * separate HTML mock. Returns the PDF as base64 for the client to show in an iframe.
 * Nothing is persisted; the pay link (minted at send time) isn't part of a draft
 * preview, so `paymentUrl` is null here. Gated by view_financials.
 */
export async function previewInvoicePdf(input: {
  business: { name: string; logo: string | null; address: string; email: string; phone: string; brandColor: string };
  name: string;
  address?: string;
  lineItems: InvoiceLine[];
  taxRate?: number;
  invoiceNumber?: string;
  issuedDate?: string;
  dueDate?: string;
  sectionHeading?: string;
  footerNote?: string;
}): Promise<{ pdf?: string; error?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("view_financials")) return { error: "You don't have permission to preview invoices." };

  try {
    // WEB-411 — enrich with the captured company number server-side so the draft
    // preview matches the sent PDF (getInvoicePdfDataForJob adds the same).
    const supabase = await createClient();
    const { data: biz } = await supabase
      .from("electricians")
      .select("company_number")
      .eq("id", ctx.userId)
      .maybeSingle();
    const data: InvoicePdfData = {
      business: {
        name: input.business.name || "",
        logoUrl: input.business.logo || null,
        address: input.business.address || "",
        email: input.business.email || "",
        phone: input.business.phone || "",
        brandColor: input.business.brandColor || undefined,
        companyNumber: (biz?.company_number as string) || undefined,
      },
      recipient: { name: input.name?.trim() || "Customer", address: input.address?.trim() || "" },
      invoiceNumber: input.invoiceNumber?.trim() || "",
      issuedDate: input.issuedDate || undefined,
      dueDate: input.dueDate || undefined,
      lineItems: input.lineItems.map((l) => ({
        description: l.description,
        quantity: Number(l.quantity) || 0,
        unitPrice: Number(l.unitPrice) || 0,
      })),
      taxRate: Number(input.taxRate) || 0,
      sectionHeading: input.sectionHeading?.trim() || undefined,
      footerNote: input.footerNote?.trim() || undefined,
      paymentUrl: null,
    };
    const buf = await renderInvoicePdf(data);
    return { pdf: buf.toString("base64") };
  } catch (e) {
    console.error("[previewInvoicePdf] render failed:", e instanceof Error ? e.message : e);
    return { error: "Couldn't build the preview." };
  }
}

/**
 * Create a full invoice on the web (WEB-72 / WEB-136) — create the job via the
 * same create_guest_job RPC as the app, storing all invoice fields (number,
 * dates, tax, per-line qty/unit-price, footer note) additively in the quote
 * JSONB so the app + send-invoice pipeline still read the core fields. Totals are
 * derived SERVER-SIDE (never trust a client amount, WEB-15). Gated by
 * view_financials. Returns the new job id (the invoice).
 */
export async function createInvoice(input: {
  name: string;
  phone: string;
  email: string;
  address?: string;
  lineItems: InvoiceLine[];
  taxRate?: number;
  invoiceNumber?: string;
  issuedDate?: string;
  dueDate?: string;
  footerNote?: string;
  sectionHeading?: string;
  /** The job's title — only where the person typed one (a custom payment's "what for"). */
  jobTitle?: string;
}): Promise<{ error: string | null; jobId?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("view_financials"))
    return { error: "You don't have permission to create invoices." };

  const items = input.lineItems.filter((l) => l.description.trim());
  if (items.length === 0) return { error: "Add at least one line item." };

  const round = (n: number) => Math.round(n * 100) / 100;
  const lineTotal = (l: InvoiceLine) => round((Number(l.quantity) || 0) * (Number(l.unitPrice) || 0));
  const subtotal = round(items.reduce((s, l) => s + lineTotal(l), 0));
  const taxRate = Number(input.taxRate) || 0;
  const taxAmount = round((subtotal * taxRate) / 100);
  const total = round(subtotal + taxAmount);
  if (total <= 0) return { error: "Enter line item amounts." };

  const supabase = await createClient();
  const jobId = crypto.randomUUID();
  const section = input.sectionHeading?.trim() || "For services rendered";
  // WEB-385 — the invoice builder must NOT set the job's title. Only the explicit job-title
  // input sets job_summary; a line item, the section heading, and the "For services rendered"
  // default are all WRONG sources for the job's name (they were the "Labour" / "For services
  // rendered" job names in the bug report). Leave it empty → the job reads as "Untitled job"
  // until titled. The invoice's own heading lives on `section_heading` below; notes stay empty.
  const quote = {
    customer_name: input.name.trim() || "Customer",
    customer_address: input.address?.trim() || "",
    job_summary: input.jobTitle?.trim() || "",
    line_items: items.map((l) => ({
      description: l.description.trim(),
      estimated_hours: Number(l.quantity) || 0,
      estimated_cost: lineTotal(l), // app/PDF reads this as the line total
      quantity: Number(l.quantity) || 0,
      unit_price: Number(l.unitPrice) || 0,
    })),
    subtotal,
    tax_rate: taxRate,
    tax_amount: taxAmount,
    total_estimate_low: total,
    total_estimate_high: total,
    invoice_number: input.invoiceNumber?.trim() || "",
    issued_date: input.issuedDate || "",
    due_date: input.dueDate || "",
    section_heading: section,
    footer_note: input.footerNote?.trim() || "",
    notes: "",
    urgency: "routine",
    timestamp: new Date().toISOString(),
    customer_description: "",
  };
  const { error: createErr } = await supabase.rpc("create_guest_job", {
    p_id: jobId,
    p_electrician_id: ctx.userId,
    p_customer_name: input.name.trim() || null,
    p_customer_phone: input.phone.trim() || null,
    p_customer_email: input.email.trim() || null,
    // jobs_source_check allows only 'live' | 'manual' — an electrician/assistant
    // -created invoice is a manual job (WEB-157). 'web' violates the constraint.
    p_source: "manual",
    p_quote: quote,
    p_equipment: [],
    p_conversation: [],
    p_payment_status: "requested",
    p_amount_held: null,
    p_urgency: null,
    p_created_at: new Date().toISOString(),
    p_completed_at: null,
  });
  if (createErr) {
    // Never surface raw Postgres/constraint text to the user (WEB-157) — log it
    // server-side, return friendly copy that the tab UI + assistant can show.
    console.error("[createInvoice] create_guest_job failed:", createErr.message);
    return { error: "Couldn't save the invoice just now — please try again." };
  }

  const { error: updErr } = await supabase
    .from("jobs")
    .update({ invoice_amount: total })
    .eq("id", jobId)
    .eq("electrician_id", ctx.userId);
  if (updErr) {
    console.error("[createInvoice] invoice_amount update failed:", updErr.message);
    return { error: "Couldn't save the invoice just now — please try again." };
  }

  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard/jobs");
  revalidatePath("/dashboard");
  return { error: null, jobId };
}

/** Stripe's most for a single card payment in pounds. */
const MAX_CARD_PAYMENT = 999_999.99;

/**
 * Take a payment now, for any amount (founder, 10 Oct 2026: the sidebar's "Take
 * payment" used to only start an invoice). It's a one-line invoice on a new job, and
 * the same Stripe payment page an invoice email links to (send-invoice, with no email),
 * so the Stripe webhook marks it paid, the card fee applies and it's paid out like any
 * invoice. Card payments must be set up first (Settings → Payments); that's checked
 * before anything is created, and a payment page that can't be made leaves nothing
 * behind. Returns the Stripe page to open.
 */
export async function startCustomPayment(input: {
  amount: number;
  description: string;
  customerName?: string;
}): Promise<{ ok: true; url: string; jobId: string } | { ok: false; error: string; code?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "You're not signed in." };
  if (!deriveAccess(ctx).can("view_financials")) return { ok: false, error: "You don't have permission to take payments." };

  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount < 0.5) return { ok: false, error: "Enter an amount of at least £0.50." };
  if (amount > MAX_CARD_PAYMENT) return { ok: false, error: "That's more than one card payment can take." };
  const what = (input.description ?? "").replace(/\s+/g, " ").trim().slice(0, 120) || "Payment";
  const customer = (input.customerName ?? "").trim().slice(0, 120);

  const supabase = await createClient();
  const { data: me } = await supabase
    .from("electricians")
    .select("stripe_charges_enabled, stripe_payouts_enabled")
    .eq("id", ctx.userId)
    .maybeSingle();
  const ready = me as { stripe_charges_enabled?: boolean | null; stripe_payouts_enabled?: boolean | null } | null;
  if (!ready?.stripe_charges_enabled || !ready?.stripe_payouts_enabled) {
    return { ok: false, code: "payouts_not_ready", error: "Card payments aren't set up yet." };
  }

  const created = await createInvoice({
    name: customer,
    phone: "",
    email: "",
    lineItems: [{ description: what, quantity: 1, unitPrice: amount }],
    sectionHeading: "Payment",
    jobTitle: what,
  });
  if (created.error || !created.jobId) return { ok: false, error: created.error || "Couldn't start the payment." };
  const jobId = created.jobId;

  const { data, error } = await supabase.functions.invoke("send-invoice", {
    body: {
      job_id: jobId,
      electrician_id: ctx.userId,
      amount,
      customer_name: customer || null,
      customer_email: null,
      customer_phone: null,
      job_summary: what,
      // Taken in person: the page opens here, so no email goes out.
      send_email: false,
    },
  });
  const url = typeof data?.paymentUrl === "string" && /^https:\/\//.test(data.paymentUrl) ? (data.paymentUrl as string) : null;
  if (error || !data?.success || !url) {
    // Nothing half-made is left behind: the job only existed for this payment.
    await supabase.from("jobs").delete().eq("id", jobId).eq("electrician_id", ctx.userId);
    let body: { error?: string; code?: string } | null = null;
    const ctxResp = (error as { context?: unknown } | null)?.context;
    if (ctxResp instanceof Response) {
      try {
        body = (await ctxResp.clone().json()) as { error?: string; code?: string };
      } catch {
        body = null;
      }
    }
    const code = body?.code ?? (data?.code as string | undefined);
    if (code === "payouts_not_ready") return { ok: false, code, error: "Card payments aren't set up yet." };
    console.error("[startCustomPayment] send-invoice failed:", body?.error ?? error?.message ?? data?.error);
    return { ok: false, error: "Couldn't open a payment page just now. Try again." };
  }

  // As after sending an invoice: it's out, waiting to be paid.
  await supabase
    .from("jobs")
    .update({
      invoice_amount: amount,
      invoice_sent_at: new Date().toISOString(),
      invoice_status: "sent",
      payment_status: "invoiced",
      work_status: "invoiced",
    })
    .eq("id", jobId)
    .neq("payment_status", "paid");
  await supabase.rpc("append_job_event", {
    p_job_id: jobId,
    p_type: "invoice_sent",
    p_title: "Payment page opened",
  });
  await trackServer(ctx.userId, "invoice_sent", { invoice_id: jobId, amount });

  revalidatePath("/dashboard/jobs");
  revalidatePath("/dashboard");
  return { ok: true, url, jobId };
}

/**
 * Update an EXISTING job's invoice draft (WEB-281) — the edit-before-send flow reuses the
 * invoice builder on an existing job. Saves the edited line items / recipient / dates back
 * to the job's official_quote and locks the new invoice_amount, so the subsequent send uses
 * the edited content. Totals derived server-side (WEB-15). Gated by view_financials.
 */
export async function updateInvoiceDraft(
  jobId: string,
  input: {
    name: string;
    phone: string;
    email: string;
    address?: string;
    lineItems: InvoiceLine[];
    taxRate?: number;
    invoiceNumber?: string;
    issuedDate?: string;
    dueDate?: string;
    footerNote?: string;
    sectionHeading?: string;
  },
): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("view_financials"))
    return { error: "You don't have permission to edit invoices." };

  const items = input.lineItems.filter((l) => l.description.trim());
  if (items.length === 0) return { error: "Add at least one line item." };

  const round = (n: number) => Math.round(n * 100) / 100;
  const lineTotal = (l: InvoiceLine) => round((Number(l.quantity) || 0) * (Number(l.unitPrice) || 0));
  const subtotal = round(items.reduce((s, l) => s + lineTotal(l), 0));
  const taxRate = Number(input.taxRate) || 0;
  const taxAmount = round((subtotal * taxRate) / 100);
  const total = round(subtotal + taxAmount);
  if (total <= 0) return { error: "Enter line item amounts." };

  const supabase = await createClient();
  const section = input.sectionHeading?.trim() || "For services rendered";

  // Preserve fields the builder doesn't own by merging onto the current active quote.
  const { data: job } = await supabase
    .from("jobs")
    .select("quote, official_quote")
    .eq("id", jobId)
    .maybeSingle();
  if (!job) return { error: "Job not found." };
  const base = ((job.official_quote ?? job.quote) ?? {}) as Record<string, unknown>;

  const quote = {
    ...base,
    customer_name: input.name.trim() || "Customer",
    customer_address: input.address?.trim() || "",
    // WEB-328 — preserve the job's own job_summary (kept via ...base). The invoice must
    // not rename the job; section_heading below drives the invoice PDF heading instead.
    line_items: items.map((l) => ({
      description: l.description.trim(),
      estimated_hours: Number(l.quantity) || 0,
      estimated_cost: lineTotal(l),
      quantity: Number(l.quantity) || 0,
      unit_price: Number(l.unitPrice) || 0,
    })),
    subtotal,
    tax_rate: taxRate,
    tax_amount: taxAmount,
    total_estimate_low: total,
    total_estimate_high: total,
    invoice_number: input.invoiceNumber?.trim() || (base.invoice_number as string) || "",
    issued_date: input.issuedDate || "",
    due_date: input.dueDate || "",
    section_heading: section,
    footer_note: input.footerNote?.trim() || "",
    // WEB-327 — don't overwrite the job's notes with the invoice footer (…base keeps them).
  };

  const { error } = await supabase
    .from("jobs")
    .update({
      official_quote: quote,
      invoice_amount: total,
      customer_name: input.name.trim() || null,
      customer_phone: input.phone.trim() || null,
      customer_email: input.email.trim() || null,
    })
    .eq("id", jobId);
  if (error) {
    console.error("[updateInvoiceDraft] update failed:", error.message);
    return { error: "Couldn't save the invoice changes — please try again." };
  }

  revalidatePath(`/dashboard/invoices/${jobId}`);
  revalidatePath(`/dashboard/jobs/${jobId}`);
  revalidatePath("/dashboard");
  return { error: null };
}
