/**
 * SPT-41 — Everyone Earns referral mechanism.
 *
 * A Referral is the record of one electrician passing a lead to another.
 * It also doubles as the payout ledger entry — when the customer pays the
 * invoice on a referred job, `payout_amount` is set to the referrer's cut
 * and `status` becomes `'paid'`.
 */
export type ReferralStatus = 'pending' | 'active' | 'paid' | 'cancelled';

export type Referral = {
  id: string;
  job_id: string;
  referrer_id: string;
  referee_email: string;
  referee_id: string | null;
  status: ReferralStatus;
  referrer_commission_rate: number;
  note: string | null;
  payout_amount: number | null;
  created_at: string;
  claimed_at: string | null;
  completed_at: string | null;
};

/**
 * Written to `pending_invites` when the referee email has no QuotePilot
 * account yet. On signup the invite is claimed: the waiting lead attaches
 * to the new electrician, a Referral row is created, and the invite is
 * marked `claimed_at`.
 */
export type PendingInvite = {
  id: string;
  email: string;
  job_id: string;
  referrer_id: string;
  referrer_commission_rate: number;
  note: string | null;
  invite_token: string;
  created_at: string;
  expires_at: string;
  claimed_at: string | null;
};

/** Default cut the referrer receives on the final invoice, pre-platform fee. */
export const DEFAULT_REFERRER_COMMISSION_RATE = 0.10;
