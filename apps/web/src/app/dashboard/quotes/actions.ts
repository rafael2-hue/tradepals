"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { deepMerge } from "@/lib/deep-merge";
import { callGeminiJSON } from "@/lib/gemini";
import { trackServer } from "@/lib/analytics/server";
import type { Quote, LineItem, Material } from "@/lib/types";

/**
 * WEB-293 — partial-update an official quote. Reads the stored quote, deep-merges the
 * patch onto it, writes it back — so a caller can change one field/line without resending
 * the whole object. view_financials-gated; RLS scopes the write.
 */
export async function patchOfficialQuote(
  jobId: string,
  patch: Record<string, unknown>,
): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("create_quotes")) return { error: "You don't have permission to edit quotes." }; // WEB-413
  if (!patch || typeof patch !== "object" || Object.keys(patch).length === 0) return { error: "Nothing to change." };

  const supabase = await createClient();
  const { data: job } = await supabase.from("jobs").select("official_quote, quote").eq("id", jobId).maybeSingle();
  if (!job) return { error: "Job not found." };
  const base = ((job.official_quote ?? job.quote) ?? {}) as Record<string, unknown>;
  const merged = deepMerge(base, patch);

  // WEB-258 Phase 6 — write the merged quote to the quotes table (reverse-sync mirrors it
  // to jobs.official_quote). Invoice-only keys aren't quote columns — patch those via the
  // invoice actions, not here.
  const { error } = await supabase.rpc("web258_write_quote", { p_job_id: jobId, p_stage: "final", p_content: merged });
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/quotes/${jobId}`);
  revalidatePath(`/dashboard/jobs/${jobId}`);
  return { error: null };
}

/**
 * Save the electrician's official quote (WEB-58) — mirrors the app's
 * `saveOfficialQuote`: writes the `official_quote` JSONB + flips
 * `quote_stage` to 'final', so the web-built quote is identical to the app's
 * and feeds the invoice amount the same way. RLS scopes the write to the job's
 * owner/assignee. (PDF preview + email/SMS send are deferred — the app generates
 * those client-side with no shared edge fn to reuse yet.)
 */
export async function saveOfficialQuote(jobId: string, quote: Quote): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("create_quotes")) return { error: "You don't have permission to edit quotes." }; // WEB-413
  const supabase = await createClient();
  if (!quote.line_items?.length && !quote.total_estimate_high) {
    return { error: "Add at least a total or a line item." };
  }

  // WEB-258 Phase 6 — write the quote CONTENT to the quotes table (RPC preserves the
  // owner/assignee/admin permission of the legacy jobs write); the reverse-sync mirrors it
  // back to jobs.official_quote. quote_stage/work_status stay real jobs columns.
  const { error } = await supabase.rpc("web258_write_quote", {
    p_job_id: jobId,
    p_stage: "final",
    p_content: quote,
  });
  if (error) return { error: error.message };
  await supabase.from("jobs").update({ quote_stage: "final", work_status: "quoted" }).eq("id", jobId);

  await supabase.rpc("append_job_event", {
    p_job_id: jobId,
    p_type: "quote_updated",
    p_title: "Official quote saved",
  });

  revalidatePath(`/dashboard/quotes/${jobId}`);
  revalidatePath(`/dashboard/jobs/${jobId}`);
  revalidatePath("/dashboard/quotes");
  revalidatePath("/dashboard/invoices"); // WEB-254 — the quote feeds the invoice amount
  return { error: null };
}

export type GenerateQuoteInput = {
  name: string;
  phone: string;
  email: string;
  address: string;
  description: string;
  audioBase64?: string;
  audioMime?: string;
  imageBase64?: string;
  imageMime?: string;
};

/**
 * Generate a draft quote from a text description and/or a browser-mic recording
 * (WEB-71) via the Gemini proxy. Returns a Quote to prefill the editor; the
 * electrician reviews + saves with createQuote.
 */
export async function generateQuoteDraft(
  input: GenerateQuoteInput,
): Promise<{ ok: true; quote: Quote } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!input.description.trim() && !input.audioBase64 && !input.imageBase64) {
    return { ok: false, error: "Describe the job, record a voice note, or photograph the fault/note first." };
  }

  const prompt = [
    "You are an expert UK electrical estimator producing a quote for a professional electrician.",
    `Customer: ${input.name?.trim() || "(unknown)"}${input.address?.trim() ? `, ${input.address.trim()}` : ""}.`,
    input.description.trim() ? `Job description: ${input.description.trim()}` : null,
    input.audioBase64 ? "The job is described in the attached audio — transcribe it and base the quote on it." : null,
    input.imageBase64
      ? "The attached photo shows the fault / a handwritten job note — read it and base the quote on it."
      : null,
    "Produce a realistic UK electrical quote; all costs in GBP.",
    'Return ONLY a JSON object (no markdown) with exactly these keys: {"job_summary": string, "line_items": [{"description": string, "estimated_hours": number, "estimated_cost": number}], "materials": [{"name": string, "quantity": number, "estimated_cost": number}], "total_estimate_low": number, "total_estimate_high": number, "notes": string, "urgency": "routine" | "soon" | "urgent"}.',
  ]
    .filter(Boolean)
    .join("\n");

  let parsed: Record<string, unknown>;
  try {
    parsed = await callGeminiJSON({
      prompt,
      audioBase64: input.audioBase64,
      audioMime: input.audioMime,
      imageBase64: input.imageBase64,
      imageMime: input.imageMime,
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "AI generation failed." };
  }

  const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
  const lineItems: LineItem[] = Array.isArray(parsed.line_items)
    ? (parsed.line_items as Record<string, unknown>[]).map((li) => ({
        description: String(li.description ?? ""),
        estimated_hours: num(li.estimated_hours),
        estimated_cost: num(li.estimated_cost),
      }))
    : [];
  const materials: Material[] | undefined = Array.isArray(parsed.materials)
    ? (parsed.materials as Record<string, unknown>[]).map((m) => ({
        name: String(m.name ?? ""),
        quantity: num(m.quantity),
        estimated_cost: num(m.estimated_cost),
      }))
    : undefined;

  const quote: Quote = {
    customer_name: input.name?.trim() || "Customer",
    customer_address: input.address?.trim() || undefined,
    job_summary: String(parsed.job_summary ?? ""),
    line_items: lineItems,
    materials,
    total_estimate_low: num(parsed.total_estimate_low),
    total_estimate_high: num(parsed.total_estimate_high),
    notes: String(parsed.notes ?? ""),
    urgency: typeof parsed.urgency === "string" ? parsed.urgency : "routine",
    timestamp: new Date().toISOString(),
    customer_description: input.description || "",
  };
  return { ok: true, quote };
}

/** A part parsed from voice/text — feeds the quote's materials + the invoice's lines. */
export type ParsedPart = { name: string; quantity: number; unitPrice: number };

/**
 * WEB-299 — parse a spoken/typed list of parts into priced line items, e.g.
 * "two double sockets, 20m of 2.5 T&E, one 32A RCBO". Unit prices are typical UK
 * trade prices the electrician can adjust. Reuses the shared Gemini pipeline.
 */
export async function parseMaterials(input: {
  text?: string;
  audioBase64?: string;
  audioMime?: string;
  imageBase64?: string;
  imageMime?: string;
}): Promise<{ ok: true; items: ParsedPart[] } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!input.text?.trim() && !input.audioBase64 && !input.imageBase64) {
    return { ok: false, error: "Say, type, or photograph the parts/receipt first." };
  }

  const prompt = [
    "You are helping a UK electrician log the materials/parts used on a job.",
    input.text?.trim() ? `Parts: ${input.text.trim()}` : null,
    input.audioBase64 ? "The parts are listed in the attached audio — transcribe and parse them." : null,
    input.imageBase64 ? "The attached photo is a supplier receipt / invoice — read the line items off it." : null,
    "Split into individual line items. Infer quantity (default 1) and a typical UK trade unit price in GBP — per item, or per metre for cable. Keep names short and trade-standard (e.g. 'Double socket 13A', '2.5mm² T&E cable (per m)', '32A RCBO').",
    'Return ONLY JSON (no markdown): {"items":[{"name":string,"quantity":number,"unitPrice":number}]}.',
  ]
    .filter(Boolean)
    .join("\n");

  let parsed: Record<string, unknown>;
  try {
    parsed = await callGeminiJSON({
      prompt,
      audioBase64: input.audioBase64,
      audioMime: input.audioMime,
      imageBase64: input.imageBase64,
      imageMime: input.imageMime,
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't read the parts." };
  }

  const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
  const items: ParsedPart[] = Array.isArray(parsed.items)
    ? (parsed.items as Record<string, unknown>[])
        .map((it) => ({ name: String(it.name ?? "").trim(), quantity: num(it.quantity) || 1, unitPrice: num(it.unitPrice) }))
        .filter((it) => it.name)
    : [];
  if (items.length === 0) return { ok: false, error: "No parts recognised — try again." };
  return { ok: true, items };
}

/**
 * Create a new electrician-originated job + quote (WEB-71). Uses the same
 * create_guest_job RPC as the app's saveJob, with the signed-in electrician as
 * the owner. Returns the new job id so the UI can open it.
 */
export async function createQuote(input: {
  name: string;
  phone: string;
  email: string;
  quote: Quote;
}): Promise<{ error: string | null; jobId?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  // WEB-413 — creating a quote creates a job; quote/job creation is owner-only for
  // employees (gated by create_quotes; owner/admin always pass via isAdmin).
  if (!deriveAccess(ctx).can("create_quotes")) return { error: "You don't have permission to create quotes." };
  const supabase = await createClient();
  const jobId = crypto.randomUUID();
  const { error } = await supabase.rpc("create_guest_job", {
    p_id: jobId,
    p_electrician_id: ctx.userId,
    p_customer_name: input.name.trim() || null,
    p_customer_phone: input.phone.trim() || null,
    p_customer_email: input.email.trim() || null,
    // jobs_source_check allows only 'live' | 'manual' — a web-originated quote is
    // a manual job (WEB-157). 'web' violates the constraint.
    p_source: "manual",
    p_quote: input.quote,
    p_equipment: [],
    p_conversation: [],
    p_payment_status: "requested",
    p_amount_held: null,
    p_urgency: input.quote.urgency || null,
    p_created_at: new Date().toISOString(),
    p_completed_at: null,
  });
  if (error) {
    console.error("[createQuote] create_guest_job failed:", error.message);
    return { error: "Couldn't save the quote just now — please try again." };
  }
  // WEB-407 — analytics: a quote/estimate was created in the control center.
  await trackServer(ctx.userId, "quote_created", {
    job_id: jobId,
    total: input.quote.total_estimate_high ?? input.quote.total_estimate_low,
  });
  revalidatePath("/dashboard/quotes");
  revalidatePath("/dashboard/jobs");
  revalidatePath("/dashboard");
  return { error: null, jobId };
}

/**
 * Email the customer the quote (WEB-58) via the new `send-quote` edge fn
 * (SPT-446). Raw fetch with the user's session token so the structured error
 * (e.g. "valid customer email required") survives; the fn's RLS enforces job
 * ownership. Returns the customer-facing quote URL on success.
 */
export async function sendQuote(jobId: string): Promise<{ ok: boolean; error?: string; quoteUrl?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return { ok: false, error: "Your session has expired — sign in again." };

  let res: Response;
  try {
    res = await fetch(`${url}/functions/v1/send-quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anon, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ job_id: jobId }),
    });
  } catch {
    return { ok: false, error: "Couldn't reach the server. Please try again." };
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string; quoteUrl?: string };
  if (!res.ok || data.error) return { ok: false, error: data.error || `Send failed (${res.status})` };

  // WEB-407 — analytics: the official quote was sent to the customer.
  await trackServer(ctx.userId, "quote_sent", { job_id: jobId });
  revalidatePath(`/dashboard/quotes/${jobId}`);
  revalidatePath(`/dashboard/jobs/${jobId}`);
  return { ok: true, quoteUrl: data.quoteUrl };
}
