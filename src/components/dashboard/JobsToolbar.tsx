"use client";

import { Filter, SlidersHorizontal, Download } from "lucide-react";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { useJobsFilter, type JobsView } from "./JobsFilter";
import { JOB_STATUS_META, type JobRow, type JobStatus } from "@/lib/jobs-types";

/**
 * Jobs header action cluster (WEB-113): Filter + View/Display round buttons that
 * hold what used to be the inline toolbar (status chips, staff, List/Board,
 * Export). Sits in the PageHeader's right cluster; reads shared state from
 * JobsFilter so the table/board react.
 */
const STATUS_ORDER: JobStatus[] = ["new", "quoted", "invoiced", "paid"];
const STAGE_LABELS: Record<JobStatus, string> = {
  new: "Leads",
  quoted: "Quoted",
  invoiced: "Invoiced",
  paid: "Paid",
};
const chips: { key: JobStatus | "all"; label: string }[] = [
  { key: "all", label: "All" },
  ...STATUS_ORDER.map((s) => ({ key: s, label: STAGE_LABELS[s] })),
];
const ROUND =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper text-muted shadow-button transition-colors hover:text-ink data-[open]:text-brand-600";

function exportRows(list: JobRow[], canViewMoney: boolean) {
  const headers = ["Customer", "Address", "Status", "Assigned to", "Value", "Date"];
  const lines = list.map((r) =>
    [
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
  return (
    <>
      <Menu>
        <MenuButton title="Filter" aria-label="Filter" className={ROUND}>
          <span className="relative flex">
            <Filter className="h-4 w-4" strokeWidth={2} />
            {f.activeFilterCount ? (
              <span className="absolute -right-1.5 -top-1.5 h-1.5 w-1.5 rounded-full bg-brand-500" />
            ) : null}
          </span>
        </MenuButton>
        <MenuItems align="end" width={250} closeOnClick={false} className="p-3">
          <p className="px-1 pb-1.5 text-[11px] font-medium uppercase tracking-wide text-faint">Stage</p>
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <button
                key={c.key}
                onClick={() => f.setStatus(c.key)}
                className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  f.status === c.key ? "bg-ink text-white" : "border border-line text-muted hover:bg-canvas"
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
              className="h-4 w-4 accent-brand-500"
            />
            Unpaid only
          </label>
          {f.isAdmin && f.staff.length > 0 ? (
            <div className="mt-3">
              <p className="px-1 pb-1.5 text-[11px] font-medium uppercase tracking-wide text-faint">Staff</p>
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
        <MenuButton title="View" aria-label="View options" className={ROUND}>
          <SlidersHorizontal className="h-4 w-4" strokeWidth={2} />
        </MenuButton>
        <MenuItems align="end" width={210} closeOnClick={false} className="p-2">
          <p className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-faint">Layout</p>
          <div className="flex gap-1.5 px-1 pb-2">
            {(["list", "board"] as JobsView[]).map((v) => (
              <button
                key={v}
                onClick={() => f.setView(v)}
                className={`flex-1 rounded-lg px-3 py-1.5 text-[13px] font-medium capitalize transition-colors ${
                  f.view === v ? "bg-ink text-white" : "border border-line text-muted hover:bg-canvas"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <button
            onClick={() => exportRows(f.filtered, f.canViewMoney)}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink"
          >
            <Download className="h-4 w-4" strokeWidth={2} /> Export CSV
          </button>
        </MenuItems>
      </Menu>
    </>
  );
}
