import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";
import { type IntegrationProvider, type IntegrationStatus, type IntegrationRow } from "@/lib/integrations-types";

/**
 * Integrations server layer (WEB-43). Reads the `integrations` table for the
 * account's accounting connections.
 *
 * ⚠️ WEB-16: NEVER select `access_token` / `refresh_token` — tokens stay
 * server-side only. We read just the safe status columns; the accounting edge
 * functions (push-to-*) do the token work.
 */

export type { IntegrationProvider, IntegrationStatus, IntegrationRow } from "@/lib/integrations-types";
export { PROVIDERS } from "@/lib/integrations-types";

export async function listIntegrations(ctx: AuthCtx): Promise<Record<string, IntegrationRow>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("integrations")
    .select("provider, status, account_id, updated_at")
    .eq("electrician_id", ctx.userId);

  const byProvider: Record<string, IntegrationRow> = {};
  for (const r of (data ?? []) as { provider: string; status: string; account_id: string | null; updated_at: string | null }[]) {
    byProvider[r.provider] = {
      provider: r.provider as IntegrationProvider,
      status: (r.status as IntegrationStatus) ?? "disconnected",
      accountId: r.account_id,
      updatedAt: r.updated_at,
    };
  }
  return byProvider;
}
