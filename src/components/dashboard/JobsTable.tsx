"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Download, ArrowUpDown } from "lucide-react";
import { JOB_STATUS_META, type JobRow, type JobStatus, type StaffLite } from "@/lib/jobs-types";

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
}: {
  rows: JobRow[];
  staff: StaffLite[];
  isAdmin: boolean;
  canViewMoney: boolean;
  initialStatus?: JobStatus | "all";
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<JobStatus | "all">(initialStatus ?? "all");
  const [unpaidOnly, setUnpaidOnly] = useState(false);
  const [staffFilter, setStaffFilter] = useState<string>("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "date", dir: -1 });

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

  function exportCsv() {
    const headers = ["Customer", "Address", "Status", "Assigned to", "Value", "Date"];
    const lines = filtered.map((r) =>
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

  const chips: { key: JobStatus | "all"; label: string }[] = [
    { key: "all", label: "All" },
    ...STATUS_ORDER.map((s) => ({ key: s, label: JOB_STATUS_META[s].label })),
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

        <button
          onClick={exportCsv}
          className="ml-auto flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink"
        >
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>

      {/* Table */}
      <div className="mt-4 overflow-hidden rounded-[26px] border border-line bg-paper shadow-soft">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-line text-[12px] uppercase tracking-wide text-faint">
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
                <td colSpan={6} className="px-5 py-12 text-center text-[14px] text-faint">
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
                    className="cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-canvas"
                  >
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
    </div>
  );
}
