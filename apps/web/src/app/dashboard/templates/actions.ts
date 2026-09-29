"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { createQuote } from "@/app/dashboard/quotes/actions";
import { updateJobMeta } from "@/app/dashboard/jobs/actions";
import { addJobNote } from "@/lib/job-notes-actions";

export type TemplateInput = {
  name: string;
  jobSummary: string;
  estimatedDuration: number;
  labels: string[];
  notes: string;
};

export async function createTemplate(input: TemplateInput): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!input.name.trim()) return { error: "Give the template a name." };
  const supabase = await createClient();
  const { error } = await supabase.from("job_templates").insert({
    electrician_id: ctx.userId,
    name: input.name.trim(),
    job_summary: input.jobSummary.trim(),
    estimated_duration: input.estimatedDuration,
    labels: input.labels,
    notes: input.notes,
  });
  if (error) return { error: "Couldn't save the template — please try again." };
  revalidatePath("/dashboard/templates");
  return { error: null };
}

export async function updateTemplate(id: string, input: TemplateInput): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("job_templates")
    .update({
      name: input.name.trim(),
      job_summary: input.jobSummary.trim(),
      estimated_duration: input.estimatedDuration,
      labels: input.labels,
      notes: input.notes,
    })
    .eq("id", id);
  if (error) return { error: "Couldn't update the template." };
  revalidatePath("/dashboard/templates");
  return { error: null };
}

export async function deleteTemplate(id: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.from("job_templates").delete().eq("id", id);
  if (error) return { error: "Couldn't delete the template." };
  revalidatePath("/dashboard/templates");
  return { error: null };
}

/** New job pre-filled from a template (WEB-209) — lands on the editable job (WEB-170). */
export async function createJobFromTemplate(id: string): Promise<{ jobId: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { jobId: null };
  const supabase = await createClient();
  const { data: t } = await supabase
    .from("job_templates")
    .select("job_summary, estimated_duration, labels, notes")
    .eq("id", id)
    .maybeSingle();
  if (!t) return { jobId: null };

  const r = await createQuote({
    name: "",
    phone: "",
    email: "",
    quote: {
      customer_name: "",
      customer_address: "",
      customer_description: "",
      job_summary: (t.job_summary as string) || "",
      line_items: [],
      total_estimate_low: 0,
      total_estimate_high: 0,
      notes: "",
      urgency: "routine",
      timestamp: new Date().toISOString(),
    },
  });
  if (r.error || !r.jobId) return { jobId: null };

  await updateJobMeta(r.jobId, {
    estimatedDuration: (t.estimated_duration as number) ?? 60,
    labels: Array.isArray(t.labels) ? (t.labels as string[]) : [],
  });
  const notes = ((t.notes as string) || "").trim();
  if (notes) await addJobNote(r.jobId, notes);
  return { jobId: r.jobId };
}
