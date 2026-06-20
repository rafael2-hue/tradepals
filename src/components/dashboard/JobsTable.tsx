"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, Download, ArrowUpDown, X } from "lucide-react";
import { JOB_STATUS_META, type JobRow, type JobStatus, type StaffLite } from "@/lib/jobs-types";
import { markComplete, markInvoiced, markPaid } from "@/app/dashboard/jobs/actions";

const STATUS_ORDER: JobStatus[] = ["new", "quoted", "invoiced", "paid"];
type SortKey = "date" | "customer" | "value";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

export default function JobsTable({
  rows,
  staff,
  isAdmin,
  canViewMoney,
  initialStatus,
  initialAssignee,
}: {
  rows: JobRow[];
  staff: StaffLite[];
  isAdmin: boolean;
  canViewMoney: boolean;
  initialStatus?: JobStatus | "all";
  initialAssignee?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<JobStatus | "all">(initialStatus ?? "all");
  const [unpaidOnly, setUnpaidOnly] = useState(false);
  const [staffFilter, setStaffFilter] = useState<string>(initialAssignee ?? "all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "date", dir: -1 });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startBulk] = useTransition();
  const [view, setView] = useState<"list" | "board">("list");
  const [dragId, setDragId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const out = rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (unpaidOnly && r.paid) return false;
      if (staffFilter === "unassigned" && r.assignedTo) return false;
      if (staffFilter !== "all" && staffFilter !== "unassigned" && r.assignedTo !== staffFilter)
        return false;
      if (term && !`${r.customer} ${r.address}`.toLowerCase().includes(term)) return false;
      return true;
    });
    out.sort((a, b) => {
      let cmp = 0;
      if (sort.key === "customer") cmp = a.customer.localeCompare(b.customer);
      else if (sort.key === "value") cmp = a.value - b.value;
      else cmp = (a.createdAt ? +new Date(a.createdAt) : 0) - (b.createdAt ? +new Date(b.createdAt) : 0);
      return cmp * sort.dir;
    });
    return out;
  }, [rows, q, status, unpaidOnly, staffFilter, sort]);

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
  const allSelected = filtered.length > 0 && filtered.every((r) => selected.has(r.id));
  const selectedRows = filtered.filter((r) => selected.has(r.id));
  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(filtered.map((r) => r.id)));
  }
  function runBulk(fn: (id: string) => Promise<{ error: string | null }>) {
    const ids = [...selected];
    startBulk(async () => {
      await Promise.all(ids.map((id) => fn(id)));
      setSelected(new Set());
      router.refresh();
    });
  }

  // ── Board / kanban (WEB-47) ────────────────────────────────────────────────
  // Only the forward money transitions write cleanly (status is derived), so a
  // card can be dragged onto Invoiced or Paid; other columns are view-only.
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

  // Pipeline stage labels (WEB-74): "new" reads as "Leads" in the stage filter.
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

  return (
    <div>
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 focus-within:border-brand-400">
          <Search className="h-4 w-4 text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search customer or address"
            className="w-56 bg-transparent text-[14px] text-ink outline-none placeholder:text-faint"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.key}
              onClick={() => setStatus(c.key)}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                status === c.key
                  ? "bg-ink text-white"
                  : "border border-line bg-paper text-muted hover:bg-canvas"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => setUnpaidOnly((v) => !v)}
          className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
            unpaidOnly ? "bg-ink text-white" : "border border-line bg-paper text-muted hover:bg-canvas"
          }`}
        >
          Unpaid only
        </button>

        {isAdmin && staff.length > 0 ? (
          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] text-muted outline-none"
          >
            <option value="all">All staff</option>
            <option value="unassigned">Unassigned</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.isSelf ? `${s.name} (you)` : s.name}
              </option>
            ))}
          </select>
        ) : null}

        <div className="ml-auto flex items-center gap-1.5 rounded-full border border-line bg-paper p-0.5">
          {(["list", "board"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`rounded-full px-3 py-1 text-[13px] font-medium capitalize transition-colors ${
                view === v ? "bg-ink text-white" : "text-muted hover:text-ink"
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        <button
          onClick={() => exportRows(filtered, "jobs.csv")}
          className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink"
        >
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>

      {/* Bulk-action bar (WEB-48) */}
      {view === "list" && selected.size > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-canvas px-4 py-2.5">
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
        <div className="mt-4 flex gap-4 overflow-x-auto pb-2">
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
                      className="cursor-pointer rounded-xl border border-line bg-paper p-3 shadow-soft transition-colors hover:border-ink/20"
                    >
                      <p className="truncate text-[14px] font-medium text-ink">{r.customer}</p>
                      {r.address ? (
                        <p className="mt-0.5 truncate text-[12px] text-muted">{r.address}</p>
                      ) : null}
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
      {/* Table */}
      <div className="mt-4 overflow-hidden rounded-[26px] border border-line bg-paper shadow-soft">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-line text-[12px] uppercase tracking-wide text-faint">
              <th className="w-10 px-5 py-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all"
                  className="h-4 w-4 cursor-pointer align-middle accent-brand-500"
                />
              </th>
              <th className="px-5 py-3 font-medium">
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
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-[14px] text-faint">
                  No jobs match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const chip = JOB_STATUS_META[r.status];
                return (
                  <tr
                    key={r.id}
                    onClick={() => router.push(`/dashboard/jobs/${r.id}`)}
                    className={`cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-canvas ${
                      selected.has(r.id) ? "bg-brand-50/40" : ""
                    }`}
                  >
                    <td className="w-10 px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selected.has(r.id)}
                        onChange={() => toggleRow(r.id)}
                        aria-label={`Select ${r.customer}`}
                        className="h-4 w-4 cursor-pointer align-middle accent-brand-500"
                      />
                    </td>
                    <td className="px-5 py-3.5 text-[15px] text-ink">{r.customer}</td>
                    <td className="hidden px-5 py-3.5 text-[14px] text-muted lg:table-cell">
                      {r.address || "—"}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${chip.tone}`}>
                        {chip.label}
                      </span>
                    </td>
                    {isAdmin ? (
                      <td className="hidden px-5 py-3.5 text-[14px] text-muted md:table-cell">
                        {r.assignedName}
                      </td>
                    ) : null}
                    {canViewMoney ? (
                      <td className="hidden px-5 py-3.5 text-right text-[15px] text-ink sm:table-cell">
                        {r.value ? gbp(r.value) : "—"}
                      </td>
                    ) : null}
                    <td className="hidden px-5 py-3.5 text-right text-[14px] text-faint md:table-cell">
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
