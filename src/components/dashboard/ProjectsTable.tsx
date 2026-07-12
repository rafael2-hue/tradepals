"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown, ArrowRight, Circle, Copy, Trash2, Check, Star, Archive, Link, Download, X } from "@/lib/icons";
import { PROJECT_STATUS_META, PROJECT_STATUSES, type ProjectRow } from "@/lib/projects-types";
import { updateProjectStatus, deleteProject, duplicateProject, setProjectFavourite, setProjectArchived } from "@/app/dashboard/projects/actions";
import { StatusBadge } from "./StatusBadge";
import { RowMenu, RowDots, CMItem, CMSub, CMSep } from "./ContextMenu";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { toast } from "@/lib/toast";
import { useAuth } from "./AuthProvider";
import DisplayProperties from "./DisplayProperties";
import { useColumnVisibility, type ColumnDef } from "@/lib/use-column-visibility";

/** Copy an absolute app link to the clipboard (row-menu "Copy link"). */
function copyLink(path: string) {
  void navigator.clipboard?.writeText(window.location.origin + path);
  toast.success("Link copied");
}

// Bulk-bar button — utility style, rounded to match JobsTable's bar (CLAUDE.md #13).
const BULK_BTN =
  "inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-canvas disabled:opacity-50";

const PROJECT_COLUMNS: ColumnDef[] = [
  { key: "project", label: "Project", always: true },
  { key: "customer", label: "Customer" },
  { key: "status", label: "Status" },
  { key: "jobs", label: "Jobs" },
  { key: "members", label: "Members" },
  { key: "updated", label: "Updated" },
];

/**
 * Projects list (WEB-98). Borderless table (#7), mirrors JobsTable.
 *
 * WEB-383/384 — hover single-select + multi-select (Set-based, mirrors JobsTable), with a
 * bulk-action bar (set status · archive · delete · export) wired to the existing per-project
 * server actions in a loop, so writes hit the shared backend + realtime (mobile reflects).
 * Archive/delete gated to admins (mirrors the row menu). Bulk member-assign is deferred — it
 * needs the staff list plumbed into this table (follow-up).
 */
export default function ProjectsTable({ rows }: { rows: ProjectRow[] }) {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const [pending, start] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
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

  // ── Selection + bulk actions (WEB-383/384) ──────────────────────────────────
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
  function runBulk(fn: (id: string) => Promise<{ error: string | null }>) {
    const ids = [...selected];
    start(async () => {
      await Promise.all(ids.map((id) => fn(id)));
      setSelected(new Set());
      router.refresh();
    });
  }
  function exportSelected() {
    const headers = ["Project", "Customer", "Status", "Jobs", "Members", "Updated"];
    const lines = selectedRows.map((r) =>
      [
        r.name,
        r.customerName ?? "",
        PROJECT_STATUS_META[r.status].label,
        r.jobCount,
        r.memberCount,
        new Date(r.updatedAt).toLocaleDateString("en-GB"),
      ]
        .map((x) => `"${String(x).replace(/"/g, '""')}"`)
        .join(","),
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "projects-selection.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const { isVisible, toggle, reset } = useColumnVisibility("projects", PROJECT_COLUMNS);
  const colCount =
    2 +
    [isVisible("customer"), isVisible("status"), isVisible("jobs"), isVisible("members"), isVisible("updated")].filter(
      Boolean,
    ).length +
    1;

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <DisplayProperties columns={PROJECT_COLUMNS} isVisible={isVisible} toggle={toggle} reset={reset} />
      </div>
      {/* Bulk-action bar (WEB-384) — appears when ≥1 row is selected. */}
      {hasSelection ? (
        <div className="mb-3 flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-canvas px-4 py-2.5">
          <span className="text-[13px] font-medium text-ink">{selected.size} selected</span>
          <Menu>
            <MenuButton title="Set status" className={BULK_BTN}>
              <Circle className="h-3.5 w-3.5" /> Set status
            </MenuButton>
            <MenuItems align="start" width={200}>
              {PROJECT_STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => runBulk((id) => updateProjectStatus(id, s))}
                  className="flex w-full items-center px-4 py-2 text-left hover:bg-canvas"
                >
                  <StatusBadge {...PROJECT_STATUS_META[s]} size="sm" />
                </button>
              ))}
            </MenuItems>
          </Menu>
          <button onClick={exportSelected} disabled={pending} className={BULK_BTN}>
            <Download className="h-3.5 w-3.5" /> Export
          </button>
          {isAdmin ? (
            <button onClick={() => runBulk((id) => setProjectArchived(id, true))} disabled={pending} className={BULK_BTN}>
              <Archive className="h-3.5 w-3.5" /> Archive
            </button>
          ) : null}
          {isAdmin ? (
            <button
              onClick={() => {
                if (confirm(`Delete ${selected.size} project${selected.size === 1 ? "" : "s"}? This can't be undone.`))
                  runBulk((id) => deleteProject(id));
              }}
              disabled={pending}
              className={`${BULK_BTN} text-red-600 hover:bg-red-50`}
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          ) : null}
          <button onClick={() => setSelected(new Set())} className="ml-auto inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink">
            <X className="h-3.5 w-3.5" /> Clear
          </button>
        </div>
      ) : null}
      {/* WEB-383 — no -mx-5 gutter bleed (it clipped the leading select column); in-flow like Certificates. */}
      <div>
        <table className="w-full text-left">
          <thead>
            <tr className="text-[12px] text-faint">
              <th className="w-9 px-2 py-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all projects"
                  className="h-3.5 w-3.5 cursor-pointer accent-ink align-middle"
                />
              </th>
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
                <td colSpan={colCount} className="px-5 py-12 text-center text-[13px] text-faint">
                  No projects yet. Create one to group jobs, people and documents under one engagement.
                </td>
              </tr>
            ) : (
              sorted.map((r) => {
                const chip = PROJECT_STATUS_META[r.status];
                const isSel = selected.has(r.id);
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
                    <td className="w-9 px-2 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSel}
                        onChange={() => toggleRow(r.id)}
                        aria-label={`Select ${r.name}`}
                        className={`h-3.5 w-3.5 cursor-pointer accent-ink align-middle transition-opacity ${
                          isSel || hasSelection ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                        }`}
                      />
                    </td>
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
