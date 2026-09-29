/**
 * Client-safe money constants + types. Kept OUT of the "use server"
 * money/actions.ts file because a "use server" module may only export async
 * functions — non-async value/const exports (like MIN_CASHOUT_PENCE) break the
 * RSC build. Imported by the server action, the page, and the client component.
 */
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
