"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";

/**
 * WEB-476 — persist the owner's default referral cut so it seeds the Pass-a-lead
 * form across sessions (replaces the old localStorage-only remembering). Input is
 * a whole-number percentage (1–30); stored as a fraction in
 * `electricians.default_referral_rate` to match `referrals.referrer_commission_rate`.
 * Gated by pass_leads (same as passing a lead); RLS scopes the write to the owner.
 */
export async function setDefaultReferralRate(ratePct: number): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("pass_leads"))
    return { error: "You don't have permission to pass leads." };

  const pct = Math.min(30, Math.max(1, Math.round(Number(ratePct) || 0)));
  const supabase = await createClient();
  const { error } = await supabase
    .from("electricians")
    .update({ default_referral_rate: pct / 100 })
    .eq("id", ctx.userId);
  if (error) return { error: error.message };
  return { error: null };
}

/** Cancel an outgoing referral / pending invite you own (WEB-69). */
export async function cancelReferral(id: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("referrals")
    .update({ status: "cancelled" })
    .eq("id", id)
    .eq("referrer_id", ctx.userId);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/network");
  return { error: null };
}
