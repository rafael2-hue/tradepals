import Link from "next/link";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { getEarnings, getMoneyOverview } from "@/lib/finances";
import { getPayoutBalance, getPayoutHistory } from "@/lib/payouts";
import { MIN_CASHOUT_PENCE } from "@/lib/money-types";
import MoneyTools from "@/components/dashboard/MoneyTools";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

function gbp(n: number, dp = 2): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: dp,
    minimumFractionDigits: dp,
  }).format(n);
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-[18px] border border-line bg-paper p-5">
      <p className="text-[13px] text-faint">{label}</p>
      <p className="mt-1.5 text-[20px] font-medium tracking-[-0.02em] text-ink">{value}</p>
      {sub ? <p className="mt-0.5 text-[12px] text-faint">{sub}</p> : null}
    </div>
  );
}

export default async function MoneyPage() {
  await requireTabAccess("/dashboard/money");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const [earnings, balance, history, overview] = await Promise.all([
    getEarnings(ctx),
    getPayoutBalance(ctx),
    getPayoutHistory(ctx),
    getMoneyOverview(ctx),
  ]);

  return (
    <Page
      breadcrumb={[{ label: "Settings", href: "/dashboard/settings" }, { label: "Money" }]}
      title="Money"
    >
      {/* WEB-324 — new payments settle direct to the electrician's bank (destination charges),
          so there's no platform-held balance to cash out for new work. */}
      <p className="text-[13px] text-muted">Payments go straight to your bank account.</p>

      {/* Earnings — money in, your share, available to pay out (no fee line — WEB-60) */}
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Tile label="Money in" value={gbp(earnings.moneyIn)} sub={`${earnings.paidCount} paid invoices`} />
        <Tile label="Your earnings" value={gbp(earnings.net)} />
        <Tile label="Available to pay out" value={gbp(balance.availableNow)} />
      </div>

      {/* Oversight (WEB-477) — outstanding receivables + money in this month */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Tile
          label="Unpaid invoices"
          value={gbp(overview.unpaidTotal)}
          sub={
            overview.unpaidCount === 0
              ? "Nothing outstanding"
              : `${overview.unpaidCount} awaiting payment`
          }
        />
        <Tile label="Cash flow this month" value={gbp(overview.cashFlowThisMonth)} sub={`Money in — ${overview.monthLabel}`} />
      </div>

      {/* Unpaid invoices — short list of outstanding receivables (WEB-477) */}
      {overview.unpaid.length > 0 ? (
        <section className="mt-6 overflow-hidden rounded-[18px] border border-line bg-paper">
          <div className="flex items-baseline justify-between px-5 pt-5">
            <h2 className="text-[13px] font-semibold text-ink">Unpaid invoices</h2>
            <Link href="/dashboard/invoices" className="text-[13px] text-brand-600 hover:underline">
              All invoices →
            </Link>
          </div>
          <table className="mt-3 w-full text-left">
            <thead>
              <tr className="text-[12px] text-faint">
                <th className="px-5 py-3 font-medium">Customer</th>
                <th className="hidden px-5 py-3 font-medium sm:table-cell">Sent</th>
                <th className="px-5 py-3 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {overview.unpaid.map((inv) => (
                <tr
                  key={inv.id}
                  className="transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg"
                >
                  <td className="px-5 py-3 text-[13px] text-ink">
                    <Link href={`/dashboard/invoices/${inv.id}`} className="hover:underline">
                      {inv.customer}
                    </Link>
                  </td>
                  <td className="hidden px-5 py-3 text-[13px] text-faint sm:table-cell">
                    {inv.date ? new Date(inv.date).toLocaleDateString("en-GB") : "—"}
                  </td>
                  <td className="px-5 py-3 text-right text-[13px] text-ink">{gbp(inv.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-5 pb-5" />
        </section>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Payout balance */}
        <section className="rounded-[18px] border border-line bg-paper p-5">
          <h2 className="text-[13px] font-semibold text-ink">Payout balance</h2>
          <dl className="mt-3 space-y-2.5">
            <div className="flex justify-between">
              <dt className="text-[13px] text-muted">Available now</dt>
              <dd className="text-[13px] font-medium text-ink">{gbp(balance.availableNow)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[13px] text-muted">Pending / held</dt>
              <dd className="text-[13px] text-ink">{gbp(balance.pendingHeld)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2.5">
              <dt className="text-[13px] text-muted">Lifetime paid out</dt>
              <dd className="text-[13px] text-ink">{gbp(balance.lifetimePaid)}</dd>
            </div>
          </dl>
          <MoneyTools
            availableNow={balance.availableNow}
            minPounds={MIN_CASHOUT_PENCE / 100}
            history={history.map((h) => ({
              source: h.source,
              amount: h.amount,
              paidAt: h.paidAt,
              transferId: h.transferId,
            }))}
            earnings={{ moneyIn: earnings.moneyIn, net: earnings.net, paidCount: earnings.paidCount }}
          />
        </section>

        {/* Payout history */}
        <section className="overflow-hidden rounded-[18px] border border-line bg-paper lg:col-span-2">
          <div className="flex items-baseline justify-between px-5 pt-5">
            <h2 className="text-[13px] font-semibold text-ink">Payout history</h2>
            <Link href="/dashboard/invoices" className="text-[13px] text-brand-600 hover:underline">
              Invoice ledger →
            </Link>
          </div>
          {history.length === 0 ? (
            <p className="px-5 py-10 text-center text-[13px] text-faint">No payouts yet.</p>
          ) : (
            <table className="mt-3 w-full text-left">
              <thead>
                <tr className="text-[12px] text-faint">
                  <th className="px-5 py-3 font-medium">Source</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                  <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Paid</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={`${h.source}-${h.rowId}`} className="transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg">
                    <td className="px-5 py-3 text-[13px] capitalize text-ink">{h.source}</td>
                    <td className="px-5 py-3 text-right text-[13px] text-ink">{gbp(h.amount)}</td>
                    <td className="hidden px-5 py-3 text-right text-[13px] text-faint sm:table-cell">
                      {h.paidAt ? new Date(h.paidAt).toLocaleDateString("en-GB") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </Page>
  );
}
