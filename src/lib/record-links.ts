import { createClient } from "@/lib/supabase/server";

/**
 * WEB-255 — cross-link data for a record. Invoice / quote / job all key off the same
 * jobId, and the customer + project hang off the job (contact_id / project_id), so one
 * lookup gives every detail page its full linked context. Certs derive via job_id.
 */
export type JobLinks = {
  jobId: string;
  contactId: string | null;
  contactName: string | null;
  hasQuote: boolean;
  isInvoiced: boolean;
  projectId: string | null;
  projectName: string | null;
  certs: { id: string; type: string | null }[];
};

type JobLinksRow = {
  id: string;
  contact_id: string | null;
  project_id: string | null;
  invoice_status: string | null;
  payment_status: string | null;
  official_quote: unknown;
  quote: unknown;
};

export async function getJobLinks(jobId: string): Promise<JobLinks | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("jobs")
    .select("id, contact_id, project_id, invoice_status, payment_status, official_quote, quote")
    .eq("id", jobId)
    .maybeSingle();
  if (!data) return null;
  const job = data as JobLinksRow;

  let contactName: string | null = null;
  if (job.contact_id) {
    const { data: c } = await supabase.from("contacts").select("name").eq("id", job.contact_id).maybeSingle();
    contactName = (c?.name as string) ?? null;
  }
  let projectName: string | null = null;
  if (job.project_id) {
    const { data: p } = await supabase.from("projects").select("name").eq("id", job.project_id).maybeSingle();
    projectName = (p?.name as string) ?? null;
  }
  const { data: certs } = await supabase
    .from("eicr_certificates")
    .select("id, certificate_type")
    .eq("job_id", jobId);

  return {
    jobId: job.id,
    contactId: job.contact_id,
    contactName,
    hasQuote: !!(job.official_quote || job.quote),
    isInvoiced:
      job.invoice_status === "sent" ||
      job.invoice_status === "paid" ||
      job.payment_status === "invoiced" ||
      job.payment_status === "paid",
    projectId: job.project_id,
    projectName,
    certs: ((certs ?? []) as { id: string; certificate_type: string | null }[]).map((c) => ({
      id: c.id,
      type: c.certificate_type,
    })),
  };
}

/** Cert detail → its linked job's cross-links (customer + project + job). */
export async function getCertJobLinks(certId: string): Promise<JobLinks | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("eicr_certificates").select("job_id").eq("id", certId).maybeSingle();
  const jobId = (data?.job_id as string) ?? null;
  if (!jobId) return null;
  return getJobLinks(jobId);
}
