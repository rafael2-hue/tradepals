import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";
import { type AiTraining } from "@/lib/ai-training-types";

export type { AiTraining } from "@/lib/ai-training-types";
export { SERVICE_CATEGORIES, PRICING_ADJ_MIN, PRICING_ADJ_MAX } from "@/lib/ai-training-types";

/**
 * AI Training server layer (WEB-44) — reads the same `ai_training` row the app
 * reads (one per electrician), so edits on web change quotes generated on the
 * app. Mirrors the app's TrainAIScreen field set.
 */
export async function getAiTraining(ctx: AuthCtx): Promise<AiTraining> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ai_training")
    .select("*")
    .eq("electrician_id", ctx.userId)
    .maybeSingle();

  const d = (data ?? {}) as Record<string, unknown>;
  const numStr = (v: unknown) => (v === null || v === undefined ? "" : String(v));

  return {
    hourly_rate: numStr(d.hourly_rate),
    out_of_hours_rate: numStr(d.out_of_hours_rate),
    weekend_rate: numStr(d.weekend_rate),
    service_area: (d.service_area as string) ?? "",
    vat_registered: (d.vat_registered as boolean) ?? false,
    certifications: Array.isArray(d.certifications) ? (d.certifications as string[]).join(", ") : "",
    services_offered: (d.services_offered as Record<string, boolean>) ?? {},
    services: Array.isArray(d.services)
      ? (d.services as Record<string, unknown>[]).map((s) => ({
          name: String(s.name ?? ""),
          price_low: Number(s.price_low) || 0,
          price_high: Number(s.price_high) || 0,
          duration_hours: Number(s.duration_hours) || 0,
        }))
      : [],
    custom_instructions: (d.custom_instructions as string) ?? "",
    pricing_adjustment: typeof d.pricing_adjustment === "number" ? d.pricing_adjustment : 0,
    preferred_supplier: (d.preferred_supplier as string) ?? "",
    // WEB-478 — read-ready: returns "" until a `default_markup_pct` column exists
    // (undefined → numStr → ""). See AiTraining.default_markup for the persistence note.
    default_markup: numStr(d.default_markup_pct),
  };
}
