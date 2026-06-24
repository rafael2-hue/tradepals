"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, Download, ArrowRight, Circle, Copy } from "@/lib/icons";
import { INVOICE_STATUS_META, type InvoiceRow, type InvoiceStatus } from "@/lib/invoices-types";
import { sendInvoice, markInvoicePaid } from "@/app/dashboard/invoices/actions";
import { StatusBadge } from "./StatusBadge";
import { ContextMenu, CMItem, CMSub, RowDots, useContextMenu } from "./ContextMenu";
import { useAuth } from "./AuthProvider";

const STATUSES: InvoiceStatus[] = ["unpaid", "invoiced", "paid", "refunded"];

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);
}

/** Copy an absolute app link to the clipboard (row-menu "Copy link"). */
function copyLink(path: string) {
  void navigator.clipboard?.writeText(window.location.origin + path);
}

export default function InvoicesTable({ rows }: { rows: InvoiceRow[] }) {
  const router = useRouter();
  const { can } = useAuth();
  const [, start] = useTransition();
  const menu = useContextMenu<InvoiceRow>();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });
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
    const headers = ["Customer", "Status", "Amount", "Date"];
    const lines = filtered.map((r) =>
      [r.customer, INVOICE_STATUS_META[r.status].label, r.amount, r.date ? new Date(r.date).toLocaleDateString("en-GB") : ""]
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
            className="w-52 bg-transparent text-[13px] text-ink outline-none placeholder:text-faint"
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

      <div className="mt-4">
        <table className="w-full text-left">
          <thead>
            <tr className="text-[12px] text-faint">
              <th className="px-5 py-3 font-medium">Customer</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Amount</th>
              <th className="hidden px-5 py-3 text-right font-medium md:table-cell">Date</th>
              <th className="w-8 px-2" />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-[13px] text-faint">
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
                    onContextMenu={(e) => menu.openAt(e, r)}
                    className="group cursor-pointer transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg"
                  >
                    <td className="px-5 py-3.5 text-[13px] text-ink">{r.customer}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge {...chip} />
                    </td>
                    <td className="hidden px-5 py-3.5 text-right text-[13px] text-ink sm:table-cell">
                      {r.amount ? gbp(r.amount) : "—"}
                    </td>
                    <td className="hidden px-5 py-3.5 text-right text-[13px] text-faint md:table-cell">
                      {r.date ? new Date(r.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—"}
                    </td>
                    <td className="px-2 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <RowDots onOpen={(e) => menu.openAt(e, r)} />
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

      {(() => {
        const r = menu.row;
        if (!r) return null;
        return (
          <ContextMenu pos={menu.pos} onClose={menu.close} width={210}>
            <CMItem icon={ArrowRight} onSelect={() => router.push(`/dashboard/invoices/${r.id}`)}>
              Open
            </CMItem>
            {can("view_financials") ? (
              <CMSub icon={Circle} label="Status" preview={INVOICE_STATUS_META[r.status].label}>
                {r.status === "unpaid" ? (
                  <CMItem onSelect={() => run(() => sendInvoice(r.id))}>Send invoice</CMItem>
                ) : null}
                {r.status !== "paid" ? (
                  <CMItem onSelect={() => run(() => markInvoicePaid(r.id))}>Mark as paid</CMItem>
                ) : null}
              </CMSub>
            ) : null}
            <CMItem icon={Copy} onSelect={() => copyLink(`/dashboard/invoices/${r.id}`)}>
              Copy link
            </CMItem>
          </ContextMenu>
        );
      })()}
    </div>
  );
}
