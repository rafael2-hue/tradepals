"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Soft-disconnect an accounting integration (WEB-43) — flips status to
 * 'disconnected' on the caller's own row (RLS: electrician_id = auth.uid()),
 * mirroring the app's `disconnectProvider`. Tokens are left server-side for a
 * future cleanup job; never touched from the client.
 */
export async function disconnectIntegration(
  provider: "freeagent" | "xero" | "quickbooks",
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { error } = await supabase
    .from("integrations")
    .update({ status: "disconnected" })
    .eq("electrician_id", user.id)
    .eq("provider", provider);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/integrations");
  return { error: null };
}
