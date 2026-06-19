"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";

/** £10 minimum, mirrors the app's MIN_CASHOUT_PENCE. */
export const MIN_CASHOUT_PENCE = 1000;

export type CashoutResult =
  | {
      ok: true;
      transferredPence: number;
      rowsPaid: number;
      rowsFailed: number;
    }
  | {
      ok: false;
      error: "connect_not_ready" | "no_eligible_balance" | "below_minimum" | "unauthorized" | "network" | string;
      minPence?: number;
      balancePence?: number;
    };

/**
 * Cash out available balance (WEB-65, live money). Calls the same
 * `request-payout` edge fn as the app's instant cashout, authenticated as the
 * signed-in electrician (raw fetch with the session token so the structured
 * error codes — connect_not_ready / below_minimum / no_eligible_balance — come
 * back intact rather than being swallowed by functions.invoke's non-2xx wrap).
 * Idempotency + the actual transfer live in the edge fn; we just gate + relay.
 */
export async function requestPayout(): Promise<CashoutResult> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "unauthorized" };
  if (!deriveAccess(ctx).can("view_payouts")) return { ok: false, error: "unauthorized" };

  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return { ok: false, error: "unauthorized" };

  let res: Response;
  try {
    res = await fetch(`${url}/functions/v1/request-payout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anon, Authorization: `Bearer ${token}` },
      body: "{}",
      cache: "no-store",
    });
  } catch {
    return { ok: false, error: "network" };
  }

  const raw = await res.text();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    return {
      ok: false,
      error: (parsed?.error as string) ?? `HTTP ${res.status}`,
      minPence: parsed?.minPence as number | undefined,
      balancePence: parsed?.balancePence as number | undefined,
    };
  }

  revalidatePath("/dashboard/money");
  revalidatePath("/dashboard");
  return {
    ok: true,
    transferredPence: Number(parsed?.transferred_pence ?? 0),
    rowsPaid: Number(parsed?.rows_paid ?? 0),
    rowsFailed: Number(parsed?.rows_failed ?? 0),
  };
}
