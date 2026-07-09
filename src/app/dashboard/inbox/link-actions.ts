"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { listJobs, listStaff, type StaffLite } from "@/lib/jobs";
import { resolveCustomerName } from "@/lib/job-customer";

/** Owner's jobs as {id, label} for the Inbox "Link to job" picker (WEB-190). */
export async function listLinkableJobs(): Promise<{ id: string; label: string }[]> {
  const { ctx } = await getAuthContext();
  if (!ctx) return [];
  const jobs = await listJobs(ctx);
  return jobs.map((j) => ({ id: j.id, label: j.customer || j.address || "Job" }));
}

/** Assignable staff for the "create job from email" flow (WEB-190) — [] if not an admin. */
export async function listAssignableStaff(): Promise<StaffLite[]> {
  const { ctx } = await getAuthContext();
  if (!ctx) return [];
  return listStaff(ctx);
}

/**
 * Insert one email → job/contact association into `email_links` (WEB-190 / WEB-257).
 * A NULL `jobId` records an orphan that still needs linking; a set `jobId` surfaces
 * the email on that job's record. Idempotent — a duplicate (unique message per
 * account) is treated as success. Returns an error string only on a real failure.
 */
async function insertEmailLink(
  supabase: Awaited<ReturnType<typeof createClient>>,
  electricianId: string,
  row: {
    jobId: string | null;
    contactId?: string | null;
    messageId: string;
    threadId?: string | null;
    fromEmail?: string | null;
    subject?: string | null;
    snippet?: string | null;
  },
): Promise<string | null> {
  const { error } = await supabase.from("email_links").insert({
    electrician_id: electricianId,
    job_id: row.jobId,
    contact_id: row.contactId ?? null,
    provider: "gmail",
    message_id: row.messageId,
    thread_id: row.threadId ?? null,
    from_email: row.fromEmail ?? null,
    subject: row.subject ?? null,
    snippet: row.snippet ?? null,
  });
  if (error && error.code !== "23505") return error.message;
  return null;
}

/** Link an inbound email to a job; it then shows on that job's record (WEB-190). */
export async function linkEmailToJob(input: {
  jobId: string;
  messageId: string;
  threadId?: string;
  fromEmail?: string;
  subject?: string;
  snippet?: string;
}): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!input.jobId || !input.messageId) return { error: "Missing email or job" };

  const supabase = await createClient();
  const err = await insertEmailLink(supabase, ctx.userId, {
    jobId: input.jobId,
    messageId: input.messageId,
    threadId: input.threadId ?? null,
    fromEmail: input.fromEmail ?? null,
    subject: input.subject ?? null,
    snippet: input.snippet ?? null,
  });
  if (err) return { error: "Couldn't link the email — please try again." };
  revalidatePath(`/dashboard/jobs/${input.jobId}`);
  return { error: null };
}

// ── Auto-link + orphan recovery (WEB-257) ────────────────────────────────────

/** One inbound email a thread is represented by, for auto-link resolution. */
export type InboundEmail = {
  messageId: string;
  threadId: string;
  fromEmail: string;
  subject?: string;
  snippet?: string;
};

/** Per-thread link status the Inbox badges each email row with (WEB-257). */
export type EmailLinkState = {
  threadId: string;
  state: "linked" | "needs_linking" | "none";
  jobId?: string;
  jobLabel?: string;
};

/** Work stages that mean a job is closed — so it isn't an auto-link target. */
const CLOSED_STATUSES = ["completed", "paid", "cancelled"];

type LabelJob = {
  id: string;
  customer_name: string | null;
  quote: { customer_name?: string | null } | null;
  official_quote: { customer_name?: string | null } | null;
};
const jobLabel = (j: LabelJob): string => resolveCustomerName(j, "Job");

/**
 * Auto-detect on inbound (WEB-257): match each email's sender → a `contacts` row →
 * that contact's single OPEN job, and persist the association in `email_links` so
 * the email attaches to the job automatically (no manual "Link to job" step). When
 * the sender is a known contact but can't be pinned to exactly one open job, the
 * thread is reported as `needs_linking` for the Inbox recovery queue + bulk-link.
 *
 * Runs web-side on inbox load rather than in the (deployed, out-of-repo) Gmail
 * capture edge function — Gmail is live-fetched, so "on inbound" == when we read
 * the mailbox. All work is scoped to the signed-in electrician by RLS. Best-effort:
 * a write failure on one thread never blocks the rest.
 */
