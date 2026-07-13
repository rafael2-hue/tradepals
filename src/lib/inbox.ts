import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";
import { resolveCustomerName } from "@/lib/job-customer";
import { splitNotes } from "@/lib/notes";
import {
  INBOX_PAGE,
  INBOX_MAX_THREADS,
  INBOX_ACTIVITY_SCAN,
  INBOX_JOBS_SCAN,
  INBOX_ENTRY_CAP,
} from "@/lib/inbox-window";

/**
 * Inbox data layer (WEB-97 / WEB-164 / WEB-414). The inbox is the owner's single
 * pane for every conversation, grouped into one thread per job. Each thread
 * interleaves:
 *  • messages — the comms spine (`messages` table): inbound customer emails (via
 *    SPT-442 Gmail capture) + electrician replies, with read/unread.
 *  • notes — staff job-notes: the authored `job_notes` table (WEB-196) plus legacy
 *    notes stored in the quote JSONB, surfaced in the same timeline.
 * Project comments + real email read/reply land here later (WEB-164 subtasks).
 * Timestamps are formatted server-side (fixed tz) so the client never reformats —
 * no hydration drift; `ts` (epoch ms) is for ordering only.
 *
 * Pagination (WEB-414). A busy firm gets 50–200 emails + notes a day, so we never
 * load the whole history: threads are ordered by ACTIVITY and paged by a date
 * cursor. `getInbox` runs in two bounded phases —
 *   A) rank threads by their most-recent activity, scanning only the newest rows of
 *      each RLS-scoped stream (`messages`, `job_notes`, `jobs`' quote-JSONB notes);
 *   B) load the full message/note entries for just the visible page of threads.
 * `before` (epoch ms) walks the cursor backwards a page at a time ("Load older");
 * `query` runs the message/note search SERVER-SIDE so it spans every page, not just
 * the loaded window.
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
  hasMore: boolean; // older threads exist beyond the current cursor (WEB-414)
  nextCursor: number | null; // pass back as ?before=<n> to reveal the next page
};

// Pagination constants live in a client-safe module (WEB-414) so the client view can
// import them without pulling in the Supabase server client; re-export for callers.
export {
  INBOX_PAGE,
  INBOX_MAX_THREADS,
  INBOX_ACTIVITY_SCAN,
  INBOX_JOBS_SCAN,
  INBOX_ENTRY_CAP,
} from "@/lib/inbox-window";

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

function toMs(n: string | null): number {
  const t = n ? Date.parse(n) : NaN;
  return Number.isNaN(t) ? 0 : t;
}

// Escape LIKE wildcards so a user typing `%` / `_` searches literally (WEB-414).
function likeArg(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

type JobLite = {
  id: string;
  customer_name: string | null;
  quote: { customer_name?: string | null; notes?: string | null } | null;
  official_quote: { customer_name?: string | null; notes?: string | null } | null;
  created_at: string | null;
};

type MsgRow = {
  id: string;
  job_id: string | null;
  sender_type: string | null;
  body: string | null;
  read: boolean | null;
  created_at: string | null;
};
type NoteRow = { id: string; job_id: string; author_id: string | null; body: string; created_at: string | null };

export async function getInbox(
  ctx: AuthCtx,
  opts?: { before?: number | null; query?: string },
): Promise<Inbox> {
  const supabase = await createClient();
  const uid = ctx.userId;

  const q = (opts?.query ?? "").trim();
  const searching = q.length > 0;
  const qLower = q.toLowerCase();
  // A search spans all pages, so it ignores the "load older" cursor.
  const before = !searching && opts?.before && Number.isFinite(opts.before) ? opts.before! : null;

  // ── Phase A — rank job-threads by ACTIVITY (WEB-414) ─────────────────────────
  // Every stream is RLS-scoped to this user (owner / assignee / account-admin), so
  // each can be ordered by recency directly — no need to enumerate job ids. We pull
  // only the newest INBOX_ACTIVITY_SCAN rows (two columns) per stream: enough to rank
  // the reachable window without ever loading the whole table.
  let msgActQ = supabase.from("messages").select("job_id, created_at");
  if (searching) msgActQ = msgActQ.ilike("body", likeArg(q));
  msgActQ = msgActQ.order("created_at", { ascending: false }).limit(INBOX_ACTIVITY_SCAN);

  let noteActQ = supabase.from("job_notes").select("job_id, created_at");
  if (searching) noteActQ = noteActQ.ilike("body", likeArg(q));
  noteActQ = noteActQ.order("created_at", { ascending: false }).limit(INBOX_ACTIVITY_SCAN);

  // Jobs carry the customer name we render + legacy notes in the quote JSONB (dated at
  // the job's created_at). One bounded scan serves activity discovery AND rendering.
  const jobScanQ = supabase
    .from("jobs")
    .select("id, customer_name, quote, official_quote, created_at")
    .or(`electrician_id.eq.${uid},assigned_to.eq.${uid}`)
    .order("created_at", { ascending: false })
    .limit(INBOX_JOBS_SCAN);

  const [msgActRes, noteActRes, jobScanRes] = await Promise.all([msgActQ, noteActQ, jobScanQ]);

  const msgAct = (msgActRes.data ?? []) as { job_id: string | null; created_at: string | null }[];
  const noteAct = (noteActRes.data ?? []) as { job_id: string; created_at: string | null }[];
  const jobScan = (jobScanRes.data ?? []) as JobLite[];

  // Per-job most-recent activity timestamp.
  const activity = new Map<string, number>();
  const bump = (jobId: string | null | undefined, ts: number) => {
    if (!jobId || !ts) return;
    const cur = activity.get(jobId) ?? 0;
    if (ts > cur) activity.set(jobId, ts);
  };
  for (const m of msgAct) bump(m.job_id, toMs(m.created_at));
  for (const n of noteAct) bump(n.job_id, toMs(n.created_at));
  for (const j of jobScan) {
    const active = j.official_quote ?? j.quote;
    const notes = splitNotes(active?.notes);
    if (!notes.length) continue;
    if (searching) {
      const nameHit = (j.customer_name ?? "").toLowerCase().includes(qLower);
      const noteHit = notes.some((t) => t.toLowerCase().includes(qLower));
      if (!nameHit && !noteHit) continue;
    }
    bump(j.id, toMs(j.created_at));
  }
  // In search mode a job can match by customer name alone (no matching note/message);
  // surface those threads too, ordered by the job's own timestamp.
  if (searching) {
    for (const j of jobScan) {
      if (activity.has(j.id)) continue;
      if ((j.customer_name ?? "").toLowerCase().includes(qLower)) bump(j.id, toMs(j.created_at));
    }
  }

  const ranked = [...activity.entries()].sort((a, b) => b[1] - a[1]); // [jobId, lastTs] desc

  // Cursor → how deep to render. `before` renders every thread newer than the cursor
  // (the accumulated "load older" depth, so a router.refresh keeps it); no cursor
  // renders the first page; a search renders all matches up to the ceiling.
  let renderCount: number;
  if (searching) {
    renderCount = Math.min(ranked.length, INBOX_MAX_THREADS);
  } else if (before != null) {
    const atOrAfter = ranked.filter(([, ts]) => ts >= before).length;
    renderCount = Math.min(Math.max(atOrAfter, INBOX_PAGE), INBOX_MAX_THREADS, ranked.length);
  } else {
    renderCount = Math.min(INBOX_PAGE, ranked.length);
  }

  const capped = renderCount >= INBOX_MAX_THREADS;
  const hasMore = !searching && !capped && ranked.length > renderCount;
  // The cursor for the NEXT "load older" — one page deeper than what we render now.
  const nextCursor = hasMore ? ranked[Math.min(renderCount + INBOX_PAGE, ranked.length) - 1][1] : null;

  const pageIds = ranked.slice(0, renderCount).map(([id]) => id);
  if (pageIds.length === 0) return { threads: [], unreadCount: 0, hasMore: false, nextCursor: null };

  // ── Phase B — load full entries for just the visible page of threads ─────────
  // Newest-first + capped so one chatty thread can't starve the page; entries are
  // re-sorted chronologically per thread below.
  const [msgRes, notesRes, staffRes] = await Promise.all([
    supabase
      .from("messages")
      .select("id, job_id, sender_type, body, read, created_at")
      .in("job_id", pageIds)
      .order("created_at", { ascending: false })
      .limit(INBOX_ENTRY_CAP),
    supabase
      .from("job_notes")
      .select("id, job_id, author_id, body, created_at")
      .in("job_id", pageIds)
      .order("created_at", { ascending: false })
      .limit(INBOX_ENTRY_CAP),
    supabase.rpc("list_account_staff"),
  ]);

  const msgRows = (msgRes.data ?? []) as MsgRow[];
  const authoredNotes = (notesRes.data ?? []) as NoteRow[];
  const staffName = new Map<string, string>();
  for (const s of (staffRes.data ?? []) as { id: string; contact_name: string }[]) staffName.set(s.id, s.contact_name);

  // Customer names + legacy JSONB notes: reuse the Phase-A scan; fetch only the
  // page jobs it missed (older jobs surfaced purely by a recent message/note).
  const jobById = new Map<string, JobLite>(jobScan.map((j) => [j.id, j]));
  const missing = pageIds.filter((id) => !jobById.has(id));
  if (missing.length) {
    const { data } = await supabase
      .from("jobs")
      .select("id, customer_name, quote, official_quote, created_at")
      .in("id", missing);
    for (const j of (data ?? []) as JobLite[]) jobById.set(j.id, j);
  }
  const pageJobs = pageIds.map((id) => jobById.get(id)).filter((j): j is JobLite => Boolean(j));
  const customerById = new Map(pageJobs.map((j) => [j.id, resolveCustomerName(j, "Unnamed job")]));

  // Group every message + note under its job into one thread.
  const byJob = new Map<string, InboxThread>();
  const thread = (jobId: string): InboxThread => {
    let t = byJob.get(jobId);
    if (!t) {
      t = {
        jobId,
        customer: customerById.get(jobId) || "Customer",
        preview: "",
        lastLabel: "",
        lastSource: "message",
        lastTs: 0,
        unreadCount: 0,
        entries: [],
      };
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
      ts: toMs(m.created_at),
    });
    if (!m.read) t.unreadCount++;
  }

  // Legacy notes stored in the quote JSONB (dated at the job's created_at).
  for (const j of pageJobs) {
    const active = j.official_quote ?? j.quote;
    const notes = splitNotes(active?.notes);
    if (!notes.length) continue;
    const t = thread(j.id);
    notes.forEach((n, i) =>
      t.entries.push({
        kind: "note",
        source: "note",
        id: `note:${j.id}:${i}`,
        body: n,
        createdAtLabel: label(j.created_at),
        ts: toMs(j.created_at),
      }),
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
      ts: toMs(n.created_at),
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
  return { threads, unreadCount, hasMore, nextCursor };
}
