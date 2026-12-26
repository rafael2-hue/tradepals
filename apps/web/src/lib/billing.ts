import type { AuthCtx } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { readSubscription } from "@/lib/subscription";

const LOCKED = "Your TradePals subscription isn't active. Start it again to make certificates.";

/**
 * May this account make a certificate? The proxy already keeps a locked account out of
 * the dashboard; this is the check inside the certificate and Capture actions themselves.
 */
export async function checkCertificateAllowance(
  _ctx: AuthCtx,
): Promise<{ ok: true } | { ok: false; error: string; short: string }> {
  const sub = await readSubscription(await createClient());
  return sub.hasAccess ? { ok: true } : { ok: false, error: LOCKED, short: "Subscription not active" };
}

/** The database's own certificate check (subscription migration, section 5), in words. */
export function friendlyAllowanceError(message: string | null | undefined): string | null {
  return message && /subscription_required/i.test(message) ? LOCKED : null;
}
