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

type EmailLinkRow = {
  id: string;
  message_id: string;
  thread_id: string | null;
  from_email: string | null;
  subject: string | null;
  snippet: string | null;
  created_at: string | null;
};

function mapEmailLink(r: EmailLinkRow): LinkedEmail {
  return {
    id: r.id,
    messageId: r.message_id,
    threadId: r.thread_id ?? null,
    fromEmail: r.from_email ?? null,
    subject: r.subject ?? null,
    snippet: r.snippet ?? null,
    createdAt: r.created_at ?? null,
  };
}

const EMAIL_LINK_COLS = "id, message_id, thread_id, from_email, subject, snippet, created_at";

export async function getLinkedEmailsForJob(jobId: string): Promise<LinkedEmail[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("email_links")
    .select(EMAIL_LINK_COLS)
    .eq("job_id", jobId)
    .order("created_at", { ascending: false });
  return ((data ?? []) as EmailLinkRow[]).map(mapEmailLink);
}

/**
 * Emails linked across several of a customer's jobs (WEB-252) — aggregated for the
 * customer 360 view. RLS scopes to the owner. Empty jobIds → no query.
 */
export async function getLinkedEmailsForJobs(jobIds: string[]): Promise<LinkedEmail[]> {
  if (jobIds.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("email_links")
    .select(EMAIL_LINK_COLS)
    .in("job_id", jobIds)
    .order("created_at", { ascending: false });
  return ((data ?? []) as EmailLinkRow[]).map(mapEmailLink);
}
