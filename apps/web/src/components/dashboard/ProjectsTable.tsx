"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown, ArrowRight, Circle, Copy, Trash2, Check, CheckCircle, Star, Archive, Link, Download, X } from "@/lib/icons";
import { PROJECT_STATUS_META, PROJECT_STATUSES, type ProjectRow } from "@/lib/projects-types";
import { updateProjectStatus, deleteProject, duplicateProject, setProjectFavourite, setProjectArchived } from "@/app/dashboard/projects/actions";
import { StatusBadge } from "./StatusBadge";
import { RowMenu, RowDots, CMItem, CMSub, CMSep } from "./ContextMenu";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { buttonClass } from "./Button";
import { toast } from "@/lib/toast";
import { useAuth } from "./AuthProvider";
import { useColumnVisibility } from "@/lib/use-column-visibility";
import { PROJECT_COLUMNS } from "@/lib/table-columns";
import { T_TABLE, T_WRAP, TH, TH_LEAD, TD, TD_LEAD, ICON_CELL, BULK_BAR, selCell, tapSelects, checkboxClass, rowClass } from "@/lib/table";

/** Copy an absolute app link to the clipboard (row-menu "Copy link"). */
function copyLink(path: string) {
  void navigator.clipboard?.writeText(window.location.origin + path);
  toast.success("Link copied");
}

// Bulk-bar button — the shared utility button style (WEB-437), matches JobsTable's bar.
const BULK_BTN = buttonClass("utility");

