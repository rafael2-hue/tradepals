"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";

/**
 * Recurrence (RRULE) read/write for jobs + projects (WEB-208) — one shared
 * mechanism. Stored in the additive `recurrence_rule` column (migration 080).
 *
 * Deliberately best-effort: migration 080 is authored but NOT yet applied to prod,
 * so until it lands the column is absent. A read then returns `null` (no repeat)
 * and a write returns a friendly error — the record page never breaks. RLS scopes
 * every read/write to the signed-in owner.
 */

type Entity = "job" | "project";
const TABLE: Record<Entity, "jobs" | "projects"> = { job: "jobs", project: "projects" };

export async function getRecurrence(entity: Entity, id: string): Promise<{ rule: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx || !id || !TABLE[entity]) return { rule: null };
  const supabase = await createClient();
  // If the column doesn't exist yet, `error` is set and we simply report "no repeat".
  const { data, error } = await supabase.from(TABLE[entity]).select("recurrence_rule").eq("id", id).maybeSingle();
  if (error) return { rule: null };
  return { rule: (data?.recurrence_rule as string | null) ?? null };
}

export async function setRecurrence(entity: Entity, id: string, rule: string | null): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!id || !TABLE[entity]) return { error: "Unknown record" };
  const supabase = await createClient();
  const { error } = await supabase
    .from(TABLE[entity])
    .update({ recurrence_rule: rule && rule.trim() ? rule.trim() : null })
    .eq("id", id);
  if (error) {
    // Most likely the recurrence_rule column isn't deployed yet (migration 080).
    return { error: "Couldn't save the repeat — this may need the latest update." };
  }
  const base = entity === "job" ? "/dashboard/jobs" : "/dashboard/projects";
  revalidatePath(`${base}/${id}`);
  revalidatePath(base);
  return { error: null };
}
