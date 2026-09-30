import { createClient } from "@/lib/supabase/server";
import type { AuthCtx } from "@/lib/access";
import { monthStartIso, packageForTier, packagesEnforced, TRIAL_CERTIFICATES } from "@/lib/packages";

/**
 * Server-side package checks (see lib/packages.ts for the packages themselves).
 *
 * The certificate count here is the app's check — it gives a clear message before
 * anything is written. The database trigger in
 * apps/mobile/supabase/migrations/20260930120000_packages_billing.sql is the real
 * boundary for Certify's monthly cap (it also covers the phone app).
 */

export type CertificateUsage = {
  used: number;
  /** null = unlimited. */
  limit: number | null;
  /** "month" = this calendar month; "trial" = ever, for an account without a package. */
  window: "month" | "trial";
};

export async function certificateUsage(ctx: AuthCtx): Promise<CertificateUsage> {
  const pkg = packageForTier(ctx.tier);
  const supabase = await createClient();
  let q = supabase
    .from("eicr_certificates")
    .select("id", { count: "exact", head: true })
    .eq("electrician_id", ctx.userId);
  if (pkg) q = q.gte("created_at", monthStartIso());
  const { count } = await q;
  const used = count ?? 0;
  if (pkg) return { used, limit: pkg.certificatesPerMonth, window: "month" };
  return { used, limit: TRIAL_CERTIFICATES, window: "trial" };
}

/**
 * Before creating a certificate: is there room in the package? Always yes while
 * packages aren't enforced. `error` reads on its own (a toast); `short` is for a
 * page that links to Plan & payments next to it.
 */
export async function checkCertificateAllowance(
  ctx: AuthCtx,
): Promise<{ ok: true } | { ok: false; error: string; short: string }> {
  if (!packagesEnforced()) return { ok: true };
  const u = await certificateUsage(ctx);
  if (u.limit == null || u.used < u.limit) return { ok: true };
  return u.window === "trial"
    ? {
        ok: false,
        error: `You've used your ${u.limit} trial certificates. Choose a package in Settings, Plan & payments, to keep going.`,
        short: `You've used your ${u.limit} trial certificates. Choose a package to keep going.`,
      }
    : {
        ok: false,
        error: `You've used your ${u.limit} certificates this month. Business has unlimited certificates (Settings, Plan & payments).`,
        short: `You've used this month's ${u.limit} certificates. Business has unlimited certificates.`,
      };
}

/** Map the database trigger's error to the same friendly message. */
export function friendlyAllowanceError(message: string | null | undefined): string | null {
  if (!message || !/certificate_allowance_reached/i.test(message)) return null;
  return "You've used this month's certificates on Certify. Business has unlimited certificates (Settings, Plan & payments).";
}
