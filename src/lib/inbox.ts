import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";
import { resolveCustomerName } from "@/lib/job-customer";
import { splitNotes } from "@/lib/notes";

/**
 * Inbox data layer (WEB-97). Two streams surface here:
 *  • messages — the unified comms spine (`messages` table): inbound customer
 *    emails (via SPT-442 Gmail capture) + electrician replies, with read/unread.
 *  • notes — staff job-notes written on jobs (stored in the quote JSONB), shown
 *    so the inbox has triage content even before email capture is live.
 * Both link back to their job. Timestamps are formatted server-side (fixed tz)
 * so the client component never reformats — no hydration drift.
 */

export type InboxMessage = {
  id: string;
  jobId: string | null;
  customer: string;
  senderType: string;
  body: string;
  read: boolean;
  createdAtLabel: string;
};

export type InboxNote = {
  jobId: string;
  customer: string;
  notes: string[];
  createdAtLabel: string;
};

export type Inbox = {
  messages: InboxMessage[];
  notes: InboxNote[];
  unreadCount: number;
};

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

export async function getInbox(ctx: AuthCtx): Promise<Inbox> {
  const supabase = await createClient();
  const uid = ctx.userId;

  const [msgRes, jobsRes] = await Promise.all([
    supabase
      .from("messages")
      .select("id, job_id, sender_type, body, read, created_at")
      .eq("electrician_id", uid)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("jobs")
      .select("id, customer_name, quote, official_quote, created_at")
      .or(`electrician_id.eq.${uid},assigned_to.eq.${uid}`)
      .order("created_at", { ascending: false })
      .limit(80),
  ]);

  const jobs = (jobsRes.data ?? []) as JobLite[];
  const customerById = new Map(jobs.map((j) => [j.id, resolveCustomerName(j, "Unnamed job")]));

  const messages: InboxMessage[] = (
    (msgRes.data ?? []) as {
      id: string;
      job_id: string | null;
      sender_type: string | null;
      body: string | null;
      read: boolean | null;
      created_at: string | null;
    }[]
  ).map((m) => ({
    id: m.id,
    jobId: m.job_id,
    customer: (m.job_id ? customerById.get(m.job_id) : null) || "Customer",
    senderType: m.sender_type ?? "customer",
    body: m.body ?? "",
    read: Boolean(m.read),
    createdAtLabel: label(m.created_at),
  }));

  const notes: InboxNote[] = jobs
    .map((j) => {
      const active = j.official_quote ?? j.quote;
      return {
        jobId: j.id,
        customer: resolveCustomerName(j, "Unnamed job"),
        notes: splitNotes(active?.notes),
        createdAtLabel: label(j.created_at),
      };
    })
    .filter((n) => n.notes.length > 0)
    .slice(0, 30);

  const unreadCount = messages.filter((m) => !m.read).length;
  return { messages, notes, unreadCount };
}
