/**
 * PAYG platform fee — the single web-side source of truth (WEB-256/305/324; surfaced in
 * the builders by WEB-468). This is a PURE, client-safe module (no server imports), so
 * both server code (`@/lib/invoices`) and client builders (Invoice/Quote) can compute the
 * fee and net payout from it.
 *
 * LOCKSTEP: this mirrors the edge-fn constant `supabase/functions/_shared/fees.ts`
 * (PLATFORM_FEE_RATE = 0.039). If the fee changes there, change it here in the SAME
 * commit — otherwise the previewed "You receive" net will drift from what's charged.
 */
export const PLATFORM_FEE_RATE = 0.039;

/** Fee expressed as a percentage for display, e.g. `3.9` → "3.9%". */
export const PLATFORM_FEE_PCT = PLATFORM_FEE_RATE * 100;

/** Platform fee taken on an amount, rounded to whole pennies. */
export function commissionOf(amount: number): number {
  return Math.round((Number(amount) || 0) * PLATFORM_FEE_RATE * 100) / 100;
}

/** What the electrician receives after the platform fee, rounded to whole pennies. */
export function netOf(amount: number): number {
  return Math.round(((Number(amount) || 0) - commissionOf(amount)) * 100) / 100;
}
