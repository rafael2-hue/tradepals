"use server";

import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { getDashboardData } from "@/lib/dashboard-stats";
import { callGeminiJSON, AIError } from "@/lib/gemini";
import { createInvoice } from "@/app/dashboard/invoices/actions";
import { createProject } from "@/app/dashboard/projects/actions";
import { createContact } from "@/app/dashboard/customers/actions";

export type ChatMsg = { role: "user" | "assistant"; text: string };

export type AssistantIntent =
  | { type: "answer"; text: string }
  | { type: "navigate"; path: string; say: string }
  | { type: "action"; tool: string; args: Record<string, unknown>; say: string };

const NAV_PATHS = [
  "/dashboard/inbox",
  "/dashboard/schedule",
  "/dashboard/jobs",
  "/dashboard/projects",
  "/dashboard/customers",
  "/dashboard/tools",
  "/dashboard/tools/tests",
  "/dashboard/pdf-editor",
  "/dashboard/quotes/new",
  "/dashboard/invoices/new",
  "/dashboard/documents",
  "/dashboard/reporting",
  "/dashboard/team",
  "/dashboard/money",
  "/dashboard/network",
];

const ACTION_TOOLS = ["create_invoice", "create_project", "add_customer"];

/**
 * AI Assistant + agent (WEB-46 v2). Turns the user's message into ONE intent:
 * answer (read over the account snapshot), navigate (open a page/tool), or action
 * (create an invoice/project/customer). Actions are proposed here and only run on
 * explicit confirm via `runAssistantTool`, which re-checks auth — so the assistant
 * can only do what the signed-in user could do by hand (RLS + can() still apply).
 */
export async function askAssistant(
  messages: ChatMsg[],
): Promise<{ ok: boolean; intent?: AssistantIntent; error?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!messages.length) return { ok: false, error: "Ask something to get started." };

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
    /* best-effort snapshot */
  }

  const prompt = [
    "You are the TradePals assistant AND agent for a UK electrician's business control center.",
    "Read the user's latest message and reply with EXACTLY ONE JSON object (no markdown), one of:",
    '{"type":"answer","text":"a concise, practical answer"}',
    '{"type":"navigate","path":"<one allowed path>","say":"Opening X"}',
    '{"type":"action","tool":"<tool>","args":{...},"say":"one sentence describing what you will create"}',
    "",
    "Allowed navigate paths: " + NAV_PATHS.join(", "),
    "Action tools:",
    "- create_invoice — args { name, email?, phone?, address?, lineItems:[{description,quantity,unitPrice}], taxRate? }",
    "- create_project — args { name, clientCompany?, siteAddress?, description? }",
    "- add_customer — args { name, phone?, email?, address?, notes? }",
    "",
    "Rules:",
    "- 'answer' for questions about the business; take figures ONLY from ACCOUNT DATA, never invent them (say you don't have it if missing). Money is GBP (£).",
    "- 'navigate' when the user wants to open a page or use a tool with no create action here (quotes, certificates, tests, PDF editor, schedule, reporting).",
    "- 'action' to create an invoice, project or customer. Fill args from the request. If a REQUIRED detail is missing (an invoice needs at least one line item with a price; everything needs a name), return an 'answer' asking for it instead.",
    "- Keep 'say' short and specific.",
    "",
    "CONVERSATION (oldest first):",
    ...messages.slice(-8).map((m) => `${m.role.toUpperCase()}: ${m.text}`),
    "",
    `ACCOUNT DATA: ${JSON.stringify(summary)}`,
  ].join("\n");

  try {
    const parsed = await callGeminiJSON({ prompt });
    return { ok: true, intent: normalizeIntent(parsed) };
  } catch (e) {
    // Never surface the raw provider error — map the classified AIError to copy.
    const kind = e instanceof AIError ? e.kind : "unavailable";
    const error =
      kind === "quota"
        ? "Hit today's AI limit — try again later."
        : kind === "overloaded"
          ? "The assistant's busy right now — give it a moment and try again."
          : "The assistant's having trouble right now — please try again.";
    return { ok: false, error };
  }
}

function normalizeIntent(p: Record<string, unknown>): AssistantIntent {
  const t = String(p.type ?? "");
  if (t === "navigate") {
    const path = String(p.path ?? "");
    if (NAV_PATHS.includes(path)) return { type: "navigate", path, say: String(p.say ?? "Opening…") };
    return { type: "answer", text: typeof p.say === "string" ? p.say : "I can't open that page." };
  }
  if (t === "action") {
    const tool = String(p.tool ?? "");
    const args = (p.args && typeof p.args === "object" ? p.args : {}) as Record<string, unknown>;
    if (ACTION_TOOLS.includes(tool)) return { type: "action", tool, args, say: String(p.say ?? "I'll do that.") };
  }
  return { type: "answer", text: typeof p.text === "string" ? p.text : "Sorry, I couldn't work that out — try rephrasing." };
}

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
function asLines(v: unknown): { description: string; quantity: number; unitPrice: number }[] {
  if (!Array.isArray(v)) return [];
  return v.map((l) => {
    const o = (l && typeof l === "object" ? l : {}) as Record<string, unknown>;
    return { description: str(o.description), quantity: num(o.quantity) || 1, unitPrice: num(o.unitPrice) };
  });
}

/**
 * Execute a confirmed assistant action. Re-checks auth and delegates to the same
 * server actions the tabs use, so RLS + the permission model bound every call.
 */
export async function runAssistantTool(
  tool: string,
  args: Record<string, unknown>,
): Promise<{ ok: boolean; message: string; gotoPath?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, message: "Not signed in" };
  try {
    if (tool === "create_invoice") {
      const r = await createInvoice({
        name: str(args.name),
        phone: str(args.phone),
        email: str(args.email),
        address: str(args.address),
        lineItems: asLines(args.lineItems),
        taxRate: num(args.taxRate),
      });
      if (r.error || !r.jobId) return { ok: false, message: r.error || "Couldn't create the invoice." };
      return { ok: true, message: `Draft invoice created${str(args.name) ? ` for ${str(args.name)}` : ""}.`, gotoPath: `/dashboard/invoices/${r.jobId}` };
    }
    if (tool === "create_project") {
      const r = await createProject({
        name: str(args.name),
        clientCompany: str(args.clientCompany),
        siteAddress: str(args.siteAddress),
        description: str(args.description),
      });
      if (r.error || !r.id) return { ok: false, message: r.error || "Couldn't create the project." };
      return { ok: true, message: `Project "${str(args.name)}" created.`, gotoPath: `/dashboard/projects/${r.id}` };
    }
    if (tool === "add_customer") {
      const r = await createContact({
        name: str(args.name),
        phone: str(args.phone),
        email: str(args.email),
        address: str(args.address),
        notes: str(args.notes),
      });
      if (r.error) return { ok: false, message: r.error };
      return { ok: true, message: `Customer "${str(args.name)}" added.`, gotoPath: "/dashboard/customers" };
    }
    return { ok: false, message: `I don't know how to do that yet.` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "The action failed." };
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
