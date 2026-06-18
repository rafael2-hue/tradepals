import { listInvoices } from "@/lib/invoices";
import { type AuthCtx } from "@/lib/access";

/**
 * Earnings summary (WEB-36). The Money tab is the receipts / payouts surface —
 * the one place commission IS shown (per the WEB-60 direction). Built from the
 * same `listInvoices` rows the Invoices tab uses, so it reconciles.
 */
export type Earnings = {
  moneyIn: number;
  commission: number;
  net: number;
  paidCount: number;
};

export async function getEarnings(ctx: AuthCtx): Promise<Earnings> {
  const rows = await listInvoices(ctx);
  const paid = rows.filter((r) => r.status === "paid");
  const moneyIn = paid.reduce((s, r) => s + r.amount, 0);
  const commission = paid.reduce((s, r) => s + r.commission, 0);
  return { moneyIn, commission, net: moneyIn - commission, paidCount: paid.length };
}
