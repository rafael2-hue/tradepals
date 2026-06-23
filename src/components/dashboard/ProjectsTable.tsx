"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown } from "@/lib/icons";
import { PROJECT_STATUS_META, type ProjectRow } from "@/lib/projects-types";

/** Projects list (WEB-98). Borderless table (#7), mirrors JobsTable. */
export default function ProjectsTable({ rows }: { rows: ProjectRow[] }) {
  const router = useRouter();
  const [sort, setSort] = useState<{ key: "name" | "date"; dir: 1 | -1 }>({ key: "date", dir: -1 });

  const sorted = useMemo(() => {
    const out = [...rows];
    out.sort((a, b) => {
      const cmp =
        sort.key === "name"
          ? a.name.localeCompare(b.name)
          : +new Date(a.updatedAt) - +new Date(b.updatedAt);
      return cmp * sort.dir;
    });
    return out;
  }, [rows, sort]);

  function toggleSort(key: "name" | "date") {
    setSort((s) => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: key === "name" ? 1 : -1 }));
  }

  return (
    <div>
      <div className="-mx-5">
        <table className="w-full text-left">
          <thead>
            <tr className="text-[12px] text-faint">
              <th className="px-5 py-3 font-medium">
                <button onClick={() => toggleSort("name")} className="flex items-center gap-1 hover:text-ink">
                  Project <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="hidden px-5 py-3 font-medium md:table-cell">Customer</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Jobs</th>
              <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Members</th>
              <th className="hidden px-5 py-3 text-right font-medium md:table-cell">
                <button onClick={() => toggleSort("date")} className="ml-auto flex items-center gap-1 hover:text-ink">
                  Updated <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-[13px] text-faint">
                  No projects yet. Create one to group jobs, people and documents under one engagement.
                </td>
              </tr>
            ) : (
              sorted.map((r) => {
                const chip = PROJECT_STATUS_META[r.status];
                return (
                  <tr
                    key={r.id}
                    onClick={() => router.push(`/dashboard/projects/${r.id}`)}
                    className="group cursor-pointer transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg"
                  >
                    <td className="px-5 py-3.5">
                      <div className="text-[13px] font-medium text-ink">{r.name}</div>
                      {r.clientCompany ? <div className="text-[12px] text-faint">{r.clientCompany}</div> : null}
                    </td>
                    <td className="hidden px-5 py-3.5 text-[13px] text-muted md:table-cell">{r.customerName || "—"}</td>
                    <td className="px-5 py-3.5">
                      <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${chip.tone}`}>{chip.label}</span>
                    </td>
                    <td className="hidden px-5 py-3.5 text-right text-[13px] text-muted sm:table-cell">{r.jobCount}</td>
                    <td className="hidden px-5 py-3.5 text-right text-[13px] text-muted sm:table-cell">{r.memberCount}</td>
                    <td className="hidden px-5 py-3.5 text-right text-[13px] text-faint md:table-cell">
                      {new Date(r.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[13px] text-faint">
        {rows.length} {rows.length === 1 ? "project" : "projects"}
      </p>
    </div>
  );
}
