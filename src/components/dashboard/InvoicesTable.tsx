"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Download } from "lucide-react";
import { INVOICE_STATUS_META, type InvoiceRow, type InvoiceStatus } from "@/lib/invoices-types";

const STATUSES: InvoiceStatus[] = ["unpaid", "invoiced", "paid", "refunded"];

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);
}

export default function InvoicesTable({ rows }: { rows: InvoiceRow[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<InvoiceStatus | "all">("all");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (term && !r.customer.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [rows, q, status]);

  const totalOutstanding = filtered
    .filter((r) => r.status === "invoiced" || r.status === "unpaid")
    .reduce((s, r) => s + r.amount, 0);

  function exportCsv() {
    const headers = ["Customer", "Status", "Amount", "Commission (2.9%)", "Date"];
    const lines = filtered.map((r) =>
      [r.customer, INVOICE_STATUS_META[r.status].label, r.amount, r.commission, r.date ? new Date(r.date).toLocaleDateString("en-GB") : ""]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "invoices.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const chips: { key: InvoiceStatus | "all"; label: string }[] = [
    { key: "all", label: "All" },
    ...STATUSES.map((s) => ({ key: s, label: INVOICE_STATUS_META[s].label })),
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 focus-within:border-brand-400">
          <Search className="h-4 w-4 text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search customer"
            className="w-52 bg-transparent text-[14px] text-ink outline-none placeholder:text-faint"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.key}
              onClick={() => setStatus(c.key)}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                status === c.key ? "bg-ink text-white" : "border border-line bg-paper text-muted hover:bg-canvas"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <button
          onClick={exportCsv}
          className="ml-auto flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink"
        >
          <Download className="h-4 w-4" /> Export
        </button>
      </div>

      <div className="mt-4 overflow-hidden rounded-[26px] border border-line bg-paper shadow-soft">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-line text-[12px] uppercase tracking-wide text-faint">
              <th className="px-5 py-3 font-medium">Customer</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Amount</th>
              <th className="hidden px-5 py-3 text-right font-medium md:table-cell">Commission</th>
              <th className="hidden px-5 py-3 text-right font-medium md:table-cell">Date</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-[14px] text-faint">
                  No invoices match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const chip = INVOICE_STATUS_META[r.status];
                return (
                  <tr
                    key={r.id}
                    onClick={() => router.push(`/dashboard/invoices/${r.id}`)}
                    className="cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-canvas"
                  >
                    <td className="px-5 py-3.5 text-[15px] text-ink">{r.customer}</td>
                    <td className="px-5 py-3.5">
                      <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${chip.tone}`}>{chip.label}</span>
                    </td>
                    <td className="hidden px-5 py-3.5 text-right text-[15px] text-ink sm:table-cell">
                      {r.amount ? gbp(r.amount) : "—"}
                    </td>
                    <td className="hidden px-5 py-3.5 text-right text-[14px] text-muted md:table-cell">
                      {r.commission ? gbp(r.commission) : "—"}
                    </td>
                    <td className="hidden px-5 py-3.5 text-right text-[14px] text-faint md:table-cell">
                      {r.date ? new Date(r.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-[13px] text-faint">
        {filtered.length} of {rows.length} · {gbp(totalOutstanding)} outstanding
      </p>
    </div>
  );
}
