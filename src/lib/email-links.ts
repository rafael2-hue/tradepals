import { createClient } from "@/lib/supabase/server";

/** Emails linked to a job (WEB-190) — surfaced on the Job record. RLS scopes to the owner. */
export type LinkedEmail = {
  id: string;
  messageId: string;
  threadId: string | null;
  fromEmail: string | null;
  subject: string | null;
  snippet: string | null;
  createdAt: string | null;
};

export async function getLinkedEmailsForJob(jobId: string): Promise<LinkedEmail[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("email_links")
    .select("id, message_id, thread_id, from_email, subject, snippet, created_at")
    .eq("job_id", jobId)
    .order("created_at", { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id as string,
    messageId: r.message_id as string,
    threadId: (r.thread_id as string | null) ?? null,
    fromEmail: (r.from_email as string | null) ?? null,
    subject: (r.subject as string | null) ?? null,
    snippet: (r.snippet as string | null) ?? null,
    createdAt: (r.created_at as string | null) ?? null,
  }));
}
