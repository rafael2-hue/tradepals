import type { AuthCtx } from "@/lib/access";

/**
 * Certificate allowance checks. Pay as you go since 3 October 2026 (lib/packages.ts):
 * there is no cap, so the check always passes. Kept so the certificate and Capture
 * actions keep one place to ask.
 */
export async function checkCertificateAllowance(
  _ctx: AuthCtx,
): Promise<{ ok: true } | { ok: false; error: string; short: string }> {
  return { ok: true };
}

/**
 * The packages migration's database cap (dropped by 20261003120000). If it is still
 * installed somewhere, its error reads as this instead of a raw database message.
 */
export function friendlyAllowanceError(message: string | null | undefined): string | null {
  if (!message || !/certificate_allowance_reached/i.test(message)) return null;
  return "This account has an old certificate limit switched on. Email support@tradepals.co and we'll lift it.";
}
