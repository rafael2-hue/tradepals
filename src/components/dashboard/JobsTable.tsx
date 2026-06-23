"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, ArrowUpDown, X, Check } from "@/lib/icons";
import { JOB_STATUS_META, type JobRow, type JobStatus } from "@/lib/jobs-types";
import { markComplete, markInvoiced, markPaid, reassignJob } from "@/app/dashboard/jobs/actions";
import { Menu, MenuButton, MenuItems } from "./Menu";
import Avatar from "./Avatar";
import { useJobsFilter } from "./JobsFilter";

const PICK_ITEM = "flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink";

const STATUS_ORDER: JobStatus[] = ["new", "quoted", "invoiced", "paid"];
type SortKey = "date" | "customer" | "value";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

/**
 * Jobs list + board (WEB-47/48). The filter/view controls + search now live in
 * the page header (JobsToolbar / global search); this reads the shared state from
 * JobsFilter and renders the table/board + selection/bulk/drag.
 */
export default function JobsTable() {
  const router = useRouter();
  const { rows, filtered, staff, view, isAdmin, canViewMoney } = useJobsFilter();
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "date", dir: -1 });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startBulk] = useTransition();
  const [dragId, setDragId] = useState<string | null>(null);

  const sorted = useMemo(() => {
    const out = [...filtered];
    out.sort((a, b) => {
      let cmp = 0;
      if (sort.key === "customer") cmp = a.customer.localeCompare(b.customer);
      else if (sort.key === "value") cmp = a.value - b.value;
      else cmp = (a.createdAt ? +new Date(a.createdAt) : 0) - (b.createdAt ? +new Date(b.createdAt) : 0);
      return cmp * sort.dir;
    });
    return out;
  }, [filtered, sort]);

  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: key === "customer" ? 1 : -1 }));
  }

  function exportRows(list: JobRow[], filename: string) {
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
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ── Selection + bulk actions (WEB-48) ──────────────────────────────────────
  const allSelected = sorted.length > 0 && sorted.every((r) => selected.has(r.id));
  const hasSelection = selected.size > 0;
  const selectedRows = sorted.filter((r) => selected.has(r.id));
  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(sorted.map((r) => r.id)));
  }
  // Inline cell edits (WEB-141) — persist immediately, refresh the row.
  function run(fn: () => Promise<{ error: string | null }>) {
    startBulk(async () => {
      await fn();
      router.refresh();
    });
  }

  function runBulk(fn: (id: string) => Promise<{ error: string | null }>) {
    const ids = [...selected];
    startBulk(async () => {
      await Promise.all(ids.map((id) => fn(id)));
      setSelected(new Set());
      router.refresh();
    });
  }

  // ── Board / kanban (WEB-47) — only forward money transitions write cleanly ──
  function handleDrop(target: JobStatus) {
    const id = dragId;
    setDragId(null);
    if (!id) return;
    const fn = target === "paid" ? markPaid : target === "invoiced" ? markInvoiced : null;
    if (!fn) return;
    startBulk(async () => {
      await fn(id);
      router.refresh();
    });
  }

  return (
    <div>
      {/* Bulk-action bar (WEB-48) */}
      {view === "list" && selected.size > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-canvas px-4 py-2.5">
          <span className="text-[13px] font-medium text-ink">{selected.size} selected</span>
          <button
            onClick={() => runBulk(markComplete)}
            disabled={pending}
            className="rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-canvas disabled:opacity-50"
          >
            Mark complete
          </button>
          {canViewMoney ? (
            <button
              onClick={() => runBulk(markPaid)}
              disabled={pending}
              className="rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-canvas disabled:opacity-50"
            >
              Mark as paid
            </button>
          ) : null}
          <button
            onClick={() => exportRows(selectedRows, "jobs-selection.csv")}
            disabled={pending}
            className="rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-canvas disabled:opacity-50"
          >
            Export selected
          </button>
          <button
            onClick={() => setSelected(new Set())}
            className="ml-auto flex items-center gap-1 text-[13px] text-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" /> Clear
          </button>
        </div>
      ) : null}

      {/* Board view (WEB-47) */}
      {view === "board" ? (
        <div className="flex gap-4 overflow-x-auto pb-2">
          {STATUS_ORDER.map((key) => {
            const colRows = filtered.filter((r) => r.status === key);
            const droppable = key === "invoiced" || key === "paid";
            return (
              <div
                key={key}
                onDragOver={(e) => {
                  if (droppable) e.preventDefault();
                }}
                onDrop={() => handleDrop(key)}
                className="flex w-72 shrink-0 flex-col rounded-2xl border border-line bg-canvas/60 p-3"
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-[13px] font-semibold text-ink">{JOB_STATUS_META[key].label}</span>
                  <span className="text-[12px] text-faint">{colRows.length}</span>
                </div>
                <div className="flex flex-col gap-2">
                  {colRows.map((r) => (
                    <div
                      key={r.id}
                      draggable
                      onDragStart={() => setDragId(r.id)}
                      onDragEnd={() => setDragId(null)}
                      onClick={() => router.push(`/dashboard/jobs/${r.id}`)}
                      className="cursor-pointer rounded-xl border border-line bg-paper p-3 transition-colors hover:border-ink/20"
                    >
                      <p className="truncate text-[13px] font-medium text-ink">{r.customer}</p>
                      {r.address ? <p className="mt-0.5 truncate text-[12px] text-muted">{r.address}</p> : null}
                      <div className="mt-2 flex items-center justify-between">
                        {canViewMoney ? (
                          <span className="text-[13px] text-ink">{r.value ? gbp(r.value) : "—"}</span>
                        ) : (
                          <span />
                        )}
                        <span className="text-[11px] text-faint">
                          {r.createdAt
                            ? new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
                            : ""}
                        </span>
                      </div>
                    </div>
                  ))}
                  {colRows.length === 0 ? (
                    <p className="px-1 py-6 text-center text-[12px] text-faint">—</p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {/* -mx-5 offsets the cells' px-5 so content aligns to the shared gutter (#15). */}
          <div className="-mx-5">
            <table className="w-full text-left">
              <thead>
                <tr className="group text-[12px] text-faint">
                  {/* Customer is the first column (no separate checkbox column) so it aligns
                      to the gutter; the select-all sits in the gutter bleed, hover-revealed. */}
                  <th className="relative px-5 py-3 font-medium">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all"
                      className={`absolute left-0.5 top-1/2 h-4 w-4 -translate-y-1/2 cursor-pointer accent-ink transition-opacity ${
                        hasSelection ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      }`}
                    />
                    <button onClick={() => toggleSort("customer")} className="flex items-center gap-1 hover:text-ink">
                      Customer <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="hidden px-5 py-3 font-medium lg:table-cell">Address</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  {isAdmin ? <th className="hidden px-5 py-3 font-medium md:table-cell">Assigned</th> : null}
                  {canViewMoney ? (
                    <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">
                      <button onClick={() => toggleSort("value")} className="ml-auto flex items-center gap-1 hover:text-ink">
                        Value <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  ) : null}
                  <th className="hidden px-5 py-3 text-right font-medium md:table-cell">
                    <button onClick={() => toggleSort("date")} className="ml-auto flex items-center gap-1 hover:text-ink">
                      Date <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sorted.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-[13px] text-faint">
                      No jobs match these filters.
                    </td>
                  </tr>
                ) : (
                  sorted.map((r) => {
                    const chip = JOB_STATUS_META[r.status];
                    return (
                      <tr
                        key={r.id}
                        onClick={() => router.push(`/dashboard/jobs/${r.id}`)}
                        className={`group cursor-pointer transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg ${
                          selected.has(r.id) ? "bg-brand-50" : ""
                        }`}
                      >
                        <td className="relative px-5 py-3.5 text-[13px] text-ink">
                          <input
                            type="checkbox"
                            checked={selected.has(r.id)}
                            onChange={() => toggleRow(r.id)}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`Select ${r.customer}`}
                            className={`absolute left-0.5 top-1/2 h-4 w-4 -translate-y-1/2 cursor-pointer accent-ink transition-opacity ${
                              selected.has(r.id) || hasSelection ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                            }`}
                          />
                          {r.customer}
                        </td>
                        <td className="hidden px-5 py-3.5 text-[13px] text-muted lg:table-cell">{r.address || "—"}</td>
                        <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                          <Menu>
                            <MenuButton className="rounded-full p-0.5 transition-colors hover:bg-paper data-[open]:bg-paper">
                              <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${chip.tone}`}>
                                {chip.label}
                              </span>
                            </MenuButton>
                            <MenuItems align="start" width={190}>
                              <button onClick={() => run(() => markComplete(r.id))} className={PICK_ITEM}>
                                Mark complete
                              </button>
                              {canViewMoney && r.value > 0 && r.status !== "invoiced" && r.status !== "paid" ? (
                                <button onClick={() => run(() => markInvoiced(r.id))} className={PICK_ITEM}>
                                  Mark invoiced
                                </button>
                              ) : null}
                              {canViewMoney && r.status !== "paid" ? (
                                <button onClick={() => run(() => markPaid(r.id))} className={PICK_ITEM}>
                                  Mark as paid
                                </button>
                              ) : null}
                            </MenuItems>
                          </Menu>
                        </td>
                        {isAdmin ? (
                          <td className="hidden px-5 py-3.5 md:table-cell" onClick={(e) => e.stopPropagation()}>
                            <Menu>
                              <MenuButton className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[13px] text-muted transition-colors hover:bg-paper hover:text-ink data-[open]:bg-paper">
                                <Avatar name={r.assignedName} size="xs" />
                                {r.assignedName}
                              </MenuButton>
                              <MenuItems align="start" width={220} className="max-h-64 overflow-y-auto">
                                {staff.map((s) => (
                                  <button key={s.id} onClick={() => run(() => reassignJob(r.id, s.id))} className={PICK_ITEM}>
                                    <span className="flex items-center gap-2">
                                      <Avatar name={s.name} size="xs" />
                                      {s.isSelf ? `${s.name} (you)` : s.name}
                                    </span>
                                    {r.assignedTo === s.id ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                                  </button>
                                ))}
                              </MenuItems>
                            </Menu>
                          </td>
                        ) : null}
                        {canViewMoney ? (
                          <td className="hidden px-5 py-3.5 text-right text-[13px] text-ink sm:table-cell">
                            {r.value ? gbp(r.value) : "—"}
                          </td>
                        ) : null}
                        <td className="hidden px-5 py-3.5 text-right text-[13px] text-faint md:table-cell">
                          {r.createdAt
                            ? new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
                            : "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-[13px] text-faint">
            {filtered.length} of {rows.length} {rows.length === 1 ? "job" : "jobs"}
          </p>
        </>
      )}
    </div>
  );
}