/**
 * Projects list (WEB-98). Borderless table (#7), mirrors JobsTable.
 *
 * WEB-423 — the Progress column was removed (misleading placeholder: projects have
 * no stored progress and it was a status proxy, not real data).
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
  // The toast says what actually went: a project the database won't let go stays.
  function bulkDelete() {
    const ids = [...selected];
    const word = (n: number) => `${n} project${n === 1 ? "" : "s"}`;
    if (!confirm(`Delete ${word(ids.length)}? This can't be undone.`)) return;
    start(async () => {
      try {
        const results = await Promise.all(ids.map((id) => deleteProject(id)));
        const done = results.filter((r) => !r.error).length;
        setSelected(new Set());
        router.refresh();
        if (done === ids.length) toast.success(`Deleted ${word(done)}`);
        else toast.error(done ? `Deleted ${done} of ${word(ids.length)}. ${ids.length - done} couldn't be deleted.` : results.find((r) => r.error)?.error ?? "Couldn't delete those projects.");
      } catch {
        toast.error("Couldn't delete those projects. Check your connection and try again.");
      }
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

  // Column visibility (WEB-179/418) — shared with the header's Display sliders toggle
  // (ProjectsToolbar) via the per-table store.
  const { isVisible } = useColumnVisibility("projects", PROJECT_COLUMNS);
  const colCount =
    2 +
    [
      isVisible("customer"),
      isVisible("status"),
      isVisible("jobs"),
      isVisible("members"),
      isVisible("updated"),
    ].filter(Boolean).length +
    1;

  return (
    <div>
      {/* WEB-418 — the standalone "Display" pill is gone; column options live in the
          header's Display sliders toggle (ProjectsToolbar). Table hugs the top. */}
      {/* Bulk-action bar (WEB-384) — appears when ≥1 row is selected. */}
      {hasSelection ? (
        <div className={BULK_BAR}>
          <span className="text-[13px] font-medium text-ink">{selected.size} selected</span>
          {!allSelected ? (
            <button onClick={toggleAll} disabled={pending} className={`${BULK_BTN} lg:hidden`}>
              <CheckCircle className="h-3.5 w-3.5" /> Select all
            </button>
          ) : null}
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
              onClick={bulkDelete}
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
      {/* WEB-383 — no -mx-5 gutter bleed (it clipped the leading select column); in-flow like Certificates.
          WEB-471 — T_WRAP scrolls the table within the canvas instead of clipping columns off the edge on tablet. */}
      <div className={T_WRAP}>
        <table className={T_TABLE}>
          <thead>
            <tr className="group text-faint">
              <th className={selCell(hasSelection)}>
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all projects"
                  className={checkboxClass(hasSelection)}
                />
              </th>
              <th className={TH_LEAD}>
                <button onClick={() => toggleSort("name")} className="flex items-center gap-1 hover:text-ink">
                  Project <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              {isVisible("customer") ? <th className={`${TH} hidden md:table-cell`}>Customer</th> : null}
              {isVisible("status") ? <th className={TH}>Stage</th> : null}
              {isVisible("jobs") ? <th className={`${TH} hidden text-right sm:table-cell`}>Jobs</th> : null}
              {isVisible("members") ? <th className={`${TH} hidden text-right sm:table-cell`}>Members</th> : null}
              {isVisible("updated") ? (
                <th className={`${TH} hidden text-right md:table-cell`}>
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
                    <CMItem icon={CheckCircle} onSelect={() => toggleRow(r.id)}>
                      {isSel ? "Deselect" : "Select"}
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
                    onClick={() => (tapSelects(hasSelection) ? toggleRow(r.id) : router.push(`/dashboard/projects/${r.id}`))}
                    className={rowClass(isSel)}
                  >
                    <td className={selCell(hasSelection)} onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSel}
                        onChange={() => toggleRow(r.id)}
                        aria-label={`Select ${r.name}`}
                        className={checkboxClass(isSel || hasSelection)}
                      />
                    </td>
                    <td className={TD_LEAD}>
                      <div className="flex items-center gap-1.5">
                        {/* Star favourite (WEB-422) — amber + solid when on; a faint
                            outline reveals on row hover to add. Toggles the existing
                            setProjectFavourite action (no new data). */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            run(() => setProjectFavourite(r.id, !r.favourite));
                          }}
                          aria-label={r.favourite ? "Remove favourite" : "Add favourite"}
                          className={`shrink-0 rounded p-0.5 transition-colors ${
                            r.favourite
                              ? "text-amber-600"
                              : "text-faint opacity-0 hover:text-amber-600 group-hover:opacity-100 max-lg:hidden"
                          }`}
                        >
                          <Star className={`h-3 w-3 ${r.favourite ? "fill-current" : ""}`} />
                        </button>
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-medium text-ink max-md:text-[15px]">{r.name}</div>
                          {r.clientCompany ? <div className="truncate text-[12px] text-faint max-md:hidden">{r.clientCompany}</div> : null}
                          {/* Phones: one line — who it's for and how many jobs. */}
                          <div className="mt-0.5 truncate text-[13px] text-muted md:hidden">
                            {[r.customerName || r.clientCompany, `${r.jobCount} job${r.jobCount === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
                          </div>
                        </div>
                      </div>
                    </td>
                    {isVisible("customer") ? (
                      <td className={`${TD} text-muted hidden md:table-cell`}>{r.customerName || "—"}</td>
                    ) : null}
                    {isVisible("status") ? (
                      <td className={TD}>
                        <StatusBadge {...chip} />
                      </td>
                    ) : null}
                    {isVisible("jobs") ? (
                      <td className={`${TD} text-right text-muted tabular-nums hidden sm:table-cell`}>{r.jobCount}</td>
                    ) : null}
                    {isVisible("members") ? (
                      <td className={`${TD} text-right text-muted tabular-nums hidden sm:table-cell`}>{r.memberCount}</td>
                    ) : null}
                    {isVisible("updated") ? (
                      <td className={`${TD} text-right text-faint tabular-nums hidden md:table-cell`}>
                        {new Date(r.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                      </td>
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
      <p className="mt-3 text-[13px] text-faint">
        {rows.length} {rows.length === 1 ? "project" : "projects"}
      </p>
    </div>
  );
}
