import Link from "next/link";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { getEarnings } from "@/lib/finances";
import { getPayoutBalance, getPayoutHistory } from "@/lib/payouts";
import { MIN_CASHOUT_PENCE } from "@/app/dashboard/money/actions";
import MoneyTools from "@/components/dashboard/MoneyTools";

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
    <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <p className="text-[13px] text-faint">{label}</p>
      <p className="mt-1.5 text-[24px] font-medium tracking-[-0.02em] text-ink">{value}</p>
      {sub ? <p className="mt-0.5 text-[12px] text-faint">{sub}</p> : null}
    </div>
  );
}

export default async function MoneyPage() {
  await requireTabAccess("/dashboard/money");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const [earnings, balance, history] = await Promise.all([
    getEarnings(ctx),
    getPayoutBalance(ctx),
    getPayoutHistory(ctx),
  ]);

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Money &amp; payouts</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Your earnings and Stripe payouts. Bank details live in{" "}
          <Link href="/dashboard/settings" className="text-brand-600 hover:underline">
            Settings
          </Link>
          .
        </p>
      </header>

      {/* Earnings — money in, your share, available to pay out (no fee line — WEB-60) */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Tile label="Money in" value={gbp(earnings.moneyIn)} sub={`${earnings.paidCount} paid invoices`} />
        <Tile label="Your earnings" value={gbp(earnings.net)} />
        <Tile label="Available to pay out" value={gbp(balance.availableNow)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Payout balance */}
        <section className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
          <h2 className="text-[15px] font-semibold text-ink">Payout balance</h2>
          <dl className="mt-3 space-y-2.5">
            <div className="flex justify-between">
              <dt className="text-[14px] text-muted">Available now</dt>
              <dd className="text-[14px] font-medium text-ink">{gbp(balance.availableNow)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[14px] text-muted">Pending / held</dt>
              <dd className="text-[14px] text-ink">{gbp(balance.pendingHeld)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2.5">
              <dt className="text-[14px] text-muted">Lifetime paid out</dt>
              <dd className="text-[14px] text-ink">{gbp(balance.lifetimePaid)}</dd>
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
        <section className="overflow-hidden rounded-[22px] border border-line bg-paper shadow-soft lg:col-span-2">
          <div className="flex items-baseline justify-between px-5 pt-5">
            <h2 className="text-[15px] font-semibold text-ink">Payout history</h2>
            <Link href="/dashboard/invoices" className="text-[13px] text-brand-600 hover:underline">
              Invoice ledger →
            </Link>
          </div>
          {history.length === 0 ? (
            <p className="px-5 py-10 text-center text-[14px] text-faint">No payouts yet.</p>
          ) : (
            <table className="mt-3 w-full text-left">
              <thead>
                <tr className="border-b border-line text-[12px] uppercase tracking-wide text-faint">
                  <th className="px-5 py-3 font-medium">Source</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                  <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Paid</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={`${h.source}-${h.rowId}`} className="border-b border-line last:border-0">
                    <td className="px-5 py-3 text-[14px] capitalize text-ink">{h.source}</td>
                    <td className="px-5 py-3 text-right text-[15px] text-ink">{gbp(h.amount)}</td>
                    <td className="hidden px-5 py-3 text-right text-[14px] text-faint sm:table-cell">
                      {h.paidAt ? new Date(h.paidAt).toLocaleDateString("en-GB") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
