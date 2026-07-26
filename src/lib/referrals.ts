import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";

/**
 * Network / referrals server layer (WEB-69). Reads the `referrals` table the app
 * writes: leads I passed (referrer_id = me), leads passed to me (referee_id =
 * me), and my referrer earnings. RLS scopes rows to the account. Parity ref:
 * app `lib/referrals.ts` + ReferralEarningsScreen.
 */
export type OutgoingReferral = {
  id: string;
  refereeEmail: string | null;
  status: string;
  cut: number; // fraction, e.g. 0.10
  payout: number;
  createdAt: string | null;
};
export type IncomingReferral = { id: string; jobId: string; status: string; cut: number; createdAt: string | null };
export type ReferralEarnings = { paid: number; pending: number; passedCount: number };

export async function listOutgoingReferrals(ctx: AuthCtx): Promise<OutgoingReferral[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("referrals")
    .select("id, referee_email, status, referrer_commission_rate, payout_amount, created_at")
    .eq("referrer_id", ctx.userId)
    .order("created_at", { ascending: false });
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    refereeEmail: (r.referee_email as string) ?? null,
    status: (r.status as string) ?? "pending",
    cut: Number(r.referrer_commission_rate ?? 0),
    payout: Number(r.payout_amount ?? 0),
    createdAt: (r.created_at as string) ?? null,
  }));
}

export async function listIncomingReferrals(ctx: AuthCtx): Promise<IncomingReferral[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("referrals")
    .select("id, job_id, status, referrer_commission_rate, created_at")
    .eq("referee_id", ctx.userId)
    .order("created_at", { ascending: false });
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    jobId: String(r.job_id),
    status: (r.status as string) ?? "active",
    cut: Number(r.referrer_commission_rate ?? 0),
    createdAt: (r.created_at as string) ?? null,
  }));
}

export async function getReferralEarnings(ctx: AuthCtx): Promise<ReferralEarnings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("referrals")
    .select("status, payout_amount")
    .eq("referrer_id", ctx.userId);
  let paid = 0;
  let pending = 0;
  const rows = (data ?? []) as { status: string | null; payout_amount: number | null }[];
  for (const r of rows) {
    const amount = Number(r.payout_amount ?? 0);
    if (r.status === "paid") paid += amount;
    else if (r.status === "active" || r.status === "pending") pending += amount;
  }
  return { paid, pending, passedCount: rows.length };
}
