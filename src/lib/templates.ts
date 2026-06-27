import { createClient } from "@/lib/supabase/server";

/** A reusable job template (WEB-209) — a job type's captured defaults. */
export type JobTemplate = {
  id: string;
  name: string;
  jobSummary: string;
  estimatedDuration: number;
  labels: string[];
  notes: string;
};

export async function listTemplates(): Promise<JobTemplate[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("job_templates")
    .select("id, name, job_summary, estimated_duration, labels, notes")
    .order("name", { ascending: true });
  return ((data ?? []) as {
    id: string;
    name: string;
    job_summary: string | null;
    estimated_duration: number | null;
    labels: unknown;
    notes: string | null;
  }[]).map((t) => ({
    id: t.id,
    name: t.name,
    jobSummary: t.job_summary ?? "",
    estimatedDuration: t.estimated_duration ?? 60,
    labels: Array.isArray(t.labels) ? (t.labels as string[]) : [],
    notes: t.notes ?? "",
  }));
}
