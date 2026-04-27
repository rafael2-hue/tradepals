/**
 * SPT-121 — Payouts client. Wraps the `request-payout` edge function plus
 * the balance + history RPCs declared in migration 025.
 */

import { supabase } from './supabase';

export type PayoutBalance = {
  availableNowPence: number;
  pendingHeldPence: number;
  lifetimePaidPence: number;
};

export type PayoutHistoryRow = {
  source: 'job' | 'referral';
  rowId: string;
  amountPence: number;
  paidAt: string | null;
  stripeTransferId: string | null;
};

export type CashoutResult =
  | {
      ok: true;
      transferredPence: number;
      rowsPaid: number;
      rowsFailed: number;
      errors?: { source: string; row_id: string; message: string }[];
    }
  | {
      ok: false;
      error:
        | 'connect_not_ready'
        | 'no_eligible_balance'
        | 'below_minimum'
        | 'unauthorized'
        | 'network'
        | string;
      minPence?: number;
      balancePence?: number;
    };

export const MIN_CASHOUT_PENCE = 1000;

export async function fetchPayoutBalance(electricianId: string): Promise<PayoutBalance> {
  const { data, error } = await supabase.rpc('electrician_payout_balance', {
    p_electrician_id: electricianId,
  });
  if (error || !data || data.length === 0) {
    return { availableNowPence: 0, pendingHeldPence: 0, lifetimePaidPence: 0 };
  }
  const row = data[0] as any;
  return {
    availableNowPence: Number(row.available_now_pence ?? 0),
    pendingHeldPence: Number(row.pending_held_pence ?? 0),
    lifetimePaidPence: Number(row.lifetime_paid_pence ?? 0),
  };
}

/**
 * SPT-128 — pence earned today on this electrician's behalf. Sums every
 * paid job's electrician_payout_pence where paid_at falls on the local
 * day. Cheaper than the full balance query — just one column, one filter.
 */
export async function fetchEarnedTodayPence(electricianId: string): Promise<number> {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from('jobs')
    .select('electrician_payout_pence')
    .eq('electrician_id', electricianId)
    .gte('paid_at', startOfToday.toISOString());
  if (error || !data) return 0;
  return data.reduce(
    (acc: number, row: { electrician_payout_pence: number | null }) =>
      acc + Number(row.electrician_payout_pence ?? 0),
    0,
  );
}

export async function fetchPayoutHistory(
  electricianId: string,
  limit = 50,
): Promise<PayoutHistoryRow[]> {
  const { data, error } = await supabase.rpc('electrician_payout_history', {
    p_electrician_id: electricianId,
    p_limit: limit,
  });
  if (error || !data) return [];
  return (data as any[]).map((r) => ({
    source: r.source,
    rowId: r.row_id,
    amountPence: Number(r.amount_pence ?? 0),
    paidAt: r.paid_at,
    stripeTransferId: r.stripe_transfer_id,
  }));
}

export async function requestCashout(): Promise<CashoutResult> {
  const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  const ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) return { ok: false, error: 'unauthorized' };

  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/request-payout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
      body: '{}',
    });
  } catch (netErr: any) {
    return { ok: false, error: 'network' };
  }
  const raw = await res.text();
  let parsed: any = null;
  try { parsed = JSON.parse(raw); } catch {}
  if (!res.ok) {
    return {
      ok: false,
      error: parsed?.error ?? `HTTP ${res.status}`,
      minPence: parsed?.minPence,
      balancePence: parsed?.balancePence,
    };
  }
  return {
    ok: true,
    transferredPence: Number(parsed?.transferred_pence ?? 0),
    rowsPaid: Number(parsed?.rows_paid ?? 0),
    rowsFailed: Number(parsed?.rows_failed ?? 0),
    errors: parsed?.errors,
  };
}
