// What an electrician pays when a customer pays an invoice by card: the single source of
// truth for every payment function. The fee is frozen into a payment when it's created.
//
// Since TradePals became a subscription (founder, 26 December 2026) only Stripe's own cost
// for a standard UK card is passed on, and TradePals keeps nothing. The 3.9% commission is
// paused, not gone: set COMMISSION_ON to bring it back. Dearer cards (premium, non-UK) cost
// TradePals a little more than this, because the card isn't known when the fee is set.
//
// LOCKSTEP: the web app mirrors this in `apps/web/src/lib/fees.ts`. Change both in the
// same commit and release them together.
export const COMMISSION_ON = false;

export type Fee = { rate: number; fixedPence: number };
const COMMISSION: Fee = { rate: 0.039, fixedPence: 0 };
const CARD_COST: Fee = { rate: 0.015, fixedPence: 20 };
export const CURRENT_FEE: Fee = COMMISSION_ON ? COMMISSION : CARD_COST;

/** The fee on an invoice, in whole pence, rounded to the nearest penny. */
export function feePence(amountPence: number, fee: Fee = CURRENT_FEE): number {
  return Math.round(amountPence * fee.rate) + fee.fixedPence;
}

/**
 * The fee a payment was actually created with. A link sent before the fee changed still
 * carries the old one, so match what Stripe collected (less any referral cut) and fall
 * back to today's fee.
 */
export function feeCharged(amountPence: number, collectedPence: number | null, referralPence: number): Fee {
  if (collectedPence == null) return CURRENT_FEE;
  return (
    [CURRENT_FEE, COMMISSION, CARD_COST].find(
      (f) => feePence(amountPence, f) + referralPence === collectedPence,
    ) ?? CURRENT_FEE
  );
}

// ── Referral cut (SPT-41 / WEB-305) ────────────────────────────────────────
//
// WEB-305 computes the referrer's cut at charge-CREATION time so it can ride
// inside the destination charge's application fee: the platform collects
// fee + referral cut, the electrician automatically receives
// gross − fee − cut, and the nightly referral sweep pays the referrer out of
// what we collected. stripe-webhook uses the SAME row + rules at settlement
// time so the ledger it writes matches the fee that was actually charged.

export type ReferralRow = {
  id: string;
  referrer_id: string;
  referrer_commission_rate: number | string;
  status: string;
};

/** Minimal structural type so this helper works with any supabase-js client. */
type SupabaseLike = {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (
        column: string,
        value: string,
      ) => { maybeSingle: () => PromiseLike<{ data: unknown }> };
    };
  };
};

/** The referral row tied to a job, or null if the job wasn't referred. */
export async function referralForJob(
  db: SupabaseLike,
  jobId: string,
): Promise<ReferralRow | null> {
  const { data } = await db
    .from('referrals')
    .select('id, referrer_id, referrer_commission_rate, status')
    .eq('job_id', jobId)
    .maybeSingle();
  return (data as ReferralRow | null) ?? null;
}

/**
 * The referrer's cut in whole pence. Cancelled referrals earn nothing;
 * everything else (active/pending/paid) earns referrer_commission_rate ×
 * the gross invoice amount — same basis stripe-webhook has always used
 * (the gross, not the post-platform-fee remainder).
 */
export function referralCutPence(
  referral: ReferralRow | null,
  amountPence: number,
): number {
  if (!referral || referral.status === 'cancelled') return 0;
  return Math.round(amountPence * Number(referral.referrer_commission_rate));
}
