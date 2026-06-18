import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";

/**
 * Payouts server layer (WEB-36). Wraps the same Stripe Connect balance/history
 * RPCs the app uses (migration 025) — amounts come back in **pence**, converted
 * to pounds here. Read-only; the `request-payout` cash-out action is deferred.
 * Parity ref: app `src/lib/payouts.ts`.
 */

export type PayoutBalance = { availableNow: number; pendingHeld: number; lifetimePaid: number };
export type PayoutHistoryRow = {
  source: "job" | "referral";
  rowId: string;
  amount: number;
  paidAt: string | null;
  transferId: string | null;
};

const toGbp = (v: unknown): number => Number(v ?? 0) / 100;

export async function getPayoutBalance(ctx: AuthCtx): Promise<PayoutBalance> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("electrician_payout_balance", { p_electrician_id: ctx.userId });
  const row = (Array.isArray(data) ? data[0] : undefined) as Record<string, unknown> | undefined;
  return {
    availableNow: toGbp(row?.available_now_pence),
    pendingHeld: toGbp(row?.pending_held_pence),
    lifetimePaid: toGbp(row?.lifetime_paid_pence),
  };
}

export async function getPayoutHistory(ctx: AuthCtx, limit = 50): Promise<PayoutHistoryRow[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("electrician_payout_history", {
    p_electrician_id: ctx.userId,
    p_limit: limit,
  });
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    source: (r.source as "job" | "referral") ?? "job",
    rowId: String(r.row_id ?? ""),
    amount: toGbp(r.amount_pence),
    paidAt: (r.paid_at as string) ?? null,
    transferId: (r.stripe_transfer_id as string) ?? null,
  }));
}
