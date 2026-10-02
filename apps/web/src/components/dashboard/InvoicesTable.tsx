"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, Download, ArrowRight, Circle, Copy } from "@/lib/icons";
import { INVOICE_STATUS_META, type InvoiceRow, type InvoiceStatus } from "@/lib/invoices-types";
import { sendInvoice, markInvoicePaid } from "@/app/dashboard/invoices/actions";
import { StatusBadge } from "./StatusBadge";
import { RowMenu, RowDots, CMItem, CMSub } from "./ContextMenu";
import { useAuth } from "./AuthProvider";
import DisplayProperties from "./DisplayProperties";
import { useColumnVisibility, type ColumnDef } from "@/lib/use-column-visibility";
import { T_TABLE, TH, TD, ICON_CELL, rowClass } from "@/lib/table";

const STATUSES: InvoiceStatus[] = ["unpaid", "invoiced", "paid", "refunded"];

const INVOICE_COLUMNS: ColumnDef[] = [
  { key: "customer", label: "Customer", always: true },
  { key: "status", label: "Status" },
  { key: "amount", label: "Amount" },
  { key: "date", label: "Date" },
];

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

  const { isVisible, toggle, reset } = useColumnVisibility("invoices", INVOICE_COLUMNS);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 focus-within:border-ink/40">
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
                status === c.key ? "bg-ink text-paper" : "border border-line bg-paper text-muted hover:bg-canvas"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          {/* WEB-418 — icon-only sliders toggle (no standalone "Display" text pill). */}
          <DisplayProperties columns={INVOICE_COLUMNS} isVisible={isVisible} toggle={toggle} reset={reset} label={false} />
          <button
            onClick={exportCsv}
            className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink"
          >
            <Download className="h-4 w-4" /> Export
          </button>
        </div>
      </div>

      <div className="mt-4">
        <table className={T_TABLE}>
          <thead>
            <tr className="text-faint">
              <th className={TH}>Customer</th>
              {isVisible("status") ? <th className={TH}>Status</th> : null}
              {isVisible("amount") ? <th className={`${TH} hidden text-right sm:table-cell`}>Amount</th> : null}
              {isVisible("date") ? <th className={`${TH} hidden text-right md:table-cell`}>Date</th> : null}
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
                const rowMenu = (
                  <>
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
                  </>
                );
                return (
                  <RowMenu key={r.id} menu={rowMenu} width={210}>
                  <tr
                    onClick={() => router.push(`/dashboard/invoices/${r.id}`)}
                    className={rowClass()}
                  >
                    <td className={`${TD} text-ink max-md:text-[15px] max-md:font-medium`}>
                      {r.customer}
                      {/* Phones: the amount and date ride under the name. */}
                      <span className="mt-0.5 block text-[13px] font-normal text-muted tabular-nums md:hidden">
                        {[r.amount ? gbp(r.amount) : null, r.date ? new Date(r.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : null].filter(Boolean).join(" · ")}
                      </span>
                    </td>
                    {isVisible("status") ? (
                      <td className={TD}>
                        <StatusBadge {...chip} />
                      </td>
                    ) : null}
                    {isVisible("amount") ? (
                      <td className={`${TD} text-right text-ink tabular-nums hidden md:table-cell`}>
                        {r.amount ? gbp(r.amount) : "—"}
                      </td>
                    ) : null}
                    {isVisible("date") ? (
                      <td className={`${TD} text-right text-faint tabular-nums hidden md:table-cell`}>
                        {r.date ? new Date(r.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—"}
                      </td>
                    ) : null}
                    <td className={`${ICON_CELL} text-right`} onClick={(e) => e.stopPropagation()}>
                      <RowDots menu={rowMenu} />
                    </td>
                  </tr>
                  </RowMenu>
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
