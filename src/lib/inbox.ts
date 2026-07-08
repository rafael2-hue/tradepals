import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";
import { resolveCustomerName } from "@/lib/job-customer";
import { splitNotes } from "@/lib/notes";
import { INBOX_JOB_PAGE, INBOX_MAX_JOBS } from "@/lib/inbox-window";

/**
 * Inbox data layer (WEB-97 / WEB-164). The inbox is the owner's single pane for
 * every conversation, grouped into one thread per job. Each thread interleaves:
 *  • messages — the comms spine (`messages` table): inbound customer emails (via
 *    SPT-442 Gmail capture) + electrician replies, with read/unread.
 *  • notes — staff job-notes (stored in the quote JSONB), surfaced in the same
 *    timeline so there's triage content even before email capture is live.
 * Project comments + real email read/reply land here later (WEB-164 subtasks).
 * Timestamps are formatted server-side (fixed tz) so the client never reformats —
 * no hydration drift; `ts` (epoch ms) is for ordering only.
 */

/**
 * Where an item came from — shown as a per-item tag + icon so the owner can tell
 * the streams apart at a glance (WEB-164, founder). `message` is the generic comms
 * spine; once email capture attributes a provider it refines to `gmail`/`outlook`
 * (WEB-171), and `project` comments land via WEB-172. Blue stays money-only — sources
 * are distinguished by a small icon + a muted accent, never blue.
 */
export type InboxSource = "note" | "message" | "gmail" | "outlook" | "project";

export type InboxEntry = {
  kind: "message" | "note";
  source: InboxSource;
  id: string;
  senderType?: string; // messages only: 'electrician' | 'customer'
  body: string;
  read?: boolean; // messages only
  createdAtLabel: string;
  ts: number;
  author?: { name: string }; // authored notes only (WEB-196) — legacy notes have none
};

export type InboxThread = {
  jobId: string;
  customer: string;
  preview: string;
  lastLabel: string;
  lastSource: InboxSource; // source of the most recent item — the at-a-glance tag
  lastTs: number;
  unreadCount: number;
  entries: InboxEntry[]; // chronological (oldest → newest)
};

export type Inbox = {
  threads: InboxThread[];
  unreadCount: number;
  hasMore: boolean; // true when older job threads exist beyond the current window (WEB-331)
};

// Windowing constants live in a client-safe module (WEB-331) so the client view can
// import them without pulling in the Supabase server client; re-export for callers.
export { INBOX_JOB_PAGE, INBOX_MAX_JOBS } from "@/lib/inbox-window";

const TIME_FMT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Europe/London",
});

function label(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : TIME_FMT.format(d);
}

type JobLite = {
  id: string;
  customer_name: string | null;
  quote: { customer_name?: string | null; notes?: string | null } | null;
  official_quote: { customer_name?: string | null; notes?: string | null } | null;
  created_at: string | null;
};

