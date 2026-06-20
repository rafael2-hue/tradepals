"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";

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
