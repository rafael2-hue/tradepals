"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";

/**
 * Soft-disconnect an accounting integration (WEB-43) — flips status to
 * 'disconnected' on the caller's own row (RLS: electrician_id = auth.uid()),
 * mirroring the app's `disconnectProvider`. Tokens are left server-side for a
 * future cleanup job; never touched from the client.
 *
 * WEB-340: gate with the `accounting` capability server-side (was UI-only —
 * the Integrations tab is already hidden from staff without it via nav.ts).
 * Owners/admins always pass; employees need the grant. NB there is no web
 * OAuth *connect* entrypoint yet (IntegrationsManager: "coming next"), so
 * there's nothing else to gate here today — whoever adds it must apply the
 * same `accounting` guard.
 */
export async function disconnectIntegration(
  provider: "freeagent" | "xero" | "quickbooks",
): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("accounting"))
    return { error: "You don't have permission to manage accounting integrations." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("integrations")
    .update({ status: "disconnected" })
    .eq("electrician_id", ctx.userId)
    .eq("provider", provider);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/integrations");
  return { error: null };
}
