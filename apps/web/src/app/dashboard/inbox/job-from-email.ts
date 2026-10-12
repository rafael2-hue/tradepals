"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { callGeminiJSON } from "@/lib/gemini";
import { rateLimit } from "@/lib/rate-limit";
import {
  MAX_FILE_BYTES,
  checkDetails,
  detailsFromEmail,
  emailJobPrompt,
  filesToKeep,
  isEmail,
  threadText,
  type EmailJobDetails,
} from "@/lib/email-job";
import { createQuote } from "@/app/dashboard/quotes/actions";
import { addDocument } from "@/app/dashboard/documents/actions";
import { getGmailAttachment, getGmailThread, type GmailMsg } from "./gmail-actions";
import { linkEmailToJob } from "./link-actions";

/**
 * Email → job in one tap (founder, 12 Oct 2026: the old "New job from email" form is
 * replaced). The AI reads the whole Gmail thread and pulls out the customer, their
 * phone, the address, a short title, what they want done and how urgent it is
 * (lib/email-job); the job is created with that, the email is linked to it, and the
 * customer's photos and PDFs are saved onto the job. The electrician lands on the job
 * page, where every field is editable — that page is the check. If the thread or the AI
 * can't be read, the job is still made from the email's sender, subject and preview.
 */

export type EmailForJob = {
  messageId: string;
  threadId: string | null;
  /** The customer's (latest inbound) message, as the Inbox shows it — the fallback. */
  fromName: string;
  fromEmail: string;
  subject: string;
  snippet: string;
};

async function readEmail(email: EmailForJob, msgs: GmailMsg[]): Promise<EmailJobDetails> {
  const fallback = detailsFromEmail(email);
  const text = msgs.length
    ? threadText(msgs)
    : `From: ${email.fromName} <${email.fromEmail}>\nSubject: ${email.subject}\n\n${email.snippet}`;
  if (!text.trim()) return fallback;
  try {
    return checkDetails(await callGeminiJSON({ prompt: emailJobPrompt(email.fromName, email.fromEmail, text) }), fallback);
  } catch (e) {
    console.error("[createJobFromEmail] AI read failed:", e instanceof Error ? e.message : e);
    return fallback;
  }
}

/** The customer's photos and PDFs from the thread, saved onto the job (best effort). Returns how many. */
async function keepFiles(msgs: GmailMsg[], customerEmail: string, ownerId: string, jobId: string): Promise<number> {
  const picks = filesToKeep(msgs, customerEmail);
  if (!picks.length) return 0;
  const supabase = await createClient();
  const saved = await Promise.all(
    picks.map(async (f, i) => {
      try {
        const got = await getGmailAttachment(f.messageId, f.attachmentId);
        if (!got.ok || !got.data) return false;
        const bytes = Buffer.from(got.data.replace(/-/g, "+").replace(/_/g, "/"), "base64");
        if (!bytes.length || bytes.length > MAX_FILE_BYTES) return false;
        const safe = f.filename.replace(/[^\w.\-]+/g, "_").slice(-80) || `file-${i + 1}`;
        const path = `${ownerId}/jobs/${jobId}/${Date.now()}-${i + 1}-${safe}`;
        const { error } = await supabase.storage
          .from("documents")
          .upload(path, bytes, { upsert: false, contentType: f.mimeType });
        if (error) return false;
        const doc = await addDocument({
          name: f.filename || safe,
          path,
          size: bytes.length,
          mime: f.mimeType,
          jobId,
          kind: f.mimeType.toLowerCase().startsWith("image/") ? "image" : "document",
        });
        return !doc.error;
      } catch {
        return false;
      }
    }),
  );
  return saved.filter(Boolean).length;
}

export async function createJobFromEmail(
  input: EmailForJob,
): Promise<{ ok: true; jobId: string; files: number } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "You're not signed in." };
  if (!deriveAccess(ctx).can("create_quotes")) return { ok: false, error: "You don't have permission to create jobs." };
  if (!input?.messageId) return { ok: false, error: "Open an email first." };
  const gate = rateLimit(`email-job:${ctx.userId}`, 30, 10 * 60 * 1000);
  if (!gate.ok) return { ok: false, error: "That's a lot of jobs in a short time. Try again in a few minutes." };

  const fromEmail = input.fromEmail.trim().toLowerCase();
  const email: EmailForJob = {
    messageId: input.messageId,
    threadId: input.threadId || null,
    fromName: input.fromName.trim().slice(0, 120),
    fromEmail: isEmail(fromEmail) ? fromEmail : "",
    subject: input.subject.trim().slice(0, 300),
    snippet: input.snippet.slice(0, 2000),
  };

  // The whole conversation, so details from later replies (the address, a phone number) count too.
  const thread = email.threadId ? await getGmailThread(email.threadId).catch(() => null) : null;
  const msgs = thread?.ok ? (thread.messages ?? []) : [];
  const found = await readEmail(email, msgs);

  const created = await createQuote({
    name: found.name,
    phone: found.phone,
    email: found.email,
    quote: {
      customer_name: found.name,
      customer_address: found.address,
      customer_description: found.description,
      job_summary: found.title,
      line_items: [],
      total_estimate_low: 0,
      total_estimate_high: 0,
      notes: "",
      urgency: found.urgency,
      timestamp: new Date().toISOString(),
    },
  });
  if (created.error || !created.jobId) return { ok: false, error: created.error || "Couldn't create the job. Try again." };
  const jobId = created.jobId;

  await linkEmailToJob({
    jobId,
    messageId: email.messageId,
    threadId: email.threadId ?? undefined,
    fromEmail: email.fromEmail,
    subject: email.subject,
    snippet: email.snippet.slice(0, 500),
  });
  const supabase = await createClient();
  await supabase.rpc("append_job_event", {
    p_job_id: jobId,
    p_type: "lead_created",
    p_title: "Created from an email",
  });

  const files = await keepFiles(msgs, email.fromEmail, ctx.userId, jobId);

  revalidatePath("/dashboard/inbox");
  revalidatePath(`/dashboard/jobs/${jobId}`);
  return { ok: true, jobId, files };
}
