"use client";

import { useMemo } from "react";
import { Filter, SlidersHorizontal, Download } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { useJobsFilter, type JobsView } from "./JobsFilter";
import { JOB_STATUS_META, JOB_STATUS_ORDER, type JobRow, type JobStatus } from "@/lib/jobs-types";
import { ColumnOptions } from "./DisplayProperties";
import { useColumnVisibility } from "@/lib/use-column-visibility";
import { jobsColumns } from "@/lib/table-columns";
import Tip from "./Tip";

/**
 * Jobs header action cluster (WEB-113): Filter + View/Display round buttons that
 * hold what used to be the inline toolbar (status chips, staff, List/Board,
 * Export). Sits in the PageHeader's right cluster; reads shared state from
 * JobsFilter so the table/board react.
 */
const chips: { key: JobStatus | "all"; label: string }[] = [
  { key: "all", label: "All" },
  ...JOB_STATUS_ORDER.map((s) => ({ key: s, label: JOB_STATUS_META[s].label })),
];
const ROUND =
  "group/tip relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink data-[open]:bg-ink/5 data-[open]:text-ink";

function exportRows(list: JobRow[], canViewMoney: boolean) {
  const headers = ["Job", "Customer", "Address", "Status", "Assigned to", "Value", "Date"];
  const lines = list.map((r) =>
    [
      // WEB-385 — the Job column is the title only; Customer is its own column beside it.
      r.jobSummary || "Untitled job",
      r.customer,
      r.address,
      JOB_STATUS_META[r.status].label,
      r.assignedName,
      canViewMoney ? r.value : "",
      r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-GB") : "",
    ]
      .map((c) => `"${String(c).replace(/"/g, '""')}"`)
      .join(","),
  );
  const csv = [headers.join(","), ...lines].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "jobs.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export default function JobsToolbar() {
  const f = useJobsFilter();
  // Column show/hide (WEB-418) — shared with the table via the per-table store, so
  // toggling here reflects in the list body live.
  const columns = useMemo(() => jobsColumns(f.isAdmin, f.canViewMoney), [f.isAdmin, f.canViewMoney]);
  const { isVisible, toggle, reset } = useColumnVisibility("jobs", columns);
  return (
    <>
      <Menu>
        <MenuButton aria-label="Filter" className={ROUND}>
          <span className="relative flex">
            <Filter className="h-4 w-4" strokeWidth={2} />
            {f.activeFilterCount ? (
              <span className="absolute -right-1.5 -top-1.5 h-1.5 w-1.5 rounded-full bg-ink" />
            ) : null}
          </span>
          <Tip label="Filter" align="end" />
        </MenuButton>
        <MenuItems align="end" width={250} closeOnClick={false} className="p-3">
          <p className="px-1 pb-1.5 text-[11px] font-medium text-faint">Stage</p>
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <button
                key={c.key}
                onClick={() => f.setStatus(c.key)}
                className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  f.status === c.key ? "bg-ink text-paper" : "text-muted hover:bg-ink/5 hover:text-ink"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 px-1 text-[13px] text-muted">
            <input
              type="checkbox"
              checked={f.unpaidOnly}
              onChange={(e) => f.setUnpaidOnly(e.target.checked)}
              className="h-4 w-4 accent-ink"
            />
            Unpaid only
          </label>
          {f.isAdmin && f.staff.length > 0 ? (
            <div className="mt-3">
              <p className="px-1 pb-1.5 text-[11px] font-medium text-faint">Staff</p>
              <select
                value={f.staffFilter}
                onChange={(e) => f.setStaffFilter(e.target.value)}
                className="w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none"
              >
                <option value="all">All staff</option>
                <option value="unassigned">Unassigned</option>
                {f.staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.isSelf ? `${s.name} (you)` : s.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </MenuItems>
      </Menu>

      <Menu>
        <MenuButton aria-label="View options" className={ROUND}>
          <SlidersHorizontal className="h-4 w-4" strokeWidth={2} />
          <Tip label="View" align="end" />
        </MenuButton>
        <MenuItems align="end" width={220} closeOnClick={false} className="p-2">
          <p className="px-2 pb-1 text-[11px] font-medium text-faint">Layout</p>
          <div className="flex gap-1.5 px-1 pb-1">
            {(["list", "board"] as JobsView[]).map((v) => (
              <button
                key={v}
                onClick={() => f.setView(v)}
                className={`flex-1 rounded-lg px-3 py-1.5 text-[13px] font-medium capitalize transition-colors ${
                  f.view === v ? "bg-ink text-paper" : "text-muted hover:bg-ink/5 hover:text-ink"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          {/* Display / column options (WEB-418) — folded into this sliders toggle
              instead of a separate floating "Display" pill. List view only. */}
          {f.view === "list" ? <ColumnOptions columns={columns} isVisible={isVisible} toggle={toggle} reset={reset} /> : null}
          <button
            onClick={() => exportRows(f.filtered, f.canViewMoney)}
            className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink"
          >
            <Download className="h-4 w-4" strokeWidth={2} /> Export CSV
          </button>
        </MenuItems>
      </Menu>
    </>
  );
}
