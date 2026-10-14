"use server";

import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getInbox } from "@/lib/inbox";
import { listGmail } from "@/app/dashboard/inbox/gmail-actions";

/** Where an item came from — its icon in the panel. */
export type NotificationKind = "email" | "note" | "assigned" | "comment" | "paid" | "parts" | "message" | "other";

export type NotificationItem = {
  key: string;
  kind: NotificationKind;
  title: string;
  preview: string;
  when: string;
  /** Epoch ms, newest first. */
  ts: number;
  href: string;
  /** The notifications row behind it, marked read when it's opened. */
  notificationId?: string;
};

const WHEN = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" });
const TIME = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/London" });

/** "14:05" today, "Yesterday", else "3 Oct" — formatted here so the panel never reformats. */
function whenLabel(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return "";
  const day = (t: number) => WHEN.format(new Date(t));
  const now = Date.now();
  if (day(ts) === day(now)) return TIME.format(new Date(ts));
  if (day(ts) === day(now - 86_400_000)) return "Yesterday";
  return day(ts);
}

/** "Jane Doe <jane@x.com>" → "Jane Doe" (or the address when there's no name). */
function senderName(from: string): string {
  const name = from.replace(/<[^>]*>/, "").replace(/"/g, "").trim();
  return name || from.replace(/[<>]/g, "").trim() || "Email";
}

const one = (s: unknown) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");

/**
 * The notifications panel's Account tab — the same things the bell counts (founder,
 * 9 Oct 2026: the badge said 9+ and the panel showed nothing):
 *   • unread emails (Gmail), one row per conversation, opening it in the Inbox;
 *   • unread alerts (the `notifications` table, WEB-268): job notes and replies, a job
 *     assigned to you, project comments, an invoice paid;
 *   • job conversations with unread messages.
 * Newest first. Each part is read on its own, so one failing doesn't empty the rest.
 * Signed out (the demo) it's empty.
 */
export async function getNotificationsFeed(): Promise<NotificationItem[]> {
  const { ctx } = await getAuthContext();
  if (!ctx) return [];
  const [emails, alerts, threads] = await Promise.all([
    emailItems().catch(() => []),
    alertItems(ctx.userId).catch(() => []),
    threadItems().catch(() => []),
  ]);
  return [...emails, ...alerts, ...threads].sort((a, b) => b.ts - a.ts).slice(0, 40);

  async function threadItems(): Promise<NotificationItem[]> {
    const inbox = await getInbox(ctx!);
    return inbox.threads
      .filter((t) => t.unreadCount > 0)
      .slice(0, 20)
      .map((t) => {
        const key = `job:${t.jobId}`;
        return {
          key,
          kind: "message" as const,
          title: t.customer,
          preview: t.preview,
          when: whenLabel(t.lastTs),
          ts: t.lastTs,
          href: `/dashboard/inbox?open=${encodeURIComponent(key)}`,
        };
      });
  }
}

async function emailItems(): Promise<NotificationItem[]> {
  const r = await listGmail();
  if (!r.ok) return [];
  const byThread = new Map<string, { from: string; subject: string; snippet: string; ts: number }>();
  for (const m of r.messages ?? []) {
    if (!m.unread) continue;
    const ts = Date.parse(m.date) || 0;
    const cur = byThread.get(m.threadId);
    if (!cur || ts > cur.ts) byThread.set(m.threadId, { from: m.from, subject: m.subject, snippet: m.snippet, ts });
  }
  return [...byThread.entries()].map(([threadId, m]) => {
    const key = `mail:${threadId}`;
    const subject = one(m.subject);
    const snippet = one(m.snippet);
    return {
      key,
      kind: "email" as const,
      title: senderName(m.from),
      preview: subject && snippet ? `${subject} — ${snippet}` : subject || snippet,
      when: whenLabel(m.ts),
      ts: m.ts,
      href: `/dashboard/inbox?open=${encodeURIComponent(key)}`,
    };
  });
}

async function alertItems(userId: string): Promise<NotificationItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("recipient_id", userId)
    .is("read_at", null)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error || !data) return [];
  const rows = data as Record<string, unknown>[];

  // Name each alert after its job's customer or its project.
  const ids = (k: string) => [...new Set(rows.map((r) => r[k]).filter((v): v is string => typeof v === "string" && v.length > 0))];
  const jobIds = ids("job_id");
  const projectIds = ids("project_id");
  const [jobsRes, projectsRes] = await Promise.all([
    jobIds.length ? supabase.from("jobs").select("id, customer_name").in("id", jobIds) : Promise.resolve({ data: [] }),
    projectIds.length ? supabase.from("projects").select("id, name").in("id", projectIds) : Promise.resolve({ data: [] }),
  ]);
  const jobName = new Map(((jobsRes.data ?? []) as { id: string; customer_name: string | null }[]).map((j) => [j.id, one(j.customer_name)]));
  const projectName = new Map(((projectsRes.data ?? []) as { id: string; name: string | null }[]).map((p) => [p.id, one(p.name)]));

  return rows.map((r) => {
    const id = String(r.id ?? "");
    const type = one(r.type);
    const jobId = typeof r.job_id === "string" ? r.job_id : null;
    const projectId = typeof r.project_id === "string" ? r.project_id : null;
    const body = one(r.body);
    const ts = Date.parse(String(r.created_at ?? "")) || 0;
    const job = jobId ? jobName.get(jobId) || "A job" : "";
    const project = projectId ? projectName.get(projectId) || "A project" : "";

    let kind: NotificationKind = "other";
    let title = job || project || "TradePals";
    let preview = body;
    let href = jobId ? `/dashboard/jobs/${jobId}` : projectId ? `/dashboard/projects/${projectId}` : "/dashboard/inbox";
    if (type === "job_note" || type === "reply") {
      kind = "note";
      preview = body ? `Note: ${body}` : "New note";
      if (jobId) href = `/dashboard/inbox?open=${encodeURIComponent(`job:${jobId}`)}`;
    } else if (type === "job_assigned") {
      kind = "assigned";
      preview = "Assigned to you";
    } else if (type === "project_comment") {
      kind = "comment";
      title = project || title;
      preview = body ? `Comment: ${body}` : "New comment";
      if (projectId) href = `/dashboard/inbox?open=${encodeURIComponent(`project:${projectId}`)}`;
    } else if (type === "invoice_paid") {
      kind = "paid";
      preview = body || "Invoice paid";
    } else if (type === "branch_order") {
      // The branch's counter tapped Got it / Ready / Part missing on this job's parts order.
      kind = "parts";
      preview = body || "Your parts order has moved on";
    } else if (!preview) {
      preview = type ? type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : "Notification";
    }
    return { key: `n:${id}`, kind, title, preview, when: whenLabel(ts), ts, href, notificationId: id || undefined };
  });
}

/** Opening one alert from the panel marks just that one read (the Inbox clears the rest). */
export async function markNotificationRead(id: string): Promise<void> {
  const { ctx } = await getAuthContext();
  if (!ctx || !id) return;
  const supabase = await createClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("recipient_id", ctx.userId)
    .is("read_at", null);
}