export async function getInbox(ctx: AuthCtx, opts?: { jobLimit?: number }): Promise<Inbox> {
  const supabase = await createClient();
  const uid = ctx.userId;

  // Job window (WEB-331) — paged so older threads stay reachable. Clamp to the
  // supported range; fetch one extra row to detect whether more pages exist.
  const jobLimit = Math.min(Math.max(opts?.jobLimit ?? INBOX_JOB_PAGE, INBOX_JOB_PAGE), INBOX_MAX_JOBS);

  const jobsRes = await supabase
    .from("jobs")
    .select("id, customer_name, quote, official_quote, created_at")
    .or(`electrician_id.eq.${uid},assigned_to.eq.${uid}`)
    .order("created_at", { ascending: false })
    .limit(jobLimit + 1);

  const allJobs = (jobsRes.data ?? []) as JobLite[];
  const hasMore = allJobs.length > jobLimit;
  const jobs = hasMore ? allJobs.slice(0, jobLimit) : allJobs;
  const jobIds = jobs.map((j) => j.id);
  const customerById = new Map(jobs.map((j) => [j.id, resolveCustomerName(j, "Unnamed job")]));

  const ms = (n: string | null) => {
    const t = n ? Date.parse(n) : NaN;
    return Number.isNaN(t) ? 0 : t;
  };

  // Messages (customer emails on these jobs — WEB-267: keyed by job, not author, so
  // the assignee sees them too) + authored notes (WEB-196) + staff names.
  type MsgRow = { id: string; job_id: string | null; sender_type: string | null; body: string | null; read: boolean | null; created_at: string | null };
  type NoteRow = { id: string; job_id: string; author_id: string | null; body: string; created_at: string | null };
  let msgRows: MsgRow[] = [];
  let authoredNotes: NoteRow[] = [];
  const staffName = new Map<string, string>();
  if (jobIds.length) {
    const [msgRes, notesRes, staffRes] = await Promise.all([
      supabase
        .from("messages")
        .select("id, job_id, sender_type, body, read, created_at")
        .in("job_id", jobIds)
        .order("created_at", { ascending: false })
        // Scale with the job window (WEB-331) so a busy thread's older captured
        // emails aren't dropped by a tiny global cap; bounded to stay lightweight.
        .limit(Math.min(jobLimit * 50, 4000)),
      supabase
        .from("job_notes")
        .select("id, job_id, author_id, body, created_at")
        .in("job_id", jobIds)
        .order("created_at", { ascending: true }),
      supabase.rpc("list_account_staff"),
    ]);
    msgRows = (msgRes.data ?? []) as MsgRow[];
    authoredNotes = (notesRes.data ?? []) as NoteRow[];
    for (const s of (staffRes.data ?? []) as { id: string; contact_name: string }[]) staffName.set(s.id, s.contact_name);
  }

  // Group every message + note under its job into one thread.
  const byJob = new Map<string, InboxThread>();
  const thread = (jobId: string): InboxThread => {
    let t = byJob.get(jobId);
    if (!t) {
      t = { jobId, customer: customerById.get(jobId) || "Customer", preview: "", lastLabel: "", lastSource: "message", lastTs: 0, unreadCount: 0, entries: [] };
      byJob.set(jobId, t);
    }
    return t;
  };

  for (const m of msgRows) {
    if (!m.job_id) continue;
    const t = thread(m.job_id);
    t.entries.push({
      kind: "message",
      source: "message",
      id: m.id,
      senderType: m.sender_type ?? "customer",
      body: m.body ?? "",
      read: Boolean(m.read),
      createdAtLabel: label(m.created_at),
      ts: ms(m.created_at),
    });
    if (!m.read) t.unreadCount++;
  }

  for (const j of jobs) {
    const active = j.official_quote ?? j.quote;
    const notes = splitNotes(active?.notes);
    if (!notes.length) continue;
    const t = thread(j.id);
    notes.forEach((n, i) =>
      t.entries.push({ kind: "note", source: "note", id: `note:${j.id}:${i}`, body: n, createdAtLabel: label(j.created_at), ts: ms(j.created_at) }),
    );
  }

  // Authored notes (WEB-196) — carry the writer + their own timestamp.
  for (const n of authoredNotes) {
    const t = thread(n.job_id);
    const name = n.author_id === uid ? "You" : n.author_id ? staffName.get(n.author_id) ?? "Teammate" : "Unknown";
    t.entries.push({
      kind: "note",
      source: "note",
      id: `jn:${n.id}`,
      body: n.body,
      createdAtLabel: label(n.created_at),
      ts: ms(n.created_at),
      author: { name },
    });
  }

  const threads = [...byJob.values()]
    .map((t) => {
      t.entries.sort((a, b) => a.ts - b.ts);
      const last = t.entries[t.entries.length - 1];
      t.lastTs = last?.ts ?? 0;
      t.lastLabel = last?.createdAtLabel ?? "";
      t.lastSource = last?.source ?? "message";
      t.preview = last?.body ?? "";
      return t;
    })
    .sort((a, b) => b.lastTs - a.lastTs);

  const unreadCount = threads.reduce((s, t) => s + t.unreadCount, 0);
  return { threads, unreadCount, hasMore };
}
