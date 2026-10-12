import type { GmailMsg } from "@/app/dashboard/inbox/gmail-actions";

/**
 * Reading an email thread into a job (app/dashboard/inbox/job-from-email.ts): the plain
 * text the AI reads, its prompt, the checks its answer goes through, and which of the
 * customer's attachments are kept on the job. Pure, so it's testable on its own.
 */

export type EmailJobDetails = {
  title: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  description: string;
  urgency: "routine" | "soon" | "urgent";
};

/** Email attachments worth keeping on the job, and how many. */
const KEEP_MIME = /^(image\/(jpeg|png|heic|heif|webp|gif)|application\/pdf)$/i;
export const MAX_FILES = 6;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** Smaller images are signature logos and icons, not photos of the job. */
const MIN_IMAGE_BYTES = 20 * 1024;

const one = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
/** "Jane Doe <jane@x.com>" → "jane@x.com". */
export const addressOf = (from: string) => (from.match(/<([^>]+)>/)?.[1] ?? from).trim().toLowerCase();

/** "Re: Fwd: New consumer unit" → "New consumer unit". */
export function cleanSubject(s: string): string {
  return s.replace(/^\s*((re|fw|fwd)\s*:\s*)+/i, "").trim();
}

/** A message as plain text, without the quoted earlier messages a reply carries. */
export function emailText(m: Pick<GmailMsg, "body" | "bodyHtml" | "snippet">): string {
  let t = m.body?.trim()
    ? m.body
    : (m.bodyHtml ?? "")
        .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|div|li|tr|h\d)>/gi, "\n")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&");
  if (!t.trim()) t = m.snippet ?? "";
  const quoted = t.search(/\n[ \t]*On [^\n]{4,200}wrote:[ \t]*\n/);
  if (quoted > 0) t = t.slice(0, quoted);
  return t
    .split("\n")
    .filter((l) => !l.trimStart().startsWith(">"))
    .map((l) => l.replace(/[ \t]+/g, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 3000);
}

/** The thread for the AI, oldest first. Past ~12k characters it keeps the first
 *  message (usually the request) and the latest ones. */
export function threadText(msgs: Pick<GmailMsg, "from" | "date" | "subject" | "body" | "bodyHtml" | "snippet">[]): string {
  const text = msgs
    .map((m) => `From: ${m.from}\nDate: ${m.date}\nSubject: ${m.subject}\n\n${emailText(m)}`)
    .join("\n\n---\n\n");
  return text.length > 12_000 ? `${text.slice(0, 4_000)}\n\n[…]\n\n${text.slice(-8_000)}` : text;
}

export function emailJobPrompt(fromName: string, fromEmail: string, text: string): string {
  return `You're reading an email conversation a UK electrician has received. Turn it into a job record.
Use only what the emails say. Never invent a name, phone number or address: leave a field empty if it isn't there.
The customer is the person who sent the enquiry: ${fromName || "(no name)"} <${fromEmail || "unknown"}>.

Return JSON only, in this shape:
{
  "title": "the work itself in 2–6 words, e.g. 'Rewire 3-bed semi', 'Fault find, tripping RCD', 'EICR for a rental flat'. Not the email subject, no customer name.",
  "customer_name": "the customer's full name as they sign off, else as their From name",
  "phone": "the customer's phone number exactly as written, else empty",
  "email": "a different email address the customer asks to be contacted on, else empty",
  "address": "the full address where the work is (street, town, postcode), else empty",
  "description": "what they want done in 1–3 short plain sentences: the work or the problem, and any useful detail (property, access, timing, what's already been tried). Start with what they want, e.g. 'Wants…'. No greetings or sign-offs.",
  "urgency": "urgent if there's danger or no power (burning smell, sparking, a tripped main that won't reset), soon if they ask for this week or ASAP, else routine"
}

The emails, oldest first:
---
${text}`;
}

/** The job from the email alone — sender, subject and preview — used when the AI can't read it. */
export function detailsFromEmail(e: { fromName: string; fromEmail: string; subject: string; snippet: string }): EmailJobDetails {
  return {
    title: cleanSubject(e.subject).slice(0, 80) || "Job from email",
    name: one(e.fromName, 120),
    phone: "",
    email: isEmail(e.fromEmail) ? e.fromEmail : "",
    address: "",
    description: one(e.snippet, 1200),
    urgency: "routine",
  };
}

/** The AI's answer, checked: trimmed and capped, a phone that looks like one, an email
 *  that is one, a known urgency — anything else falls back to the email's own details. */
export function checkDetails(raw: Record<string, unknown>, fallback: EmailJobDetails): EmailJobDetails {
  const phone = one(raw.phone, 24);
  const email = one(raw.email, 120).toLowerCase();
  const urgency = one(raw.urgency, 10).toLowerCase();
  return {
    title: one(raw.title, 80) || fallback.title,
    name: one(raw.customer_name, 120) || fallback.name,
    phone: /^[+(\d][\d\s()+-]{6,22}$/.test(phone) && (phone.match(/\d/g)?.length ?? 0) >= 7 ? phone : "",
    email: isEmail(email) ? email : fallback.email,
    address: one(raw.address, 200),
    description: one(raw.description, 1200) || fallback.description,
    urgency: urgency === "urgent" || urgency === "soon" ? urgency : "routine",
  };
}

/** The customer's photos and PDFs in the thread, to save onto the job. */
export function filesToKeep(
  msgs: Pick<GmailMsg, "id" | "from" | "attachments">[],
  customerEmail: string,
): { messageId: string; attachmentId: string; filename: string; mimeType: string }[] {
  const who = customerEmail.trim().toLowerCase();
  if (!who) return [];
  return msgs
    .filter((m) => addressOf(m.from) === who)
    .flatMap((m) => (m.attachments ?? []).map((a) => ({ messageId: m.id, ...a })))
    .filter(
      (a) =>
        KEEP_MIME.test(a.mimeType) &&
        a.size <= MAX_FILE_BYTES &&
        (!a.mimeType.toLowerCase().startsWith("image/") || a.size >= MIN_IMAGE_BYTES),
    )
    .slice(0, MAX_FILES)
    .map(({ messageId, attachmentId, filename, mimeType }) => ({ messageId, attachmentId, filename, mimeType }));
}
