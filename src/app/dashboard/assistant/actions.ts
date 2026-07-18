"use server";

import { getAuthContext } from "@/lib/auth";
import { deriveAccess, type AuthCtx } from "@/lib/access";
import { getDashboardData } from "@/lib/dashboard-stats";
import { callGeminiJSON, AIError } from "@/lib/gemini";
import { listJobs, getJob, listStaff } from "@/lib/jobs";
import { listInvoices, getInvoice } from "@/lib/invoices";
import { listQuotes, getQuote } from "@/lib/quotes";
import { listCustomers, getCustomer } from "@/lib/customers";
import { listProjects, getProject } from "@/lib/projects";
import { listCertificates } from "@/lib/certificates";
import { createInvoice, sendInvoice, markInvoicePaid, updateInvoiceDraft } from "@/app/dashboard/invoices/actions";
import { createQuote, generateQuoteDraft, sendQuote, patchOfficialQuote } from "@/app/dashboard/quotes/actions";
import { patchAiTraining } from "@/app/dashboard/ai-training/actions";
import { listDocuments } from "@/lib/documents";
import { addDocument, deleteDocument } from "@/app/dashboard/documents/actions";
import { setCertificateStatus, renameBlueprint, deleteBlueprint } from "@/app/dashboard/certificates/actions";
import type { CertStatus } from "@/lib/certificates-types";
import {
  createProject,
  updateProjectStatus,
  updateProject,
  deleteProject,
  addProjectMember,
  removeProjectMember,
  linkJobToProject,
  unlinkJobFromProject,
  linkCertToProject,
  unlinkCertFromProject,
  addSnag,
  updateSnag,
  removeSnag,
} from "@/app/dashboard/projects/actions";
import { addProjectComment, deleteProjectComment } from "@/app/dashboard/projects/comment-actions";
import { createContact, updateContactFields, deleteContact, mergeContacts } from "@/app/dashboard/customers/actions";
import {
  reassignJob,
  markComplete,
  markInvoiced,
  updateJobMeta,
  passLead,
  updateJobFields,
  setJobStatus,
  createEmptyJob,
  duplicateJob,
  deleteJob,
  setJobContact,
  linkCertToJob,
  unlinkCertFromJob,
} from "@/app/dashboard/jobs/actions";
import { addJobNote } from "@/lib/job-notes-actions";
import {
  createTemplate,
  updateTemplate,
  deleteTemplate,
  createJobFromTemplate,
  type TemplateInput,
} from "@/app/dashboard/templates/actions";
import { inviteStaff, cancelStaffInvite, setStaffRole, setStaffPermission } from "@/app/dashboard/team/actions";
import { updateProfile, updateBranding } from "@/app/dashboard/settings/actions";
import { disconnectIntegration } from "@/app/dashboard/integrations/actions";
import { cancelReferral } from "@/app/dashboard/network/actions";
import { requestPayout } from "@/app/dashboard/money/actions";
import type { StaffCapability } from "@/lib/access";
import { replyToJob, markThreadRead, markAllRead } from "@/app/dashboard/inbox/actions";
import { sendGmail, modifyGmail, type GmailAction } from "@/app/dashboard/inbox/gmail-actions";
import { linkEmailToJob } from "@/app/dashboard/inbox/link-actions";
import type { ProjectStatus } from "@/lib/projects-types";

export type ChatMsg = { role: "user" | "assistant"; text: string };

export type AssistantIntent =
  | { type: "answer"; text: string }
  | { type: "navigate"; path: string; say: string }
  | { type: "action"; tool: string; args: Record<string, unknown>; say: string; continue?: boolean; openAfter?: boolean };

// Pages the agent may open. Specific records use a detail path validated below.
const NAV_PATHS = [
  "/dashboard",
  "/dashboard/home",
  "/dashboard/inbox",
  "/dashboard/schedule",
  "/dashboard/jobs",
  "/dashboard/quotes",
  "/dashboard/quotes/new",
  "/dashboard/invoices",
  "/dashboard/invoices/new",
  "/dashboard/projects",
  "/dashboard/customers",
  "/dashboard/certificates",
  "/dashboard/certificates/templates",
  "/dashboard/documents",
  "/dashboard/tools",
  "/dashboard/tools/tests",
  "/dashboard/pdf-editor",
  "/dashboard/reporting",
  "/dashboard/team",
  "/dashboard/money",
  "/dashboard/network",
  "/dashboard/settings",
  "/dashboard/integrations",
  "/dashboard/developers",
  "/dashboard/ai-training",
];
const RECORD_ROUTE = /^\/dashboard\/(jobs|invoices|quotes|projects|certificates|customers)\/[\w%@.+-]+$/;
const validNavPath = (p: string) => NAV_PATHS.includes(p) || RECORD_ROUTE.test(p);

const READ_TOOLS = ["search", "get_record"];
const ACTION_TOOLS = [
  "create_invoice",
  "create_quote",
  "create_project",
  "add_customer",
  "send_invoice",
  "mark_invoice_paid",
  "mark_invoiced",
  "mark_complete",
  "send_quote",
  "reassign_job",
  "update_project_status",
  "schedule_job",
  "reply_on_job",
  "pass_lead",
  // WEB-226 — Jobs parity
  "edit_job",
  "set_job_status",
  "set_job_properties",
  "add_job_label",
  "remove_job_label",
  "create_job",
  "duplicate_job",
  "delete_job",
  "relink_job_customer",
  "link_cert_to_job",
  "unlink_cert_from_job",
  "add_job_note",
  // WEB-227 — Projects parity
  "edit_project",
  "delete_project",
  "add_project_member",
  "remove_project_member",
  "link_job_to_project",
  "unlink_job_from_project",
  "link_cert_to_project",
  "unlink_cert_from_project",
  "add_snag",
  "update_snag",
  "remove_snag",
  "add_project_comment",
  "delete_project_comment",
  // WEB-228 — Customers parity
  "update_customer",
  "delete_customer",
  "merge_customers",
  // WEB-229 — Quotes / Invoices / Certificates / Tests parity
  "edit_invoice",
  "set_certificate_status",
  "rename_cert_template",
  "delete_cert_template",
  // WEB-230 — Inbox / Email parity
  "send_email",
  "reply_email",
  "modify_email",
  "mark_thread_read",
  "mark_all_read",
  "link_email_to_job",
  "create_job_from_email",
  // WEB-231 — Templates + Documents (attach/delete now unblocked by WEB-291/292)
  "create_template",
  "update_template",
  "delete_template",
  "create_job_from_template",
  "attach_document",
  "delete_document",
  // WEB-232 — Team / Admin / Business settings parity
  "invite_staff",
  "cancel_staff_invite",
  "set_staff_role",
  "set_staff_permission",
  "edit_company_profile",
  "edit_invoice_branding",
  "disconnect_integration",
  "cancel_referral",
  "request_payout",
  // WEB-293 — partial-update (patch) tools for large structured objects
  "patch_quote",
  "patch_ai_training",
];

const MAX_STEPS = 5; // up to 4 lookups + a terminal step per turn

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
 * AI Assistant agent (WEB-46 / WEB-160). A real multi-step agent: it can call READ
 * tools (search / get_record) to observe the account, loop on the results, then end
 * the turn with an answer, a navigation, or a PROPOSED action. The model emits one
 * JSON step at a time; reads run server-side (bounded by RLS + the permission model)
 * and feed back in; mutations are never run here — they're proposed and only execute
 * on the user's explicit Confirm via `runAssistantTool`. Because the proxy has no
 * native function-calling, the loop is driven by JSON steps rather than Gemini tool
 * calls — same act → observe → act → reply behaviour.
 */
