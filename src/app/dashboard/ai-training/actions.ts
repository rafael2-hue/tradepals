"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { PRICING_ADJ_MIN, PRICING_ADJ_MAX, type AiTraining } from "@/lib/ai-training-types";

/**
 * AI Training write (WEB-44). Updates the signed-in electrician's own
 * `ai_training` row (RLS: electrician_id = auth.uid()) — the same row the app's
 * quote generator reads, so a change here changes app quotes immediately.
 * Partial update leaves columns this editor doesn't own (callout_fee, deposit_*)
 * untouched. Falls back to insert if the row doesn't exist yet.
 */
export async function saveAiTraining(input: AiTraining): Promise<{ error: string | null }> {
  // WEB-276: editing AI training (pricing/instructions → syncs to mobile quotes) requires train_ai.
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("train_ai")) return { error: "You don't have permission to edit AI training." };
  const supabase = await createClient();

  const rate = (s: string): number | null => {
    const n = parseFloat(s);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  const certs = input.certifications
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
  const adj = Math.max(
    PRICING_ADJ_MIN,
    Math.min(PRICING_ADJ_MAX, Math.round(Number(input.pricing_adjustment) || 0)),
  );

  const payload = {
    hourly_rate: rate(input.hourly_rate),
    out_of_hours_rate: rate(input.out_of_hours_rate),
    weekend_rate: rate(input.weekend_rate),
    service_area: input.service_area.trim() || null,
    vat_registered: !!input.vat_registered,
    certifications: certs,
    services_offered: input.services_offered ?? {},
    services: (input.services ?? [])
      .filter((s) => s.name.trim())
      .map((s) => ({
        name: s.name.trim(),
        price_low: Number(s.price_low) || 0,
        price_high: Number(s.price_high) || 0,
        duration_hours: Number(s.duration_hours) || 0,
      })),
    custom_instructions: input.custom_instructions.trim() || null,
    pricing_adjustment: adj,
    preferred_supplier: input.preferred_supplier.trim() || null,
    // WEB-478 — `default_markup` (default markup %) is intentionally NOT written:
    // there is no `default_markup_pct` column on `ai_training` (no migration allowed
    // here). Including an unknown column would make PostgREST reject the whole update
    // and break every AI-training save. Once the column is added, persist it with:
    //   default_markup_pct: rate(input.default_markup),
  };

  const { data: updated, error } = await supabase
    .from("ai_training")
    .update(payload)
    .eq("electrician_id", ctx.userId)
    .select("id");
  if (error) return { error: error.message };

  if (!updated || updated.length === 0) {
    const { error: insErr } = await supabase
      .from("ai_training")
      .insert({ electrician_id: ctx.userId, ...payload });
    if (insErr) return { error: insErr.message };
  }

  revalidatePath("/dashboard/ai-training");
  return { error: null };
}

/**
 * WEB-293 — partial-update AI training. Writes only the provided columns (no full-object
 * replace, so unspecified fields are untouched), letting SPARK change one field. train_ai-gated.
 */
export async function patchAiTraining(patch: {
  hourlyRate?: number;
  outOfHoursRate?: number;
  weekendRate?: number;
  serviceArea?: string;
  vatRegistered?: boolean;
  customInstructions?: string;
  pricingAdjustment?: number;
  preferredSupplier?: string;
}): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("train_ai")) return { error: "You don't have permission to edit AI training." };

  const next: Record<string, unknown> = {};
  if (patch.hourlyRate !== undefined) next.hourly_rate = Number(patch.hourlyRate) || null;
  if (patch.outOfHoursRate !== undefined) next.out_of_hours_rate = Number(patch.outOfHoursRate) || null;
  if (patch.weekendRate !== undefined) next.weekend_rate = Number(patch.weekendRate) || null;
  if (patch.serviceArea !== undefined) next.service_area = patch.serviceArea.trim() || null;
  if (patch.vatRegistered !== undefined) next.vat_registered = !!patch.vatRegistered;
  if (patch.customInstructions !== undefined) next.custom_instructions = patch.customInstructions.trim() || null;
  if (patch.pricingAdjustment !== undefined)
    next.pricing_adjustment = Math.max(PRICING_ADJ_MIN, Math.min(PRICING_ADJ_MAX, Math.round(Number(patch.pricingAdjustment) || 0)));
  if (patch.preferredSupplier !== undefined) next.preferred_supplier = patch.preferredSupplier.trim() || null;
  if (Object.keys(next).length === 0) return { error: "Nothing to change." };

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("ai_training")
    .update(next)
    .eq("electrician_id", ctx.userId)
    .select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0) {
    const { error: insErr } = await supabase.from("ai_training").insert({ electrician_id: ctx.userId, ...next });
    if (insErr) return { error: insErr.message };
  }
  revalidatePath("/dashboard/ai-training");
  return { error: null };
}
