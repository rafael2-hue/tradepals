/**
 * What an electrician pays when a customer pays an invoice by card through the app: the
 * single web-side source of truth. PURE and client-safe, so server code and the builders
 * both compute the fee and the net payout from it.
 *
 * Since TradePals became a subscription (founder, 26 December 2026) only Stripe's own cost
 * for a standard UK card is passed on, and TradePals keeps nothing. The 3.9% commission is
 * paused, not gone: set COMMISSION_ON to bring it back.
 *
 * LOCKSTEP: mirrors the edge functions' `supabase/functions/_shared/fees.ts`. Change both
 * in the SAME commit and release them together, or the "You receive" preview will drift
 * from what's charged.
 */
export const COMMISSION_ON = false;

type Fee = { rate: number; fixedPence: number };
const COMMISSION: Fee = { rate: 0.039, fixedPence: 0 };
const CARD_COST: Fee = { rate: 0.015, fixedPence: 20 };
const FEE: Fee = COMMISSION_ON ? COMMISSION : CARD_COST;

/** The fee in words: "1.5% + 20p", or "3.9%". */
export const FEE_LABEL = `${(FEE.rate * 100).toFixed(1)}%${FEE.fixedPence ? ` + ${FEE.fixedPence}p` : ""}`;

/** The card fee on an amount in pounds, rounded to whole pennies. */
export function commissionOf(amount: number): number {
  const pounds = Number(amount) || 0;
  return pounds > 0 ? (Math.round(pounds * 100 * FEE.rate) + FEE.fixedPence) / 100 : 0;
}

/** What the electrician receives after the fee, rounded to whole pennies. Never below zero. */
export function netOf(amount: number): number {
  return Math.max(0, Math.round(((Number(amount) || 0) - commissionOf(amount)) * 100) / 100);
}