export async function syncInboundEmailLinks(emails: InboundEmail[]): Promise<EmailLinkState[]> {
  const { ctx } = await getAuthContext();
  if (!ctx) return [];
  const uid = ctx.userId;
  const supabase = await createClient();

  // De-dupe by thread (the client already sends one representative per thread).
  const byThread = new Map<string, InboundEmail>();
  for (const e of emails) {
    if (e.threadId && e.messageId && !byThread.has(e.threadId)) byThread.set(e.threadId, e);
  }
  const items = [...byThread.values()];
  if (items.length === 0) return [];

  const messageIds = items.map((e) => e.messageId);
  const threadIds = items.map((e) => e.threadId);

  // 1) Threads that already carry a link (by message OR thread) → keep as-is.
  const { data: existing } = await supabase
    .from("email_links")
    .select("job_id, message_id, thread_id")
    .not("job_id", "is", null)
    .or(`message_id.in.(${messageIds.join(",")}),thread_id.in.(${threadIds.join(",")})`);
  const linkedThreadJob = new Map<string, string>();
  for (const r of (existing ?? []) as { job_id: string | null; thread_id: string | null }[]) {
    if (r.thread_id && r.job_id) linkedThreadJob.set(r.thread_id, r.job_id);
  }

  // 2) Sender → contact (electrician's own, active, with an email on file).
  const { data: contacts } = await supabase
    .from("contacts")
    .select("id, email")
    .eq("archived", false)
    .not("email", "is", null);
  const contactByEmail = new Map<string, string>();
  for (const c of (contacts ?? []) as { id: string; email: string | null }[]) {
    if (c.email) contactByEmail.set(c.email.trim().toLowerCase(), c.id);
  }

  // Resolve which unlinked threads map to a known contact.
  const pending = items.filter((e) => !linkedThreadJob.has(e.threadId));
  const contactOf = new Map<string, string>(); // threadId → contactId
  for (const e of pending) {
    const cid = contactByEmail.get((e.fromEmail || "").trim().toLowerCase());
    if (cid) contactOf.set(e.threadId, cid);
  }

  // 3) Open jobs for the matched contacts (one batched query).
  const matchedContactIds = [...new Set([...contactOf.values()])];
  const openJobsByContact = new Map<string, LabelJob[]>();
  if (matchedContactIds.length) {
    const { data: jobs } = await supabase
      .from("jobs")
      .select("id, contact_id, customer_name, quote, official_quote, work_status, archived")
      .in("contact_id", matchedContactIds)
      .eq("archived", false)
      .not("work_status", "in", `(${CLOSED_STATUSES.join(",")})`);
    for (const j of (jobs ?? []) as (LabelJob & { contact_id: string | null })[]) {
      if (!j.contact_id) continue;
      const arr = openJobsByContact.get(j.contact_id) ?? [];
      arr.push(j);
      openJobsByContact.set(j.contact_id, arr);
    }
  }

  // 4) Resolve each thread + auto-link the unambiguous ones.
  const states: EmailLinkState[] = [];
  const labelCache = new Map<string, string>(); // jobId → label

  for (const e of items) {
    // Already linked (pre-existing).
    const pre = linkedThreadJob.get(e.threadId);
    if (pre) {
      states.push({ threadId: e.threadId, state: "linked", jobId: pre });
      continue;
    }
    const cid = contactOf.get(e.threadId);
    if (!cid) {
      states.push({ threadId: e.threadId, state: "none" });
      continue;
    }
    const openJobs = openJobsByContact.get(cid) ?? [];
    if (openJobs.length === 1) {
      const job = openJobs[0];
      const err = await insertEmailLink(supabase, uid, {
        jobId: job.id,
        contactId: cid,
        messageId: e.messageId,
        threadId: e.threadId,
        fromEmail: e.fromEmail,
        subject: e.subject ?? null,
        snippet: e.snippet ?? null,
      });
      if (!err) {
        labelCache.set(job.id, jobLabel(job));
        revalidatePath(`/dashboard/jobs/${job.id}`);
        states.push({ threadId: e.threadId, state: "linked", jobId: job.id, jobLabel: jobLabel(job) });
        continue;
      }
      // Write failed — fall through to needs_linking so it stays recoverable.
    }
    // Known customer, but 0 or >1 open jobs (or a failed write): needs manual linking.
    states.push({ threadId: e.threadId, state: "needs_linking" });
  }

  // 5) Backfill labels for pre-existing links (auto-linked ones already have theirs).
  const needLabel = [...new Set(states.filter((s) => s.state === "linked" && !s.jobLabel && s.jobId).map((s) => s.jobId!))];
  if (needLabel.length) {
    const { data: labelRows } = await supabase
      .from("jobs")
      .select("id, customer_name, quote, official_quote")
      .in("id", needLabel);
    for (const j of (labelRows ?? []) as LabelJob[]) labelCache.set(j.id, jobLabel(j));
    for (const s of states) if (s.state === "linked" && s.jobId && !s.jobLabel) s.jobLabel = labelCache.get(s.jobId);
  }

  return states;
}

/**
 * Bulk-link a batch of orphaned emails to one job (WEB-257) — the recovery action
 * behind the Inbox "Needs linking" queue. Reuses `email_links`; idempotent per email.
 */
export async function bulkLinkEmailsToJob(
  emails: InboundEmail[],
  jobId: string,
): Promise<{ linked: number; error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { linked: 0, error: "Not signed in" };
  if (!jobId || emails.length === 0) return { linked: 0, error: "Nothing to link" };
  const supabase = await createClient();

  // Carry the job's contact through to the link rows when it has one.
  const { data: job } = await supabase.from("jobs").select("contact_id").eq("id", jobId).maybeSingle();
  const contactId = (job?.contact_id as string | null) ?? null;

  let linked = 0;
  for (const e of emails) {
    if (!e.messageId) continue;
    const err = await insertEmailLink(supabase, ctx.userId, {
      jobId,
      contactId,
      messageId: e.messageId,
      threadId: e.threadId ?? null,
      fromEmail: e.fromEmail ?? null,
      subject: e.subject ?? null,
      snippet: e.snippet ?? null,
    });
    if (!err) linked++;
  }
  revalidatePath(`/dashboard/jobs/${jobId}`);
  return { linked, error: linked === 0 ? "Couldn't link the emails — please try again." : null };
}
