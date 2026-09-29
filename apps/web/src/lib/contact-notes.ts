import { createClient } from "@/lib/supabase/server";
import type { AuthoredNote } from "@/lib/job-notes";
import type { JobEvent } from "@/lib/jobs-types";

/**
 * Customer (contact) Notes + Activity (WEB-243) — mirrors the jobs pattern
 * (job_notes / job_events). Notes capture who + when; events are the
 * who-touched-it-when timeline. Both account-scoped by RLS.
 */
const WHEN = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Europe/London",
});
function fmtWhen(iso: string | null): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "" : WHEN.format(new Date(t));
}

export async function getContactNotes(contactId: string, selfId: string): Promise<AuthoredNote[]> {
  const supabase = await createClient();
  const [{ data }, staffRes] = await Promise.all([
    supabase.from("contact_notes").select("id, author_id, body, created_at").eq("contact_id", contactId).order("created_at", { ascending: true }),
    supabase.rpc("list_account_staff"),
  ]);
  const names = new Map<string, string>();
  for (const s of (staffRes.data ?? []) as { id: string; contact_name: string }[]) names.set(s.id, s.contact_name);
  return ((data ?? []) as { id: string; author_id: string | null; body: string; created_at: string | null }[]).map((r) => ({
    id: r.id,
    body: r.body,
    isSelf: r.author_id === selfId,
    authorName: r.author_id === selfId ? "You" : r.author_id ? names.get(r.author_id) ?? "Teammate" : "Unknown",
    createdAtLabel: fmtWhen(r.created_at),
  }));
}

export async function getContactEvents(contactId: string): Promise<JobEvent[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("contact_events")
    .select("id, type, title, occurred_at")
    .eq("contact_id", contactId)
    .order("occurred_at", { ascending: false });
  return ((data ?? []) as { id: string; type: string; title: string; occurred_at: string }[]).map((e) => ({
    id: e.id,
    type: e.type,
    title: e.title,
    body: null,
    occurredAt: e.occurred_at,
  }));
}
