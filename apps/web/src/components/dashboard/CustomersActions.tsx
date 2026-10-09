"use client";

import { useMemo } from "react";
import { SlidersHorizontal, Download, Check } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { useCustomersFilter } from "./CustomersFilter";
import { ColumnOptions } from "./DisplayProperties";
import { useColumnVisibility } from "@/lib/use-column-visibility";
import { customersColumns } from "@/lib/table-columns";
import Tip from "./Tip";

/**
 * Customers header filter / view button (WEB-113 / WEB-245) — the round sliders
 * icon next to "Create A New Customer". Holds the tag filter + Export (list
 * controls collapse into the header cluster, not inline in the content — rule #11).
 */
const ITEM = "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-canvas hover:text-ink";

export default function CustomersActions() {
  const { customers, canViewMoney, allTags, tag, setTag } = useCustomersFilter();
  // Column show/hide (WEB-418) — shared with the table via the per-table store.
  const columns = useMemo(() => customersColumns(canViewMoney), [canViewMoney]);
  const { isVisible, toggle, reset } = useColumnVisibility("customers", columns);

  function exportCsv() {
    const headers = ["Name", "Email", "Phone", "Address", "Tag", "Jobs", "Lifetime value", "Last activity"];
    const lines = customers.map((c) =>
      [
        c.name,
        c.email ?? "",
        c.phone ?? "",
        c.address,
        (c.tags ?? []).join("; "),
        c.jobCount,
        canViewMoney ? c.lifetimeValue : "",
        c.lastActivity ? new Date(c.lastActivity).toLocaleDateString("en-GB") : "",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "customers.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Menu>
      <MenuButton
        aria-label="Filter & view"
        className="group/tip relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink data-[open]:bg-ink/5 data-[open]:text-ink"
      >
        <SlidersHorizontal className="h-4 w-4" strokeWidth={2} />
        {tag ? <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-ink" /> : null}
        <Tip label="Filter & view" align="end" />
      </MenuButton>
      <MenuItems align="end" width={220} closeOnClick={false} className="p-1.5">
        {allTags.length > 0 ? (
          <>
            <div className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-faint">Filter by tag</div>
            <button onClick={() => setTag(null)} className={ITEM}>
              All customers
              {tag === null ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
            </button>
            {allTags.map((t) => (
              <button key={t} onClick={() => setTag(tag === t ? null : t)} className={ITEM}>
                {t}
                {tag === t ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
              </button>
            ))}
          </>
        ) : null}
        {/* Display / column options (WEB-418) — folded into this sliders toggle. */}
        <ColumnOptions columns={columns} isVisible={isVisible} toggle={toggle} reset={reset} />
        <button
          onClick={exportCsv}
          className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-muted transition-colors hover:bg-canvas hover:text-ink"
        >
          <Download className="h-4 w-4" strokeWidth={2} /> Export CSV
        </button>
      </MenuItems>
    </Menu>
  );
}
