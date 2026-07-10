"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Download } from "@/lib/icons";
import { requestPayout } from "@/app/dashboard/money/actions";
import { type CashoutResult } from "@/lib/money-types";

type HistoryRow = { source: string; amount: number; paidAt: string | null; transferId: string | null };
type Earnings = { moneyIn: number; net: number; paidCount: number };

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: 2 }).format(n);
}

function describe(res: CashoutResult, minPounds: number): { ok: boolean; text: string } {
  if (res.ok) {
    const base = `Paid out ${gbp(res.transferredPence / 100)} (${res.rowsPaid} item${res.rowsPaid === 1 ? "" : "s"}).`;
    return { ok: true, text: res.rowsFailed > 0 ? `${base} ${res.rowsFailed} couldn't be sent — try again shortly.` : base };
  }
  switch (res.error) {
    case "connect_not_ready":
      return { ok: false, text: "Finish your Stripe Connect setup in Settings before cashing out." };
    case "below_minimum":
      return { ok: false, text: `You need at least ${gbp((res.minPence ?? minPounds * 100) / 100)} to cash out.` };
    case "no_eligible_balance":
      return { ok: false, text: "Nothing available to pay out yet." };
    case "unauthorized":
      return { ok: false, text: "You don't have permission to cash out." };
    default:
      return { ok: false, text: "Couldn't cash out just now. Please try again." };
  }
}

/**
 * Cash-out + ledger export for the Money tab (WEB-65). Cash-out calls the
 * request-payout edge fn behind a confirm; export dumps the payout ledger to CSV.
 */
export default function MoneyTools({
  availableNow,
  minPounds,
  history,
  earnings,
}: {
  availableNow: number;
  minPounds: number;
  history: HistoryRow[];
  earnings: Earnings;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // WEB-324 — new payments no longer accrue a platform balance (destination charges land
  // direct in the bank). Cash-out is now LEGACY-only: show it solely while there's still an
  // eligible balance from before the cutover; hide it entirely once that balance is zero.
  const hasBalance = availableNow > 0;
  const canCashOut = availableNow >= minPounds;

  function cashOut() {
    if (!window.confirm(`Pay out ${gbp(availableNow)} to your bank now?`)) return;
    setMsg(null);
    start(async () => {
      const res = await requestPayout();
      setMsg(describe(res, minPounds));
      if (res.ok) router.refresh();
    });
  }

  function exportCsv() {
    const rows = [
      ["Section", "Field", "Value", "Date", "Transfer ID"],
      ["Summary", "Money in", String(earnings.moneyIn), "", ""],
      ["Summary", "Your earnings", String(earnings.net), "", ""],
      ["Summary", "Paid invoices", String(earnings.paidCount), "", ""],
      ["Summary", "Available to pay out", String(availableNow), "", ""],
      ...history.map((h) => [
        "Payout",
        h.source,
        String(h.amount),
        h.paidAt ? new Date(h.paidAt).toLocaleDateString("en-GB") : "",
        h.transferId ?? "",
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "payouts.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mt-4">
      <div className="flex flex-col gap-2.5">
        {hasBalance ? (
          <button
            onClick={cashOut}
            disabled={pending || !canCashOut}
            className="flex h-[44px] items-center justify-center gap-2 rounded-full bg-brand-500 text-[13px] font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {canCashOut ? `Cash out ${gbp(availableNow)}` : "Cash out"}
          </button>
        ) : null}
        <button
          onClick={exportCsv}
          className="flex h-[44px] items-center justify-center gap-2 rounded-full border border-line bg-paper text-[13px] font-medium text-ink hover:bg-canvas"
        >
          <Download className="h-4 w-4" /> Export ledger (CSV)
        </button>
      </div>
      {hasBalance && !canCashOut ? (
        <p className="mt-3 text-[12px] text-faint">Minimum cash-out is {gbp(minPounds)}.</p>
      ) : null}
      {msg ? (
        <p className={`mt-3 text-[13px] ${msg.ok ? "text-green-600" : "text-red-600"}`}>{msg.text}</p>
      ) : null}
    </div>
  );
}
