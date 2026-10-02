"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Download, ArrowRight, Copy } from "@/lib/icons";
import { QUOTE_STAGE_META, type QuoteRow, type QuoteStage } from "@/lib/quotes-types";
import { StatusBadge } from "./StatusBadge";
import { RowMenu, RowDots, CMItem } from "./ContextMenu";
import DisplayProperties from "./DisplayProperties";
import { useColumnVisibility, type ColumnDef } from "@/lib/use-column-visibility";
import { T_TABLE, TH, TD, ICON_CELL, rowClass } from "@/lib/table";

const STAGES: QuoteStage[] = ["estimate", "official"];

const QUOTE_COLUMNS: ColumnDef[] = [
  { key: "customer", label: "Customer", always: true },
  { key: "stage", label: "Stage" },
  { key: "value", label: "Value" },
  { key: "date", label: "Date" },
];

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);
}

/** Copy an absolute app link to the clipboard (row-menu "Copy link"). */
function copyLink(path: string) {
  void navigator.clipboard?.writeText(window.location.origin + path);
}

export default function QuotesTable({ rows }: { rows: QuoteRow[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<QuoteStage | "all">("all");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (stage !== "all" && r.stage !== stage) return false;
      if (term && !r.customer.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [rows, q, stage]);

  function exportCsv() {
    const headers = ["Customer", "Stage", "Value", "Invoiced", "Date"];
    const lines = filtered.map((r) =>
      [r.customer, QUOTE_STAGE_META[r.stage].label, r.value, r.invoiced ? "yes" : "no", r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-GB") : ""]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "quotes.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const chips: { key: QuoteStage | "all"; label: string }[] = [
    { key: "all", label: "All" },
    ...STAGES.map((s) => ({ key: s, label: QUOTE_STAGE_META[s].label })),
  ];

  const { isVisible, toggle, reset } = useColumnVisibility("quotes", QUOTE_COLUMNS);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 focus-within:border-ink/40">
          <Search className="h-4 w-4 text-faint" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customer" className="w-52 bg-transparent text-[13px] text-ink outline-none placeholder:text-faint" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.key}
              onClick={() => setStage(c.key)}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                stage === c.key ? "bg-ink text-paper" : "border border-line bg-paper text-muted hover:bg-canvas"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          {/* WEB-418 — icon-only sliders toggle (no standalone "Display" text pill). */}
          <DisplayProperties columns={QUOTE_COLUMNS} isVisible={isVisible} toggle={toggle} reset={reset} label={false} />
          <button onClick={exportCsv} className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink">
            <Download className="h-4 w-4" /> Export
          </button>
        </div>
      </div>

      <div className="mt-4">
        <table className={T_TABLE}>
          <thead>
            <tr className="text-faint">
              <th className={TH}>Customer</th>
              {isVisible("stage") ? <th className={TH}>Stage</th> : null}
              {isVisible("value") ? <th className={`${TH} hidden text-right sm:table-cell`}>Value</th> : null}
              {isVisible("date") ? <th className={`${TH} hidden text-right md:table-cell`}>Date</th> : null}
              <th className="w-8 px-2" />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={5} className="px-5 py-12 text-center text-[13px] text-faint">No quotes match these filters.</td></tr>
            ) : (
              filtered.map((r) => {
                const chip = QUOTE_STAGE_META[r.stage];
                const rowMenu = (
                  <>
                    <CMItem icon={ArrowRight} onSelect={() => router.push(`/dashboard/quotes/${r.id}`)}>
                      Open
                    </CMItem>
                    <CMItem icon={Copy} onSelect={() => copyLink(`/dashboard/quotes/${r.id}`)}>
                      Copy link
                    </CMItem>
                  </>
                );
                return (
                  <RowMenu key={r.id} menu={rowMenu} width={210}>
                  <tr onClick={() => router.push(`/dashboard/quotes/${r.id}`)} className={rowClass()}>
                    <td className={`${TD} text-ink max-md:text-[15px] max-md:font-medium`}>
                      {r.customer}
                      {/* Phones: the amount and date ride under the name. */}
                      <span className="mt-0.5 block text-[13px] font-normal text-muted tabular-nums md:hidden">
                        {[r.value ? gbp(r.value) : null, r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : null].filter(Boolean).join(" · ")}
                      </span>
                    </td>
                    {isVisible("stage") ? (
                      <td className={TD}>
                        <StatusBadge {...chip} />
                        {r.invoiced ? <StatusBadge kind="done" label="Invoiced" size="sm" className="ml-3" /> : null}
                      </td>
                    ) : null}
                    {isVisible("value") ? (
                      <td className={`${TD} text-right text-ink tabular-nums hidden md:table-cell`}>{r.value ? gbp(r.value) : "—"}</td>
                    ) : null}
                    {isVisible("date") ? (
                      <td className={`${TD} text-right text-faint tabular-nums hidden md:table-cell`}>{r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—"}</td>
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
      <p className="mt-3 text-[13px] text-faint">{filtered.length} of {rows.length} {rows.length === 1 ? "quote" : "quotes"}</p>
    </div>
  );
}