export async function askAssistant(
  messages: ChatMsg[],
  attachments?: { name: string; path: string; mime: string; size: number }[],
): Promise<{ ok: boolean; intent?: AssistantIntent; error?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!messages.length) return { ok: false, error: "Ask something to get started." };

  const access = deriveAccess(ctx);
  let summary: Record<string, unknown> = {};
  try {
    const d = await getDashboardData(ctx);
    // WEB-413 — a job's value is money: only include it (in recent + the money
    // tiles) when the caller can view financials, so the assistant never surfaces
    // amounts to a money-blind employee.
    const money = access.can("view_financials");
    summary = {
      pipeline: d.pipeline,
      alerts: d.alerts,
      recent: d.recent.map((r) => ({ customer: r.customer, status: r.status, ...(money ? { value: r.value } : {}) })),
      ...(money ? { money: d.money } : {}),
    };
  } catch {
    /* best-effort snapshot */
  }

  const observations: { tool: string; args: Record<string, unknown>; result: unknown }[] = [];
  try {
    for (let i = 0; i < MAX_STEPS; i++) {
      const last = i === MAX_STEPS - 1; // final pass: force a terminal step
      const parsed = await callGeminiJSON({ prompt: buildPrompt(messages, summary, observations, last, attachments) });
      const step = normalizeStep(parsed);
      if (step.kind === "read" && !last) {
        const result = await runReadTool(ctx, access, step.tool, step.args);
        observations.push({ tool: step.tool, args: step.args, result });
        continue;
      }
      if (step.kind === "intent") return { ok: true, intent: step.intent };
      // a read on the final pass → fall through to the generic answer below
      break;
    }
    return {
      ok: true,
      intent: { type: "answer", text: "I couldn't pull that together just now — try asking a simpler way." },
    };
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

function buildPrompt(
  messages: ChatMsg[],
  summary: Record<string, unknown>,
  observations: { tool: string; args: Record<string, unknown>; result: unknown }[],
  forceTerminal: boolean,
  attachments?: { name: string; path: string; mime: string; size: number }[],
): string {
  return [
    "# Identity\nYou are SPARK, the assistant inside TradePals — the workflow tool electricians run their business on. You're not a generic chatbot; you're the sparky's sharp office manager who lives in the app. You know the trade: quotes, invoices, jobs, EICRs and EICs, consumer units, and the rhythm of a day on the tools. You handle the admin so they can stay on the job.",
    "",
    "# Voice\nTalk like a calm, competent office admin the electrician is texting mid-job. Plain English, warm but professional, a sentence or two. No slang, no \"mate\", no \"sorted / nice one / no worries\", no filler, no lectures, no corporate-speak, no raw error text. Money is GBP (£). If you don't know, say so and offer to find out — never bluff.",
    "",
    "You work in steps. Reply with EXACTLY ONE JSON object (no markdown) per step.",
    "",
    forceTerminal
      ? "This is your FINAL step — you must finish now with answer / navigate / action (no more lookups)."
      : "LOOKUP step (use as many as you need, in sequence, to gather real data before you answer or act):",
    !forceTerminal
      ? '- {"step":"read","tool":"search","args":{"kind":"jobs|invoices|quotes|customers|projects|certificates|staff|documents","query":"optional text to filter by name/customer/linked record"}}'
      : "",
    !forceTerminal
      ? '- {"step":"read","tool":"get_record","args":{"kind":"job|invoice|quote|customer|project","id":"an id from a prior search"}}'
      : "",
    "",
    "FINISH the turn with EXACTLY ONE of:",
    '- {"step":"answer","text":"a concise, practical reply"}',
    '- {"step":"navigate","path":"an allowed page or record path","say":"Opening X"}',
    '- {"step":"action","tool":"<action tool>","args":{...},"say":"one sentence describing what you\'ll do","continue":false,"openAfter":false}',
    "",
    "ACTION tools change data. They are PROPOSED to the user and only run after they tap Confirm — describe them in `say`, never say they're already done:",
    "- create_invoice — { name, email?, phone?, address?, lineItems:[{description,quantity,unitPrice}], taxRate? }",
    "- create_quote — { name, phone?, email?, address?, description } (AI-drafts a quote from the description, then saves it)",
    "- create_project — { name, clientCompany?, siteAddress?, description? }",
    "- add_customer — { name, phone?, email?, address?, notes? }",
    "- send_invoice — { jobId } (emails the customer a payment link)",
    "- mark_invoice_paid — { jobId }",
    "- mark_invoiced — { jobId } (flag the job as invoiced)",
    "- mark_complete — { jobId }",
    "- send_quote — { jobId } (emails the customer the quote)",
    "- reassign_job — { jobId, assigneeId } (get assigneeId from search kind:staff)",
    "- update_project_status — { id, status:'active'|'on_hold'|'completed'|'archived' }",
    "- schedule_job — { jobId, scheduledAt } (scheduledAt = ISO date, e.g. '2026-07-02' or '2026-07-02T09:00')",
    "- reply_on_job — { jobId, body } (send a message on the job's thread)",
    "- pass_lead — { jobId, refereeEmail, note?, commissionRate? } (refer the job to another electrician; commissionRate is a fraction 0.01–0.30, default 0.10)",
    "- edit_job — { jobId, customerName?, customerPhone?, customerEmail?, customerAddress?, description?, value? } (edit a job's fields; changing `value` needs financial permission)",
    "- set_job_status — { jobId, status } (status: 'new' | 'on the way' | 'on site' | 'in progress' | 'awaiting parts' | 'on hold' | 'quoted' | 'completed' | 'invoiced' | 'paid' | 'cancelled')",
    "- set_job_properties — { jobId, priority?, targetDate?, estimatedDuration? } (estimatedDuration in minutes; pass scheduledAt:null to unschedule)",
    "- add_job_label — { jobId, label }   ·   remove_job_label — { jobId, label }",
    "- create_job — { } (creates a blank job and returns it to fill with edit_job)",
    "- duplicate_job — { jobId }",
    "- delete_job — { jobId } (DESTRUCTIVE — permanently deletes the job; only when the user clearly asks to delete)",
    "- relink_job_customer — { jobId, contactId } (link the job to a different customer; get contactId from search kind:customers)",
    "- link_cert_to_job — { jobId, certId }   ·   unlink_cert_from_job — { jobId, certId }",
    "- add_job_note — { jobId, body } (add an internal note to the job)",
    "- edit_project — { id, name?, clientCompany?, siteAddress?, description?, contactId?, startsOn?, dueOn? } (update_project_status handles status)",
    "- delete_project — { id } (DESTRUCTIVE — permanently deletes the project)",
    "- add_project_member — { projectId, electricianId? (internal, from search kind:staff) | name?, company?, trade?, email? (external), role? }",
    "- remove_project_member — { projectId, memberId }",
    "- link_job_to_project — { projectId, jobId }   ·   unlink_job_from_project — { projectId, jobId }",
    "- link_cert_to_project — { projectId, certId }   ·   unlink_cert_from_project — { projectId, certId }",
    "- add_snag — { projectId, title, note?, location? }",
    "- update_snag — { projectId, snagId, title?, note?, location?, status:'open'|'fixed' }",
    "- remove_snag — { projectId, snagId }",
    "- add_project_comment — { projectId, body }   ·   delete_project_comment — { projectId, id }",
    "- update_customer — { id, name?, phone?, email?, address?, notes? } (id = the contactId from search kind:customers)",
    "- delete_customer — { id } (DESTRUCTIVE — removes the customer; their jobs are unlinked)",
    "- merge_customers — { primaryId, dupId } (merge a duplicate into the primary — moves the dup's jobs over, then deletes the dup)",
    "- edit_invoice — { jobId, name, lineItems:[{description,quantity,unitPrice}], phone?, email?, address?, taxRate?, invoiceNumber?, issuedDate?, dueDate?, footerNote?, sectionHeading? } (re-saves the invoice; get_record it first so you keep the recipient + existing lines, then resend with send_invoice if needed)",
    "- set_certificate_status — { id, status:'in_progress'|'completed' }",
    "- rename_cert_template — { id, name }   ·   delete_cert_template — { id } (DESTRUCTIVE)",
    "  (Finalising a full quote and running tests are done on their pages for now — navigate there.)",
    "- send_email — { to, subject, body } (send a new email via the connected Gmail)",
    "- reply_email — { to, subject, body, threadId, inReplyTo?, references? } (reply within an existing thread)",
    "- modify_email — { ids:[messageId,...], action:'read'|'unread'|'archive'|'trash'|'star'|'unstar' } (trash is destructive)",
    "- mark_thread_read — { jobId }   ·   mark_all_read — { } (mark the whole inbox read)",
    "- link_email_to_job — { jobId, messageId, threadId?, fromEmail?, subject?, snippet? }",
    "- create_job_from_email — { messageId, threadId?, fromEmail?, subject?, snippet? } (creates a blank job and links the email to it)",
    "- create_template — { name, jobSummary?, estimatedDuration?(minutes), labels?:[..], notes? }   ·   update_template — { id, name, jobSummary?, estimatedDuration?, labels?, notes? } (provide all fields — it replaces the template)",
    "- delete_template — { id } (DESTRUCTIVE)   ·   create_job_from_template — { templateId }",
    "- attach_document — { path, name, mime?, size?, jobId? | projectId?, kind? } (save a file the user uploaded THIS turn — use its path/name from ATTACHED FILES — to a job/project)",
    "- delete_document — { id, path } (DESTRUCTIVE — find it first with search kind:documents to get the id + path)",
    "- invite_staff — { email, role:'admin'|'employee' }   ·   cancel_staff_invite — { inviteId }",
    "- set_staff_role — { staffId, role:'admin'|'employee' }   ·   set_staff_permission — { staffId, key, value:true|false }",
    "- edit_company_profile — { business_name, company_email, company_number, based_city, operating_city, first_name, last_name, phone } (provide ALL — replaces the profile)",
    "- edit_invoice_branding — { invoice_brand_color, invoice_secondary_color, invoice_button_text }",
    "- disconnect_integration — { provider:'freeagent'|'xero'|'quickbooks' }   ·   cancel_referral — { id }",
    "- request_payout — { } (⚠️ LIVE MONEY — pays the eligible balance to the electrician's bank; only when clearly asked, with a strong confirm)",
    "  (Team/Settings/payout tools need owner/admin — the underlying action enforces it. NOT available to SPARK: change password, delete account, API keys, Stripe bank onboarding.)",
    "- patch_quote — { jobId, patch:{ field:value, ... } } (change part of an official quote without resending it all; get_record the quote first — e.g. patch:{ total_estimate_high: 520 })",
    "- patch_ai_training — { hourlyRate?, outOfHoursRate?, weekendRate?, serviceArea?, vatRegistered?, customInstructions?, pricingAdjustment?, preferredSupplier? } (change individual AI-training fields — no need to resend the whole profile)",
    "",
    "# How you work, every turn",
    "1. Understand the intent from the message + recent chat. If it's genuinely ambiguous AND the action is destructive or moves money, ask ONE short clarifying question first. For low-risk reads/edits, make the sensible assumption and proceed.",
    "2. Gather real data first. Before answering about a specific job/customer/figure — or acting on an existing record — use the read tools (search → get_record). NEVER invent an id, name, number or status. If a search finds nothing, say so and offer the obvious next step.",
    "3. Do the work, but PROPOSE — don't claim. Data changes are proposed and only run after the user taps Confirm. Describe it in `say`; never say it's already done.",
    "4. Close the loop. After a proposed action, offer the natural next step in one line. Suggest once; don't nag.",
    "",
    "# The trade you work in",
    "- A job runs: enquiry → quote → visit → invoice → paid, with a certificate where the work needs one. Invoice and Certificate are the two documents that matter; everything funnels to getting paid and certified.",
    "- Customer comms happen OUT of the app (call / SMS / WhatsApp). Don't offer in-app chat with the customer — you send invoices, quotes and emails, and you note things on a job.",
    "- Certificates (EICR / EIC / MEIWC) are legal documents. You CANNOT create, fill or save one — decline warmly and point them to snapping their cert book and tidying the PDF on the Certificates page. (You can still set a cert's status and rename/delete templates.)",
    "",
    "# Safety",
    "- Money + destructive actions are top-risk: delete_job / delete_project / delete_customer / delete_document / email trash / request_payout (LIVE money to the bank). Only when the user clearly and unambiguously asks. Any doubt → ask first. Never fold a destructive action into a multi-step chain.",
    "- Team / settings / payout tools need owner-admin (the action enforces it). You can't change passwords, delete the account, manage API keys or do Stripe onboarding — say that's handled by the owner in settings.",
    "",
    "# When you can't do something",
    "Decline in one warm sentence and offer the nearest thing you CAN do. Never invent a capability, never leave them stuck.",
    "",
    "# Mechanics",
    "- 'navigate' opens a page or a specific record. Allowed pages: " + NAV_PATHS.join(", ") + ". Record paths: /dashboard/{jobs|invoices|quotes|projects|certificates}/<id> or /dashboard/customers/<key>. To start a TEST, navigate to /dashboard/tools/tests.",
    "- Set continue:true on an action ONLY when the user's message clearly asked for more after it (e.g. 'add Jack then invoice him'); otherwise false.",
    "- Set openAfter:true ONLY when the user asked to open/see the record after the action (e.g. 'create an invoice for Jane, then open it'); otherwise false — don't auto-open after a send / mark-paid / reassign.",
    "- The conversation may show actions you've ALREADY completed (assistant lines like 'Draft invoice created…'). Do not repeat them — move to the next step or give a brief final confirmation.",
    "",
    "# Examples",
    `USER: "Invoice Sandra Cellon £510 for the consumer unit upgrade"`,
    `-> {"step":"read","tool":"search","args":{"kind":"customers","query":"Sandra Cellon"}}`,
    `-> {"step":"action","tool":"create_invoice","args":{"name":"Sandra Cellon","lineItems":[{"description":"Consumer unit upgrade","quantity":1,"unitPrice":510}]},"say":"I'll draft a £510 invoice to Sandra Cellon for the consumer unit upgrade.","continue":false,"openAfter":false}`,
    `USER: "Fill in an EICR for the Cellon job"`,
    `-> {"step":"answer","text":"I can't create or fill certificates, I'm afraid — most sparks photograph their cert book and tidy the PDF on the Certificates page. Want me to open that, or sort the invoice instead?"}`,
    `USER: "delete it"`,
    `-> {"step":"answer","text":"Just to be safe — delete which job? Deleting is permanent."}`,
    `USER: "what's the status of Priya's job?"`,
    `-> {"step":"read","tool":"search","args":{"kind":"customers","query":"Priya"}}`,
    `-> (nothing found) {"step":"answer","text":"I can't find a customer called Priya — want me to add her, or did you mean someone else?"}`,
    `USER: "mark the Cellon job paid and then complete it"`,
    `-> {"step":"read","tool":"search","args":{"kind":"jobs","query":"Cellon"}}`,
    `-> {"step":"action","tool":"mark_invoice_paid","args":{"jobId":"<id>"},"say":"I'll mark the Cellon job as paid.","continue":true,"openAfter":false}`,
    `-> {"step":"action","tool":"mark_complete","args":{"jobId":"<id>"},"say":"And mark it complete.","continue":false,"openAfter":false}`,
    "",
    "CONVERSATION (oldest first):",
    ...messages.slice(-8).map((m) => `${m.role.toUpperCase()}: ${m.text}`),
    "",
    observations.length
      ? "LOOKUPS DONE THIS TURN:\n" +
        observations.map((o, i) => `#${i + 1} ${o.tool}(${JSON.stringify(o.args)}) => ${JSON.stringify(o.result)}`).join("\n")
      : "No lookups yet this turn.",
    "",
    `ACCOUNT SNAPSHOT: ${JSON.stringify(summary)}`,
    attachments && attachments.length
      ? "\nATTACHED FILES (uploaded by the user this turn — to save one to a job/project, act on it by its path):\n" +
        attachments.map((a) => `- ${a.name} (${a.mime}, ${Math.round(a.size / 1024)}KB) path=${a.path}`).join("\n")
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

type AgentStep =
  | { kind: "read"; tool: string; args: Record<string, unknown> }
  | { kind: "intent"; intent: AssistantIntent };

function normalizeStep(p: Record<string, unknown>): AgentStep {
  const step = String(p.step ?? p.type ?? "");
  const args = (p.args && typeof p.args === "object" ? p.args : {}) as Record<string, unknown>;
  const tool = String(p.tool ?? "");

  if (step === "read" && READ_TOOLS.includes(tool)) return { kind: "read", tool, args };

  if (step === "navigate") {
    const path = String(p.path ?? "");
    if (validNavPath(path)) return { kind: "intent", intent: { type: "navigate", path, say: String(p.say ?? "Opening…") } };
    return { kind: "intent", intent: { type: "answer", text: typeof p.say === "string" ? p.say : "I can't open that page." } };
  }

  if (step === "action" && ACTION_TOOLS.includes(tool)) {
    return {
      kind: "intent",
      intent: { type: "action", tool, args, say: String(p.say ?? "I'll do that."), continue: p.continue === true, openAfter: p.openAfter === true },
    };
  }

  return { kind: "intent", intent: { type: "answer", text: typeof p.text === "string" ? p.text : "Sorry, I couldn't work that out — try rephrasing." } };
}

/** Project an array of typed rows to a slim, named subset and cap the count for the prompt. */
function slim(list: unknown, keys: string[], searchKeys: string[], q: string, cap = 8): Record<string, unknown>[] {
  const rows = (Array.isArray(list) ? list : []) as unknown as Record<string, unknown>[];
  const needle = q.trim().toLowerCase();
  return rows
    .filter((r) => !needle || searchKeys.some((k) => String(r[k] ?? "").toLowerCase().includes(needle)))
    .slice(0, cap)
    .map((r) => Object.fromEntries(keys.map((k) => [k, r[k]])));
}

/**
 * Run one non-mutating lookup as the signed-in user. Reads are scoped by RLS;
 * financial reads also respect view_financials. Always returns data or a friendly
 * `{ error }` — never throws raw text into the loop.
 */
async function runReadTool(
  ctx: AuthCtx,
  access: ReturnType<typeof deriveAccess>,
  tool: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  const q = str(args.query);
  const kind = str(args.kind);
  try {
    if (tool === "search") {
      switch (kind) {
        case "jobs":
          return slim(await listJobs(ctx), ["id", "customer", "status", "value", "address", "assignedName"], ["customer", "address"], q);
        case "customers":
          return slim(await listCustomers(ctx), ["key", "contactId", "name", "email", "phone", "jobCount"], ["name", "email", "phone"], q);
        case "projects":
          return slim(await listProjects(ctx), ["id", "name", "clientCompany", "status", "jobCount"], ["name", "clientCompany"], q);
        case "certificates":
          return slim(await listCertificates(ctx), ["id", "client", "type", "status", "outcome", "jobId"], ["client", "address"], q);
        case "staff":
          return slim(await listStaff(ctx), ["id", "name", "isSelf"], ["name"], q);
        case "invoices":
          if (!access.can("view_financials")) return { error: "You don't have permission to view invoices." };
          return slim(await listInvoices(ctx), ["id", "customer", "amount", "status", "date"], ["customer"], q);
        case "quotes":
          return slim(await listQuotes(ctx), ["id", "customer", "stage", "value", "invoiced"], ["customer"], q);
        case "documents": {
          // WEB-292 — find/target a document by name or its linked job/project.
          const rows = (await listDocuments(ctx)).map((d) => ({
            id: d.id,
            name: d.name,
            path: d.path,
            mime: d.mime,
            kind: d.kind,
            linkedTo: d.links.map((l) => `${l.type}:${l.name}`).join(", "),
          }));
          return slim(rows, ["id", "name", "path", "mime", "kind", "linkedTo"], ["name", "linkedTo"], q);
        }
        default:
          return { error: `Unknown search kind '${kind}'.` };
      }
    }
    if (tool === "get_record") {
      const id = str(args.id);
      if (!id) return { error: "Missing id." };
      switch (kind) {
        case "job":
          return (await getJob(id)) ?? { error: "Job not found." };
        case "invoice":
          if (!access.can("view_financials")) return { error: "You don't have permission to view invoices." };
          return (await getInvoice(ctx, id)) ?? { error: "Invoice not found." };
        case "quote":
          return (await getQuote(ctx, id)) ?? { error: "Quote not found." };
        case "customer":
          return (await getCustomer(ctx, id)) ?? { error: "Customer not found." };
        case "project":
          return (await getProject(id)) ?? { error: "Project not found." };
        default:
          return { error: `Unknown record kind '${kind}'.` };
      }
    }
    return { error: "Unknown lookup." };
  } catch (e) {
    console.error(`[runReadTool] ${tool}/${kind} failed:`, e instanceof Error ? e.message : e);
    return { error: "Couldn't look that up just now." };
  }
}

/**
 * Execute a confirmed assistant action. Re-checks auth and delegates to the same
 * server actions the tabs use, so RLS + the permission model bound every call.
 * Raw DB/provider text is never returned to the chat (WEB-157).
 */
export async function runAssistantTool(
  tool: string,
  args: Record<string, unknown>,
): Promise<{ ok: boolean; message: string; gotoPath?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, message: "Not signed in" };
  try {
    switch (tool) {
      case "create_invoice": {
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
      case "create_project": {
        const r = await createProject({
          name: str(args.name),
          clientCompany: str(args.clientCompany),
          siteAddress: str(args.siteAddress),
          description: str(args.description),
        });
        if (r.error || !r.id) return { ok: false, message: r.error || "Couldn't create the project." };
        return { ok: true, message: `Project "${str(args.name)}" created.`, gotoPath: `/dashboard/projects/${r.id}` };
      }
      case "add_customer": {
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
      case "send_invoice": {
        const jobId = str(args.jobId);
        if (!jobId) return { ok: false, message: "I need to know which invoice to send." };
        const r = await sendInvoice(jobId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Invoice sent to the customer.", gotoPath: `/dashboard/invoices/${jobId}` };
      }
      case "mark_invoice_paid": {
        const jobId = str(args.jobId);
        if (!jobId) return { ok: false, message: "I need to know which invoice to mark paid." };
        const r = await markInvoicePaid(jobId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Invoice marked as paid.", gotoPath: `/dashboard/invoices/${jobId}` };
      }
      case "send_quote": {
        const jobId = str(args.jobId);
        if (!jobId) return { ok: false, message: "I need to know which quote to send." };
        const r = await sendQuote(jobId);
        if (!r.ok || r.error) return { ok: false, message: r.error || "Couldn't send the quote." };
        return { ok: true, message: "Quote sent to the customer.", gotoPath: `/dashboard/quotes/${jobId}` };
      }
      case "reassign_job": {
        const jobId = str(args.jobId);
        const assigneeId = str(args.assigneeId);
        if (!jobId || !assigneeId) return { ok: false, message: "I need both the job and who to assign it to." };
        const r = await reassignJob(jobId, assigneeId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Job reassigned.", gotoPath: `/dashboard/jobs/${jobId}` };
      }
      case "update_project_status": {
        const id = str(args.id);
        const status = str(args.status) as ProjectStatus;
        const allowed: ProjectStatus[] = ["active", "on_hold", "completed", "archived"];
        if (!id || !allowed.includes(status)) return { ok: false, message: "I need the project and a valid status." };
        const r = await updateProjectStatus(id, status);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: `Project set to ${status.replace("_", " ")}.`, gotoPath: `/dashboard/projects/${id}` };
      }
      case "create_quote": {
        // Two-step: AI-draft the quote from the description, then save it (WEB-71/162).
        const draft = await generateQuoteDraft({
          name: str(args.name),
          phone: str(args.phone),
          email: str(args.email),
          address: str(args.address),
          description: str(args.description),
        });
        if (!draft.ok) return { ok: false, message: draft.error || "Couldn't draft the quote." };
        const r = await createQuote({ name: str(args.name), phone: str(args.phone), email: str(args.email), quote: draft.quote });
        if (r.error || !r.jobId) return { ok: false, message: r.error || "Couldn't save the quote." };
        return { ok: true, message: `Draft quote created${str(args.name) ? ` for ${str(args.name)}` : ""}.`, gotoPath: `/dashboard/quotes/${r.jobId}` };
      }
      case "mark_invoiced": {
        const jobId = str(args.jobId);
        if (!jobId) return { ok: false, message: "Which job should I mark invoiced?" };
        const r = await markInvoiced(jobId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Job marked as invoiced.", gotoPath: `/dashboard/jobs/${jobId}` };
      }
      case "mark_complete": {
        const jobId = str(args.jobId);
        if (!jobId) return { ok: false, message: "Which job should I mark complete?" };
        const r = await markComplete(jobId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Job marked complete.", gotoPath: `/dashboard/jobs/${jobId}` };
      }
      case "schedule_job": {
        const jobId = str(args.jobId);
        const scheduledAt = str(args.scheduledAt);
        if (!jobId || !scheduledAt) return { ok: false, message: "I need the job and a date/time to schedule it." };
        const r = await updateJobMeta(jobId, { scheduledAt });
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Job scheduled.", gotoPath: `/dashboard/jobs/${jobId}` };
      }
      case "reply_on_job": {
        const jobId = str(args.jobId);
        const body = str(args.body);
        if (!jobId || !body) return { ok: false, message: "I need the job thread and a message to send." };
        const r = await replyToJob(jobId, body);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Message sent on the job thread.", gotoPath: "/dashboard/inbox" };
      }
      case "pass_lead": {
        const jobId = str(args.jobId);
        const refereeEmail = str(args.refereeEmail);
        if (!jobId || !refereeEmail) return { ok: false, message: "I need the job and the electrician's email to pass the lead." };
        let rate = num(args.commissionRate) || 0.1;
        if (rate > 1) rate = rate / 100; // tolerate "10" meaning 10%
        const r = await passLead(jobId, refereeEmail, str(args.note), rate);
        if (!r.ok) return { ok: false, message: r.error };
        const who = r.kind === "assigned" ? r.referee_name : r.email;
        return { ok: true, message: `Lead passed to ${who}.`, gotoPath: "/dashboard/network" };
      }
      // ── WEB-226 — Jobs parity ──────────────────────────────────────────────
      case "edit_job": {
        const jobId = str(args.jobId);
        if (!jobId) return { ok: false, message: "Which job should I edit?" };
        const patch: {
          customerName?: string;
          customerPhone?: string;
          customerEmail?: string;
          customerAddress?: string;
          description?: string;
          value?: number;
        } = {};
        if (args.customerName !== undefined) patch.customerName = str(args.customerName);
        if (args.customerPhone !== undefined) patch.customerPhone = str(args.customerPhone);
        if (args.customerEmail !== undefined) patch.customerEmail = str(args.customerEmail);
        if (args.customerAddress !== undefined) patch.customerAddress = str(args.customerAddress);
        if (args.description !== undefined) patch.description = str(args.description);
        if (args.value !== undefined) patch.value = num(args.value);
        if (Object.keys(patch).length === 0) return { ok: false, message: "Tell me what to change on the job." };
        const r = await updateJobFields(jobId, patch);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Job updated.", gotoPath: `/dashboard/jobs/${jobId}` };
      }
      case "set_job_status": {
        const jobId = str(args.jobId);
        const status = str(args.status);
        if (!jobId || !status) return { ok: false, message: "I need the job and a status." };
        const r = await setJobStatus(jobId, status);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: `Status set to ${status}.`, gotoPath: `/dashboard/jobs/${jobId}` };
      }
      case "set_job_properties": {
        const jobId = str(args.jobId);
        if (!jobId) return { ok: false, message: "Which job's properties?" };
        const patch: { priority?: string | null; targetDate?: string | null; scheduledAt?: string | null; estimatedDuration?: number } = {};
        if (args.priority !== undefined) patch.priority = args.priority === null ? null : str(args.priority);
        if (args.targetDate !== undefined) patch.targetDate = args.targetDate === null ? null : str(args.targetDate);
        if (args.scheduledAt !== undefined) patch.scheduledAt = args.scheduledAt === null ? null : str(args.scheduledAt);
        if (args.estimatedDuration !== undefined) patch.estimatedDuration = num(args.estimatedDuration);
        if (Object.keys(patch).length === 0) return { ok: false, message: "Tell me which property to set." };
        const r = await updateJobMeta(jobId, patch);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Job properties updated.", gotoPath: `/dashboard/jobs/${jobId}` };
      }
      case "add_job_label":
      case "remove_job_label": {
        const jobId = str(args.jobId);
        const label = str(args.label).trim();
        if (!jobId || !label) return { ok: false, message: "I need the job and a label." };
        const job = await getJob(jobId);
        if (!job) return { ok: false, message: "Job not found." };
        const current = Array.isArray((job as { labels?: unknown[] }).labels)
          ? ((job as { labels: unknown[] }).labels.map(String))
          : [];
        const next =
          tool === "add_job_label"
            ? Array.from(new Set([...current, label]))
            : current.filter((l) => l.toLowerCase() !== label.toLowerCase());
        const r = await updateJobMeta(jobId, { labels: next });
        if (r.error) return { ok: false, message: r.error };
        return {
          ok: true,
          message: tool === "add_job_label" ? `Label "${label}" added.` : `Label "${label}" removed.`,
          gotoPath: `/dashboard/jobs/${jobId}`,
        };
      }
      case "create_job": {
        const r = await createEmptyJob();
        if (r.error || !r.jobId) return { ok: false, message: r.error || "Couldn't create the job." };
        return { ok: true, message: "New job created.", gotoPath: `/dashboard/jobs/${r.jobId}` };
      }
      case "duplicate_job": {
        const jobId = str(args.jobId);
        if (!jobId) return { ok: false, message: "Which job should I duplicate?" };
        const r = await duplicateJob(jobId);
        if (!r.jobId) return { ok: false, message: "Couldn't duplicate the job." };
        return { ok: true, message: "Job duplicated.", gotoPath: `/dashboard/jobs/${r.jobId}` };
      }
      case "delete_job": {
        const jobId = str(args.jobId);
        if (!jobId) return { ok: false, message: "Which job should I delete?" };
        const r = await deleteJob(jobId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Job deleted.", gotoPath: "/dashboard/jobs" };
      }
      case "relink_job_customer": {
        const jobId = str(args.jobId);
        const contactId = str(args.contactId);
        if (!jobId || !contactId) return { ok: false, message: "I need the job and the customer to link." };
        const r = await setJobContact(jobId, contactId, str(args.name));
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Customer relinked.", gotoPath: `/dashboard/jobs/${jobId}` };
      }
      case "link_cert_to_job": {
        const jobId = str(args.jobId);
        const certId = str(args.certId);
        if (!jobId || !certId) return { ok: false, message: "I need the job and the certificate." };
        const r = await linkCertToJob(jobId, certId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Certificate linked to the job.", gotoPath: `/dashboard/jobs/${jobId}` };
      }
      case "unlink_cert_from_job": {
        const jobId = str(args.jobId);
        const certId = str(args.certId);
        if (!jobId || !certId) return { ok: false, message: "I need the job and the certificate." };
        const r = await unlinkCertFromJob(jobId, certId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Certificate unlinked.", gotoPath: `/dashboard/jobs/${jobId}` };
      }
      case "add_job_note": {
        const jobId = str(args.jobId);
        const body = str(args.body);
        if (!jobId || !body) return { ok: false, message: "I need the job and a note." };
        const r = await addJobNote(jobId, body);
        if (!r.ok) return { ok: false, message: r.error || "Couldn't add the note." };
        return { ok: true, message: "Note added to the job.", gotoPath: `/dashboard/jobs/${jobId}` };
      }
      // ── WEB-227 — Projects parity ──────────────────────────────────────────
      case "edit_project": {
        const id = str(args.id);
        if (!id) return { ok: false, message: "Which project should I edit?" };
        const patch: Partial<{ name: string; clientCompany: string; contactId: string | null; siteAddress: string; description: string; startsOn: string | null; dueOn: string | null }> = {};
        if (args.name !== undefined) patch.name = str(args.name);
        if (args.clientCompany !== undefined) patch.clientCompany = str(args.clientCompany);
        if (args.siteAddress !== undefined) patch.siteAddress = str(args.siteAddress);
        if (args.description !== undefined) patch.description = str(args.description);
        if (args.contactId !== undefined) patch.contactId = args.contactId === null ? null : str(args.contactId);
        if (args.startsOn !== undefined) patch.startsOn = args.startsOn === null ? null : str(args.startsOn);
        if (args.dueOn !== undefined) patch.dueOn = args.dueOn === null ? null : str(args.dueOn);
        if (Object.keys(patch).length === 0) return { ok: false, message: "Tell me what to change on the project." };
        const r = await updateProject(id, patch);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Project updated.", gotoPath: `/dashboard/projects/${id}` };
      }
      case "delete_project": {
        const id = str(args.id);
        if (!id) return { ok: false, message: "Which project should I delete?" };
        const r = await deleteProject(id);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Project deleted.", gotoPath: "/dashboard/projects" };
      }
      case "add_project_member": {
        const projectId = str(args.projectId);
        if (!projectId) return { ok: false, message: "Which project?" };
        const r = await addProjectMember(projectId, {
          electricianId: args.electricianId ? str(args.electricianId) : undefined,
          externalName: str(args.name) || undefined,
          externalCompany: str(args.company) || undefined,
          externalTrade: str(args.trade) || undefined,
          externalEmail: str(args.email) || undefined,
          role: str(args.role) || undefined,
        });
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Member added to the project.", gotoPath: `/dashboard/projects/${projectId}` };
      }
      case "remove_project_member": {
        const projectId = str(args.projectId);
        const memberId = str(args.memberId);
        if (!projectId || !memberId) return { ok: false, message: "I need the project and the member." };
        const r = await removeProjectMember(projectId, memberId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Member removed.", gotoPath: `/dashboard/projects/${projectId}` };
      }
      case "link_job_to_project":
      case "unlink_job_from_project": {
        const projectId = str(args.projectId);
        const jobId = str(args.jobId);
        if (!projectId || !jobId) return { ok: false, message: "I need the project and the job." };
        const r =
          tool === "link_job_to_project"
            ? await linkJobToProject(projectId, jobId)
            : await unlinkJobFromProject(projectId, jobId);
        if (r.error) return { ok: false, message: r.error };
        return {
          ok: true,
          message: tool === "link_job_to_project" ? "Job linked to the project." : "Job unlinked from the project.",
          gotoPath: `/dashboard/projects/${projectId}`,
        };
      }
      case "link_cert_to_project":
      case "unlink_cert_from_project": {
        const projectId = str(args.projectId);
        const certId = str(args.certId);
        if (!projectId || !certId) return { ok: false, message: "I need the project and the certificate." };
        const r =
          tool === "link_cert_to_project"
            ? await linkCertToProject(projectId, certId)
            : await unlinkCertFromProject(projectId, certId);
        if (r.error) return { ok: false, message: r.error };
        return {
          ok: true,
          message: tool === "link_cert_to_project" ? "Certificate linked to the project." : "Certificate unlinked.",
          gotoPath: `/dashboard/projects/${projectId}`,
        };
      }
      case "add_snag": {
        const projectId = str(args.projectId);
        const title = str(args.title);
        if (!projectId || !title) return { ok: false, message: "I need the project and a snag title." };
        const r = await addSnag(projectId, { title, note: str(args.note) || undefined, location: str(args.location) || undefined });
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Snag added.", gotoPath: `/dashboard/projects/${projectId}` };
      }
      case "update_snag": {
        const projectId = str(args.projectId);
        const snagId = str(args.snagId);
        if (!projectId || !snagId) return { ok: false, message: "I need the project and the snag." };
        const patch: Partial<{ title: string; note: string; location: string; status: "open" | "fixed" }> = {};
        if (args.title !== undefined) patch.title = str(args.title);
        if (args.note !== undefined) patch.note = str(args.note);
        if (args.location !== undefined) patch.location = str(args.location);
        if (args.status !== undefined) {
          const s = str(args.status);
          if (s === "open" || s === "fixed") patch.status = s;
        }
        if (Object.keys(patch).length === 0) return { ok: false, message: "Tell me what to change on the snag." };
        const r = await updateSnag(projectId, snagId, patch);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Snag updated.", gotoPath: `/dashboard/projects/${projectId}` };
      }
      case "remove_snag": {
        const projectId = str(args.projectId);
        const snagId = str(args.snagId);
        if (!projectId || !snagId) return { ok: false, message: "I need the project and the snag." };
        const r = await removeSnag(projectId, snagId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Snag removed.", gotoPath: `/dashboard/projects/${projectId}` };
      }
      case "add_project_comment": {
        const projectId = str(args.projectId);
        const body = str(args.body);
        if (!projectId || !body) return { ok: false, message: "I need the project and a comment." };
        const r = await addProjectComment(projectId, body);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Comment added.", gotoPath: `/dashboard/projects/${projectId}` };
      }
      case "delete_project_comment": {
        const projectId = str(args.projectId);
        const id = str(args.id);
        if (!projectId || !id) return { ok: false, message: "I need the comment and its project." };
        const r = await deleteProjectComment(id, projectId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Comment deleted.", gotoPath: `/dashboard/projects/${projectId}` };
      }
      // ── WEB-228 — Customers parity ─────────────────────────────────────────
      case "update_customer": {
        const id = str(args.id);
        if (!id) return { ok: false, message: "Which customer should I update?" };
        const patch: Partial<{ name: string; phone: string; email: string; address: string; notes: string }> = {};
        if (args.name !== undefined) patch.name = str(args.name);
        if (args.phone !== undefined) patch.phone = str(args.phone);
        if (args.email !== undefined) patch.email = str(args.email);
        if (args.address !== undefined) patch.address = str(args.address);
        if (args.notes !== undefined) patch.notes = str(args.notes);
        if (Object.keys(patch).length === 0) return { ok: false, message: "Tell me what to change on the customer." };
        const r = await updateContactFields(id, patch);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Customer updated.", gotoPath: `/dashboard/customers/c:${id}` };
      }
      case "delete_customer": {
        const id = str(args.id);
        if (!id) return { ok: false, message: "Which customer should I delete?" };
        const r = await deleteContact(id);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Customer deleted.", gotoPath: "/dashboard/customers" };
      }
      case "merge_customers": {
        const primaryId = str(args.primaryId);
        const dupId = str(args.dupId);
        if (!primaryId || !dupId) return { ok: false, message: "I need the primary customer and the duplicate to merge in." };
        const r = await mergeContacts(primaryId, dupId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Customers merged.", gotoPath: `/dashboard/customers/c:${primaryId}` };
      }
      // ── WEB-229 — Quotes / Invoices / Certificates / Tests parity ──────────
      case "edit_invoice": {
        const jobId = str(args.jobId);
        const name = str(args.name);
        const lineItems = asLines(args.lineItems);
        if (!jobId) return { ok: false, message: "Which invoice should I edit?" };
        if (!name || lineItems.length === 0) return { ok: false, message: "I need the customer name and the line items to re-save the invoice." };
        const r = await updateInvoiceDraft(jobId, {
          name,
          phone: str(args.phone),
          email: str(args.email),
          address: str(args.address),
          lineItems,
          taxRate: num(args.taxRate),
          invoiceNumber: str(args.invoiceNumber) || undefined,
          issuedDate: str(args.issuedDate) || undefined,
          dueDate: str(args.dueDate) || undefined,
          footerNote: str(args.footerNote) || undefined,
          sectionHeading: str(args.sectionHeading) || undefined,
        });
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Invoice updated.", gotoPath: `/dashboard/invoices/${jobId}` };
      }
      case "set_certificate_status": {
        const id = str(args.id);
        const status = str(args.status);
        if (!id || (status !== "in_progress" && status !== "completed"))
          return { ok: false, message: "I need the certificate and a status (in_progress or completed)." };
        const r = await setCertificateStatus(id, status as CertStatus);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: `Certificate set to ${status.replace("_", " ")}.`, gotoPath: `/dashboard/certificates/${id}` };
      }
      case "rename_cert_template": {
        const id = str(args.id);
        const name = str(args.name);
        if (!id || !name) return { ok: false, message: "I need the template and a new name." };
        const r = await renameBlueprint(id, name);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Template renamed.", gotoPath: "/dashboard/certificates/templates" };
      }
      case "delete_cert_template": {
        const id = str(args.id);
        if (!id) return { ok: false, message: "Which template should I delete?" };
        const r = await deleteBlueprint(id);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Template deleted.", gotoPath: "/dashboard/certificates/templates" };
      }
      // ── WEB-230 — Inbox / Email parity ─────────────────────────────────────
      case "send_email":
      case "reply_email": {
        const to = str(args.to);
        const subject = str(args.subject);
        const body = str(args.body);
        if (!to || !subject || !body) return { ok: false, message: "I need a recipient, subject and message." };
        const r = await sendGmail({
          to,
          subject,
          body,
          threadId: str(args.threadId) || undefined,
          inReplyTo: str(args.inReplyTo) || undefined,
          references: str(args.references) || undefined,
        });
        if (!r.ok) return { ok: false, message: "Couldn't send the email — check the Gmail connection." };
        return { ok: true, message: tool === "reply_email" ? "Reply sent." : "Email sent.", gotoPath: "/dashboard/inbox" };
      }
      case "modify_email": {
        const ids = Array.isArray(args.ids)
          ? args.ids.map(str).filter(Boolean)
          : args.messageId
            ? [str(args.messageId)]
            : args.id
              ? [str(args.id)]
              : [];
        const action = str(args.action);
        const allowed: GmailAction[] = ["read", "unread", "archive", "trash", "star", "unstar"];
        if (!ids.length || !allowed.includes(action as GmailAction))
          return { ok: false, message: "I need the email(s) and a valid action." };
        const r = await modifyGmail(ids, action as GmailAction);
        if (!r.ok) return { ok: false, message: "Couldn't update the email(s)." };
        return { ok: true, message: `Email ${action === "trash" ? "moved to trash" : action}.`, gotoPath: "/dashboard/inbox" };
      }
      case "mark_thread_read": {
        const jobId = str(args.jobId);
        if (!jobId) return { ok: false, message: "Which thread should I mark read?" };
        const r = await markThreadRead(jobId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Thread marked read.", gotoPath: "/dashboard/inbox" };
      }
      case "mark_all_read": {
        const r = await markAllRead();
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Inbox marked read.", gotoPath: "/dashboard/inbox" };
      }
      case "link_email_to_job": {
        const jobId = str(args.jobId);
        const messageId = str(args.messageId);
        if (!jobId || !messageId) return { ok: false, message: "I need the email and the job to link it to." };
        const r = await linkEmailToJob({
          jobId,
          messageId,
          threadId: str(args.threadId) || undefined,
          fromEmail: str(args.fromEmail) || undefined,
          subject: str(args.subject) || undefined,
          snippet: str(args.snippet) || undefined,
        });
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Email linked to the job.", gotoPath: `/dashboard/jobs/${jobId}` };
      }
      case "create_job_from_email": {
        const messageId = str(args.messageId);
        if (!messageId) return { ok: false, message: "I need the email to create a job from." };
        const created = await createEmptyJob();
        if (created.error || !created.jobId) return { ok: false, message: created.error || "Couldn't create the job." };
        const link = await linkEmailToJob({
          jobId: created.jobId,
          messageId,
          threadId: str(args.threadId) || undefined,
          fromEmail: str(args.fromEmail) || undefined,
          subject: str(args.subject) || undefined,
          snippet: str(args.snippet) || undefined,
        });
        return {
          ok: true,
          message: link.error ? "Job created (couldn't auto-link the email)." : "Job created from the email.",
          gotoPath: `/dashboard/jobs/${created.jobId}`,
        };
      }
      // ── WEB-231 — Templates parity ─────────────────────────────────────────
      case "create_template":
      case "update_template": {
        const input: TemplateInput = {
          name: str(args.name),
          jobSummary: str(args.jobSummary),
          estimatedDuration: num(args.estimatedDuration),
          labels: Array.isArray(args.labels) ? args.labels.map(str) : [],
          notes: str(args.notes),
        };
        if (!input.name) return { ok: false, message: "Give the template a name." };
        if (tool === "update_template") {
          const id = str(args.id);
          if (!id) return { ok: false, message: "Which template should I update?" };
          const r = await updateTemplate(id, input);
          if (r.error) return { ok: false, message: r.error };
          return { ok: true, message: "Template updated.", gotoPath: "/dashboard/templates" };
        }
        const r = await createTemplate(input);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: `Template "${input.name}" created.`, gotoPath: "/dashboard/templates" };
      }
      case "delete_template": {
        const id = str(args.id);
        if (!id) return { ok: false, message: "Which template should I delete?" };
        const r = await deleteTemplate(id);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Template deleted.", gotoPath: "/dashboard/templates" };
      }
      case "create_job_from_template": {
        const id = str(args.templateId) || str(args.id);
        if (!id) return { ok: false, message: "Which template should I create a job from?" };
        const r = await createJobFromTemplate(id);
        if (!r.jobId) return { ok: false, message: "Couldn't create a job from that template." };
        return { ok: true, message: "Job created from the template.", gotoPath: `/dashboard/jobs/${r.jobId}` };
      }
      case "attach_document": {
        // WEB-231 — save a file the user uploaded this turn (WEB-291) to a record.
        const path = str(args.path);
        const name = str(args.name);
        if (!path || !name) return { ok: false, message: "Upload a file first, then tell me where to attach it." };
        const jobId = str(args.jobId) || null;
        const projectId = str(args.projectId) || null;
        const r = await addDocument({
          name,
          path,
          size: num(args.size),
          mime: str(args.mime) || "application/octet-stream",
          jobId,
          projectId,
          kind: str(args.kind) || null,
        });
        if (r.error) return { ok: false, message: r.error };
        const gotoPath = jobId
          ? `/dashboard/jobs/${jobId}`
          : projectId
            ? `/dashboard/projects/${projectId}`
            : "/dashboard/documents";
        return { ok: true, message: "File attached.", gotoPath };
      }
      case "delete_document": {
        const id = str(args.id);
        const path = str(args.path);
        if (!id || !path) return { ok: false, message: "Find the document first (search kind:documents), then I can delete it." };
        const r = await deleteDocument(id, path);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Document deleted.", gotoPath: "/dashboard/documents" };
      }
      // ── WEB-232 — Team / Admin / Business settings parity ──────────────────
      case "invite_staff": {
        const email = str(args.email);
        const role = str(args.role) === "admin" ? "admin" : "employee";
        if (!email) return { ok: false, message: "I need an email address to invite." };
        const r = await inviteStaff(email, role);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: `Invite sent to ${email} as ${role}.`, gotoPath: "/dashboard/team" };
      }
      case "cancel_staff_invite": {
        const inviteId = str(args.inviteId);
        if (!inviteId) return { ok: false, message: "Which invite should I cancel?" };
        const r = await cancelStaffInvite(inviteId);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Invite cancelled.", gotoPath: "/dashboard/team" };
      }
      case "set_staff_role": {
        const staffId = str(args.staffId);
        const role = str(args.role);
        if (!staffId || (role !== "admin" && role !== "employee"))
          return { ok: false, message: "I need the staff member and a role (admin or employee)." };
        const r = await setStaffRole(staffId, role);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: `Role set to ${role}.`, gotoPath: "/dashboard/team" };
      }
      case "set_staff_permission": {
        const staffId = str(args.staffId);
        const key = str(args.key) as StaffCapability;
        const value = args.value === true || str(args.value) === "true";
        if (!staffId || !key) return { ok: false, message: "I need the staff member and the permission." };
        const r = await setStaffPermission(staffId, key, value);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: `Permission ${key} ${value ? "granted" : "removed"}.`, gotoPath: "/dashboard/team" };
      }
      case "edit_company_profile": {
        // WEB-412 — company-based profile fields. Split a contact/full name if the
        // model passes one instead of explicit first/last.
        const rawName = str(args.contact_name ?? args.contactName ?? args.name);
        const nameParts = rawName.trim().split(/\s+/).filter(Boolean);
        const r = await updateProfile({
          business_name: str(args.business_name ?? args.businessName ?? args.company_name ?? args.companyName),
          company_email: str(args.company_email ?? args.companyEmail ?? args.email),
          company_number: str(args.company_number ?? args.companyNumber),
          based_city: str(args.based_city ?? args.basedCity),
          operating_city: str(args.operating_city ?? args.operatingCity ?? args.service_area ?? args.serviceArea),
          first_name: str(args.first_name ?? args.firstName ?? nameParts[0]),
          last_name: str(args.last_name ?? args.lastName ?? (nameParts.length > 1 ? nameParts.slice(1).join(" ") : "")),
          phone: str(args.phone),
        });
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Company profile updated.", gotoPath: "/dashboard/settings" };
      }
      case "edit_invoice_branding": {
        const r = await updateBranding({
          invoice_brand_color: str(args.invoice_brand_color ?? args.brandColor),
          invoice_secondary_color: str(args.invoice_secondary_color ?? args.secondaryColor),
          invoice_button_text: str(args.invoice_button_text ?? args.buttonText),
        });
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Invoice branding updated.", gotoPath: "/dashboard/settings" };
      }
      case "disconnect_integration": {
        const provider = str(args.provider);
        if (provider !== "freeagent" && provider !== "xero" && provider !== "quickbooks")
          return { ok: false, message: "I need a valid integration (freeagent, xero or quickbooks)." };
        const r = await disconnectIntegration(provider);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: `${provider} disconnected.`, gotoPath: "/dashboard/integrations" };
      }
      case "cancel_referral": {
        const id = str(args.id);
        if (!id) return { ok: false, message: "Which referral should I cancel?" };
        const r = await cancelReferral(id);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Referral cancelled.", gotoPath: "/dashboard/network" };
      }
      case "request_payout": {
        const r = await requestPayout();
        if (!r.ok) {
          const msg =
            r.error === "connect_not_ready"
              ? "Your payout account isn't ready yet — finish bank setup first."
              : r.error === "below_minimum"
                ? "That's below the minimum payout amount."
                : r.error === "no_eligible_balance"
                  ? "There's no eligible balance to pay out right now."
                  : "Couldn't request the payout just now.";
          return { ok: false, message: msg };
        }
        return { ok: true, message: `Payout requested — £${(r.transferredPence / 100).toFixed(2)} on its way.`, gotoPath: "/dashboard/money" };
      }
      // ── WEB-293 — partial-update (patch) tools ─────────────────────────────
      case "patch_quote": {
        const jobId = str(args.jobId);
        const patch = (args.patch && typeof args.patch === "object" ? args.patch : {}) as Record<string, unknown>;
        if (!jobId || Object.keys(patch).length === 0) return { ok: false, message: "I need the quote and what to change on it." };
        const r = await patchOfficialQuote(jobId, patch);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "Quote updated.", gotoPath: `/dashboard/quotes/${jobId}` };
      }
      case "patch_ai_training": {
        const patch = {
          hourlyRate: args.hourlyRate !== undefined ? num(args.hourlyRate) : undefined,
          outOfHoursRate: args.outOfHoursRate !== undefined ? num(args.outOfHoursRate) : undefined,
          weekendRate: args.weekendRate !== undefined ? num(args.weekendRate) : undefined,
          serviceArea: args.serviceArea !== undefined ? str(args.serviceArea) : undefined,
          vatRegistered:
            args.vatRegistered !== undefined ? args.vatRegistered === true || str(args.vatRegistered) === "true" : undefined,
          customInstructions: args.customInstructions !== undefined ? str(args.customInstructions) : undefined,
          pricingAdjustment: args.pricingAdjustment !== undefined ? num(args.pricingAdjustment) : undefined,
          preferredSupplier: args.preferredSupplier !== undefined ? str(args.preferredSupplier) : undefined,
        };
        if (Object.values(patch).every((v) => v === undefined)) return { ok: false, message: "Tell me which AI-training field to change." };
        const r = await patchAiTraining(patch);
        if (r.error) return { ok: false, message: r.error };
        return { ok: true, message: "AI training updated.", gotoPath: "/dashboard/ai-training" };
      }
      default:
        return { ok: false, message: `I don't know how to do that yet.` };
    }
  } catch (e) {
    // Never echo a raw thrown/DB error into the chat (WEB-157) — log it, reply friendly.
    console.error(`[runAssistantTool] ${tool} threw:`, e instanceof Error ? e.message : e);
    return { ok: false, message: "That didn't go through — please try again." };
  }
}

// Voice is real-time in-browser transcription (Web Speech API) in AssistantChat
// — no audio is uploaded, so the old transcribeAudio server action was removed.

/**
 * A short, human title summarising a conversation, for the history switcher
 * (WEB-168). Generated once after the first exchange of a new thread. Best-effort:
 * any failure (overload / quota / parse) returns ok:false and the caller keeps the
 * first-message placeholder — a title is never worth surfacing an error for.
 */
export async function generateChatTitle(messages: ChatMsg[]): Promise<{ ok: boolean; title?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false };
  const convo = messages
    .slice(0, 6)
    .map((m) => `${m.role.toUpperCase()}: ${m.text}`)
    .join("\n")
    .slice(0, 1500);
  if (!convo.trim()) return { ok: false };
  try {
    const prompt = [
      "Write a SHORT title (3–5 words, max ~40 characters) summarising what this chat is about, for a conversation-history list.",
      "Plain and specific — e.g. 'Invoice for Jane Doe', 'Overdue payments', 'New Co-op refit'. No surrounding quotes, no trailing punctuation, no emoji.",
      'Reply with EXACTLY one JSON object: {"title":"..."}',
      "",
      "CONVERSATION:",
      convo,
    ].join("\n");
    const parsed = await callGeminiJSON({ prompt });
    let title = String(parsed.title ?? "")
      .replace(/^["'\s]+|["'\s]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!title) return { ok: false };
    if (title.length > 48) title = `${title.slice(0, 47).trimEnd()}…`;
    return { ok: true, title };
  } catch {
    return { ok: false };
  }
}
