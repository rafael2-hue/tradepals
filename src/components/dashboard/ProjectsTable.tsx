"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown, ArrowRight, Circle, Copy, Trash2, Check, Star, Archive, Link } from "@/lib/icons";
import { PROJECT_STATUS_META, PROJECT_STATUSES, type ProjectRow } from "@/lib/projects-types";
import { updateProjectStatus, deleteProject, duplicateProject, setProjectFavourite, setProjectArchived } from "@/app/dashboard/projects/actions";
import { StatusBadge } from "./StatusBadge";
import { RowMenu, RowDots, CMItem, CMSub, CMSep } from "./ContextMenu";
import { useAuth } from "./AuthProvider";
import DisplayProperties from "./DisplayProperties";
import { useColumnVisibility, type ColumnDef } from "@/lib/use-column-visibility";

/** Copy an absolute app link to the clipboard (row-menu "Copy link"). */
function copyLink(path: string) {
  void navigator.clipboard?.writeText(window.location.origin + path);
}

const PROJECT_COLUMNS: ColumnDef[] = [
  { key: "project", label: "Project", always: true },
  { key: "customer", label: "Customer" },
  { key: "status", label: "Status" },
  { key: "jobs", label: "Jobs" },
  { key: "members", label: "Members" },
  { key: "updated", label: "Updated" },
];

/** Projects list (WEB-98). Borderless table (#7), mirrors JobsTable. */
export default function ProjectsTable({ rows }: { rows: ProjectRow[] }) {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const [, start] = useTransition();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });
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

  const { isVisible, toggle, reset } = useColumnVisibility("projects", PROJECT_COLUMNS);

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <DisplayProperties columns={PROJECT_COLUMNS} isVisible={isVisible} toggle={toggle} reset={reset} />
      </div>
      <div className="-mx-5">
        <table className="w-full text-left">
          <thead>
            <tr className="text-[12px] text-faint">
              <th className="px-5 py-3 font-medium">
                <button onClick={() => toggleSort("name")} className="flex items-center gap-1 hover:text-ink">
                  Project <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              {isVisible("customer") ? <th className="hidden px-5 py-3 font-medium md:table-cell">Customer</th> : null}
              {isVisible("status") ? <th className="px-5 py-3 font-medium">Status</th> : null}
              {isVisible("jobs") ? <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Jobs</th> : null}
              {isVisible("members") ? <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Members</th> : null}
              {isVisible("updated") ? (
                <th className="hidden px-5 py-3 text-right font-medium md:table-cell">
                  <button onClick={() => toggleSort("date")} className="ml-auto flex items-center gap-1 hover:text-ink">
                    Updated <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              ) : null}
              <th className="w-8 px-2" />
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-[13px] text-faint">
                  No projects yet. Create one to group jobs, people and documents under one engagement.
                </td>
              </tr>
            ) : (
              sorted.map((r) => {
                const chip = PROJECT_STATUS_META[r.status];
                const rowMenu = (
                  <>
                    <CMItem icon={ArrowRight} onSelect={() => router.push(`/dashboard/projects/${r.id}`)}>
                      Open
                    </CMItem>
                    <CMSub icon={Circle} label="Status" preview={PROJECT_STATUS_META[r.status].label}>
                      {PROJECT_STATUSES.map((s) => (
                        <CMItem key={s} onSelect={() => run(() => updateProjectStatus(r.id, s))}>
                          <span className="flex flex-1 items-center justify-between">
                            <StatusBadge {...PROJECT_STATUS_META[s]} size="sm" />
                            {r.status === s ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                          </span>
                        </CMItem>
                      ))}
                    </CMSub>
                    <CMSep />
                    <CMItem icon={Star} onSelect={() => run(() => setProjectFavourite(r.id, !r.favourite))}>
                      {r.favourite ? "Remove favourite" : "Favourite"}
                    </CMItem>
                    <CMItem icon={Copy} onSelect={() => run(() => duplicateProject(r.id))}>
                      Duplicate
                    </CMItem>
                    <CMItem icon={Link} onSelect={() => copyLink(`/dashboard/projects/${r.id}`)}>
                      Copy link
                    </CMItem>
                    {isAdmin ? (
                      <>
                        <CMSep />
                        <CMItem icon={Archive} onSelect={() => run(() => setProjectArchived(r.id, true))}>
                          Archive
                        </CMItem>
                        <CMItem
                          icon={Trash2}
                          danger
                          onSelect={() => {
                            if (confirm("Delete this project?")) run(() => deleteProject(r.id));
                          }}
                        >
                          Delete
                        </CMItem>
                      </>
                    ) : null}
                  </>
                );
                return (
                  <RowMenu key={r.id} menu={rowMenu} width={210}>
                  <tr
                    onClick={() => router.push(`/dashboard/projects/${r.id}`)}
                    className="group cursor-pointer transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg"
                  >
                    <td className="px-5 py-3.5">
                      <div className="text-[13px] font-medium text-ink">{r.name}</div>
                      {r.clientCompany ? <div className="text-[12px] text-faint">{r.clientCompany}</div> : null}
                    </td>
                    {isVisible("customer") ? (
                      <td className="hidden px-5 py-3.5 text-[13px] text-muted md:table-cell">{r.customerName || "—"}</td>
                    ) : null}
                    {isVisible("status") ? (
                      <td className="px-5 py-3.5">
                        <StatusBadge {...chip} />
                      </td>
                    ) : null}
                    {isVisible("jobs") ? (
                      <td className="hidden px-5 py-3.5 text-right text-[13px] text-muted sm:table-cell">{r.jobCount}</td>
                    ) : null}
                    {isVisible("members") ? (
                      <td className="hidden px-5 py-3.5 text-right text-[13px] text-muted sm:table-cell">{r.memberCount}</td>
                    ) : null}
                    {isVisible("updated") ? (
                      <td className="hidden px-5 py-3.5 text-right text-[13px] text-faint md:table-cell">
                        {new Date(r.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                      </td>
                    ) : null}
                    <td className="px-2 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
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
        {rows.length} {rows.length === 1 ? "project" : "projects"}
      </p>
    </div>
  );
}
