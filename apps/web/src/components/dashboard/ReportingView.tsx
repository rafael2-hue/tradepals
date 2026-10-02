"use client";

import { Download } from "@/lib/icons";
import { useRouter } from "next/navigation";
import {
  type ReportData,
  type RangeKey,
  type Granularity,
  RANGE_LABEL,
  GRANULARITIES,
} from "@/lib/reporting-types";

function gbp(n: number, dp = 0): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: dp,
    minimumFractionDigits: dp,
  }).format(n);
}

function Tile({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className={`${className} min-w-0 rounded-[18px] border border-line bg-paper p-3.5 sm:p-5`}>
      <p className="truncate text-[12px] text-faint sm:text-[13px]">{label}</p>
      <p className="mt-1.5 text-[20px] font-medium tracking-[-0.02em] text-ink">{value}</p>
    </div>
  );
}

export default function ReportingView({ data }: { data: ReportData }) {
  const { totals, series, funnel, certs, staff, range, granularity, avgTimeToPaidDays } = data;
  const router = useRouter();
  const maxRevenue = Math.max(1, ...series.map((m) => m.revenue));
  const topFunnel = Math.max(1, funnel[0]?.count ?? 1);
  const conversion = funnel[0]?.count ? Math.round((funnel[2].count / funnel[0].count) * 100) : 0;
  const showBarValues = series.length <= 12;
  // Buckets are always present (one per period), initialised to 0 — so an
  // account with no takings still has a full series of zero-revenue points.
  // Treat the period as empty when nothing rounds to at least £1, so we show a
  // clean empty state instead of an invisible flat axis + stray "£0" labels.
  const hasRevenue = series.some((m) => Math.round(m.revenue) >= 1);

  function go(next: { range?: RangeKey; gran?: Granularity }) {
    const params = new URLSearchParams();
    params.set("range", next.range ?? range);
    params.set("gran", next.gran ?? granularity);
    router.push(`/dashboard/reporting?${params.toString()}`);
  }

  function exportCsv() {
    const rows = [
      ["Report", "Metric", "Value"],
      ["Totals", "Money in (all time)", String(totals.moneyIn)],
      ["Totals", "This month", String(totals.thisMonth)],
      ["Totals", "Outstanding", String(totals.outstanding)],
      ["Totals", "Paid jobs", String(totals.paidCount)],
      ["Totals", "Avg time to paid (days)", avgTimeToPaidDays != null ? String(avgTimeToPaidDays) : ""],
      ...series.map((m) => [`Revenue (${granularity})`, m.label, String(m.revenue)]),
      ...funnel.map((f) => ["Funnel", f.label, String(f.count)]),
      ["Certificates", "Completed", String(certs.completed)],
      ["Certificates", "Outstanding", String(certs.outstanding)],
      ...staff.map((s) => [`Staff: ${s.name}`, "Revenue / completed", `${s.revenue} / ${s.completed}`]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2.5 max-md:justify-between">
        <select
          value={range}
          onChange={(e) => go({ range: e.target.value as RangeKey })}
          className="rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] text-muted outline-none"
        >
          {(Object.keys(RANGE_LABEL) as RangeKey[]).map((r) => (
            <option key={r} value={r}>
              {RANGE_LABEL[r]}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1 rounded-full border border-line bg-paper p-0.5">
          {GRANULARITIES.map((g) => (
            <button
              key={g}
              onClick={() => go({ gran: g })}
              className={`rounded-full px-3 py-1 text-[13px] font-medium capitalize transition-colors ${
                granularity === g ? "bg-ink text-paper" : "text-muted hover:text-ink"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
        <button
          onClick={exportCsv}
          className="flex items-center max-md:hidden gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink"
        >
          <Download className="h-4 w-4" /> Export
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-5">
        <Tile label="Money in (all time)" value={gbp(totals.moneyIn)} />
        <Tile label="This month" value={gbp(totals.thisMonth)} />
        <Tile label="Outstanding" value={gbp(totals.outstanding)} />
        <Tile label="Paid jobs" value={String(totals.paidCount)} />
        <Tile
          className="max-lg:col-span-2 lg:col-span-1"
          label="Avg time to paid"
          value={avgTimeToPaidDays != null ? `${avgTimeToPaidDays} day${avgTimeToPaidDays === 1 ? "" : "s"}` : "—"}
        />
      </div>

      {/* Revenue over time */}
      <section className="rounded-[18px] border border-line bg-paper p-5 sm:p-6">
        <h2 className="text-[13px] font-semibold text-ink">Revenue — {RANGE_LABEL[range]}</h2>
        {!hasRevenue ? (
          <div className="mt-5 flex h-44 flex-col items-center justify-center gap-1 text-center">
            <p className="text-[13px] font-medium text-muted">No revenue in this period yet</p>
            <p className="text-[12px] text-faint">Paid invoices will show up here once money comes in.</p>
          </div>
        ) : (
          <div className="mt-5 flex h-44 items-end gap-2 overflow-x-auto pb-1">
            {series.map((m, i) => (
              <div key={`${m.label}-${i}`} className="flex min-w-[26px] flex-1 flex-col items-center gap-2">
                <span className="h-4 text-[11px] text-faint">{showBarValues && Math.round(m.revenue) >= 1 ? gbp(m.revenue) : ""}</span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-lg bg-ink"
                    style={{ height: `${Math.max(2, (m.revenue / maxRevenue) * 100)}%` }}
                    title={`${m.label}: ${gbp(m.revenue)}`}
                  />
                </div>
                <span className="max-w-full truncate text-[11px] text-muted">{m.label}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Conversion funnel */}
        <section className="rounded-[18px] border border-line bg-paper p-5 sm:p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[13px] font-semibold text-ink">Conversion funnel</h2>
            <span className="text-[13px] text-muted">{conversion}% quote → paid</span>
          </div>
          <div className="mt-4 space-y-3">
            {funnel.map((f) => (
              <div key={f.key}>
                <div className="flex justify-between text-[13px]">
                  <span className="text-ink">{f.label}</span>
                  <span className="text-muted">{f.count}</span>
                </div>
                <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-canvas">
                  <div
                    className="h-full rounded-full bg-ink"
                    style={{ width: `${(f.count / topFunnel) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Cert throughput */}
        <section className="rounded-[18px] border border-line bg-paper p-5 sm:p-6">
          <h2 className="text-[13px] font-semibold text-ink">Certificates</h2>
          <div className="mt-4 flex items-center gap-6">
            <div>
              <p className="text-[22px] font-medium text-ink">{certs.completed}</p>
              <p className="text-[13px] text-faint">Completed</p>
            </div>
            <div>
              <p className="text-[22px] font-medium text-ink">{certs.outstanding}</p>
              <p className="text-[13px] text-faint">Outstanding</p>
            </div>
            <div>
              <p className="text-[22px] font-medium text-ink">{certs.total}</p>
              <p className="text-[13px] text-faint">Total</p>
            </div>
          </div>
        </section>
      </div>

      {/* Per-staff performance */}
      {staff.length > 0 ? (
        <section className="overflow-hidden rounded-[18px] border border-line bg-paper">
          <h2 className="px-5 pt-5 text-[13px] font-semibold text-ink">Per-staff performance</h2>
          <table className="mt-3 w-full text-left">
            <thead>
              <tr className="text-[12px] text-faint">
                <th className="px-5 py-3 font-medium">Member</th>
                <th className="px-5 py-3 text-right font-medium">Jobs completed</th>
                <th className="px-5 py-3 text-right font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {staff.map((s) => (
                <tr key={s.id} className="transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg">
                  <td className="px-5 py-3.5 text-[13px] text-ink">{s.name}</td>
                  <td className="px-5 py-3.5 text-right text-[13px] text-muted">{s.completed}</td>
                  <td className="px-5 py-3.5 text-right text-[13px] text-ink">{gbp(s.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </div>
  );
}
