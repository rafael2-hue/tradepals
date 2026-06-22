"use server";

import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { getDashboardData } from "@/lib/dashboard-stats";
import { callGeminiChat, callGeminiJSON } from "@/lib/gemini";

export type ChatMsg = { role: "user" | "assistant"; text: string };

/**
 * AI Assistant (WEB-46) v1 — answers questions over a snapshot of the account
 * (dashboard summary), permission-aware (money only if the user can view it).
 * Read-only for now: taking actions (create/send/assign) is the agentic v2 and
 * needs per-action confirmation, so the assistant points users to the right tab.
 */
export async function askAssistant(messages: ChatMsg[]): Promise<{ ok: boolean; reply?: string; error?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!messages.length) return { ok: false, error: "Ask a question to get started." };

  const access = deriveAccess(ctx);
  let summary: Record<string, unknown> = {};
  try {
    const d = await getDashboardData(ctx);
    summary = {
      pipeline: d.pipeline,
      alerts: d.alerts,
      recent: d.recent.map((r) => ({ customer: r.customer, status: r.status, value: r.value })),
      ...(access.can("view_financials") ? { money: d.money } : {}),
    };
  } catch {
    /* summary is best-effort; the assistant can still answer general questions */
  }

  const system = [
    "You are the TradePals assistant for a UK electrician's business control center.",
    "Answer concisely and practically from the ACCOUNT DATA below. Money is in GBP.",
    "If the user asks you to DO something (create or send an invoice/quote, assign a job, scan a cert, etc.), explain you can't take actions yet and point them to the relevant tab (Jobs, Quotes, Invoices, Certificates, Customers, Network).",
    "If a figure isn't in the data, say you don't have it rather than guessing.",
    `ACCOUNT DATA: ${JSON.stringify(summary)}`,
  ].join("\n");

  try {
    const reply = await callGeminiChat(system, messages.slice(-12));
    return { ok: true, reply: reply || "Sorry, I couldn't answer that — try rephrasing." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "The assistant is unavailable right now." };
  }
}

/** Voice-chat: transcribe a recorded clip to plain text for the composer (WEB-139). */
export async function transcribeAudio(
  audioBase64: string,
  audioMime: string,
): Promise<{ ok: boolean; text?: string; error?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  try {
    const parsed = await callGeminiJSON({
      prompt:
        'Transcribe the attached audio to plain text. Return JSON {"text":"..."} containing only the spoken words, no commentary.',
      audioBase64,
      audioMime,
    });
    const text = parsed && typeof (parsed as { text?: unknown }).text === "string" ? (parsed as { text: string }).text : "";
    return { ok: true, text };
  } catch {
    return { ok: false, error: "Couldn't transcribe — try again or type it." };
  }
}
