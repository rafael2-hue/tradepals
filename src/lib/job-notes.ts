import { createClient } from "@/lib/supabase/server";

/** Authored job notes (WEB-196) — who wrote each note + when. */
export type AuthoredNote = {
  id: string;
  body: string;
  authorName: string;
  isSelf: boolean;
  createdAtLabel: string;
};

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

export async function getAuthoredNotes(jobId: string, selfId: string): Promise<AuthoredNote[]> {
  const supabase = await createClient();
  const [{ data }, staffRes] = await Promise.all([
    supabase.from("job_notes").select("id, author_id, body, created_at").eq("job_id", jobId).order("created_at", { ascending: true }),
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
