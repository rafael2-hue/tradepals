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

/**
 * Money-page oversight aggregates (WEB-477). Read-only, derived from the exact same
 * `listInvoices` rows the Invoices tab + `getEarnings` use, so the figures reconcile
 * across surfaces. No schema/queries added — pure aggregation over existing data.
 *
 * - Unpaid = invoices that are outstanding (sent-but-unpaid or unpaid), i.e. money owed
 *   to the electrician. Excludes paid + refunded.
 * - Cash flow this month = money actually received this calendar month (paid invoices
 *   whose payment landed this month, keyed on `paidAt`).
 */
export type UnpaidInvoiceLite = { id: string; customer: string; amount: number; date: string | null };
export type MoneyOverview = {
  unpaidTotal: number;
  unpaidCount: number;
  unpaid: UnpaidInvoiceLite[];
  cashFlowThisMonth: number;
  monthLabel: string;
};

export async function getMoneyOverview(ctx: AuthCtx): Promise<MoneyOverview> {
  const rows = await listInvoices(ctx);

  const unpaidRows = rows.filter((r) => r.status === "unpaid" || r.status === "invoiced");
  const unpaidTotal = unpaidRows.reduce((s, r) => s + r.amount, 0);

  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const cashFlowThisMonth = rows
    .filter((r) => r.status === "paid" && r.paidAt != null)
    .filter((r) => {
      const d = new Date(r.paidAt as string);
      return d.getFullYear() === y && d.getMonth() === m;
    })
    .reduce((s, r) => s + r.amount, 0);

  return {
    unpaidTotal,
    unpaidCount: unpaidRows.length,
    // listInvoices already orders by sent_at desc, so these are the most recent outstanding.
    unpaid: unpaidRows.slice(0, 5).map((r) => ({ id: r.id, customer: r.customer, amount: r.amount, date: r.date })),
    cashFlowThisMonth,
    monthLabel: now.toLocaleDateString("en-GB", { month: "long", year: "numeric" }),
  };
}
