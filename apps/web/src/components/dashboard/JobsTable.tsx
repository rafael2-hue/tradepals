"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown, X, Check, CheckCircle, ArrowRight, Circle, Users, BarChart3, Calendar, Copy, Tag, Star, Archive, Link, Trash2, Download, CreditCard } from "@/lib/icons";
import { JOB_STATUS_META, JOB_STATUS_ORDER, pickableStatuses, type JobRow, type JobStatus } from "@/lib/jobs-types";
import { StatusBadge, PriorityBadge, LabelChip, type PriorityLevel } from "./StatusBadge";
import { markComplete, markPaid, reassignJob, setJobStatus, updateJobMeta, duplicateJob, deleteJob, deleteJobs, setJobFavourite, setJobArchived } from "@/app/dashboard/jobs/actions";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { RowMenu, RowDots, CMItem, CMSub, CMSep, useCMClose } from "./ContextMenu";
import { buttonClass } from "./Button";
import Avatar from "./Avatar";
import { useJobsFilter } from "./JobsFilter";
import { toast } from "@/lib/toast";
import { useColumnVisibility } from "@/lib/use-column-visibility";
import { jobsColumns } from "@/lib/table-columns";
import { T_TABLE, T_WRAP, TH, TH_LEAD, TD, TD_LEAD, ICON_CELL, BULK_BAR, selCell, tapSelects, checkboxClass, rowClass } from "@/lib/table";

const PICK_ITEM = "flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink";
const PRIORITIES: { label: string; level: PriorityLevel }[] = [
  { label: "Urgent", level: "urgent" },
  { label: "High", level: "high" },
  { label: "Medium", level: "medium" },
  { label: "Low", level: "low" },
];

type SortKey = "date" | "job" | "value" | "scheduled";

/** The row's primary identifier — the job's TITLE only (WEB-385). The customer name is
 *  NOT a title fallback; it shows as the subtitle underneath. Empty title → "Untitled job". */
function jobTitle(r: JobRow): string {
  return r.jobSummary || "Untitled job";
}

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

/**
 * "Scheduled" cell (WEB-418) — when the job is due, in the mock's style: "Today 08:00",
 * "Tomorrow 08:00", "Thu 13:00" (this week), an absolute "12 Jun" further out, "—" if
 * unscheduled. Relative to "now" so it's rendered client-side (suppressHydrationWarning
 * on the cell guards the SSR/client boundary).
 */
function formatScheduled(iso: string | null): string {
  if (!iso) return "—";
  const target = new Date(iso);
  if (Number.isNaN(+target)) return "—";
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((+startOfDay(target) - +startOfDay(now)) / 86_400_000);
  const time = target.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Tomorrow ${time}`;
  if (days === -1) return `Yesterday ${time}`;
  if (days >= 2 && days <= 6) return `${target.toLocaleDateString("en-GB", { weekday: "short" })} ${time}`;
  if (days <= -2 && days >= -6) return `${target.toLocaleDateString("en-GB", { weekday: "short" })} ${time}`;
  return target.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Copy an absolute app link to the clipboard (row-menu "Copy link"). */
function copyLink(path: string) {
  void navigator.clipboard?.writeText(window.location.origin + path);
  toast.success("Link copied");
}

/** A "Target date" picker submenu — shows the current date; closes once a date is chosen. */
function DateSub({ value, onPick }: { value: string | null; onPick: (v: string | null) => void }) {
  const close = useCMClose();
  const d = value ? value.slice(0, 10) : "";
  const preview = d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : undefined;
  return (
    <CMSub icon={Calendar} label="Target date" preview={preview}>
      <div className="p-1.5">
        <input
          type="date"
          defaultValue={d}
          onChange={(e) => {
            onPick(e.target.value || null);
            close();
          }}
          className="w-full rounded-lg border border-line bg-canvas px-2 py-1.5 text-[13px] text-ink outline-none focus:border-ink/40"
        />
        {value ? (
          <button
            onClick={() => {
              onPick(null);
              close();
            }}
            className="mt-1 w-full rounded-lg px-2 py-1 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"
          >
            Clear date
          </button>
        ) : null}
      </div>
    </CMSub>
  );
}

/** A Labels submenu (WEB-178) — add (type + Enter) / remove (click a chip); live + persisted. */
function LabelsSub({ value, onPersist }: { value: string[]; onPersist: (next: string[]) => void }) {
  const [labels, setLabels] = useState<string[]>(value);
  const [draft, setDraft] = useState("");
  function apply(next: string[]) {
    setLabels(next);
    onPersist(next);
  }
  return (
    <CMSub icon={Tag} label="Labels" preview={labels.length ? String(labels.length) : undefined}>
      <div className="p-1.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") {
              const v = draft.trim();
              if (v && !labels.includes(v)) apply([...labels, v]);
              setDraft("");
            }
          }}
          placeholder="Add a label…"
          className="w-full rounded-lg border border-line bg-canvas px-2 py-1.5 text-[13px] text-ink outline-none focus:border-ink/40"
        />
        {labels.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {labels.map((l) => (
              <button
                key={l}
                onClick={(e) => {
                  e.stopPropagation();
                  apply(labels.filter((x) => x !== l));
                }}
                className="flex items-center gap-1 rounded-md border border-line px-1.5 py-0.5 transition-colors hover:bg-canvas"
              >
                <LabelChip name={l} size="sm" />
                <X className="h-3 w-3 text-faint" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </CMSub>
  );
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

  // Column picker (WEB-179/418) — mock order, Value/Assignee role-gated. Shared with
  // the header's View sliders toggle (JobsToolbar) via the per-table store.
  const columns = useMemo(() => jobsColumns(isAdmin, canViewMoney), [isAdmin, canViewMoney]);
  const { isVisible } = useColumnVisibility("jobs", columns);

  const sorted = useMemo(() => {
    const out = [...filtered];
    out.sort((a, b) => {
      let cmp = 0;
      if (sort.key === "job") cmp = jobTitle(a).localeCompare(jobTitle(b));
      else if (sort.key === "value") cmp = a.value - b.value;
      else if (sort.key === "scheduled")
        cmp = (a.scheduledAt ? +new Date(a.scheduledAt) : 0) - (b.scheduledAt ? +new Date(b.scheduledAt) : 0);
      else cmp = (a.createdAt ? +new Date(a.createdAt) : 0) - (b.createdAt ? +new Date(b.createdAt) : 0);
      return cmp * sort.dir;
    });
    return out;
  }, [filtered, sort]);

  function toggleSort(key: SortKey) {
    setSort((s) =>
      s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: key === "job" || key === "scheduled" ? 1 : -1 },
    );
  }

  function exportRows(list: JobRow[], filename: string) {
    const headers = ["Job", "Customer", "Address", "Status", "Assigned to", "Value", "Date"];
    const lines = list.map((r) =>
      [
        jobTitle(r),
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
  const jobsWord = (n: number) => `${n} ${n === 1 ? "job" : "jobs"}`;
  function bulkArchive() {
    const ids = [...selected];
    startBulk(async () => {
      const results = await Promise.all(ids.map((id) => setJobArchived(id, true)));
      const done = results.filter((r) => !r.error).length;
      setSelected(new Set());
      router.refresh();
      if (done === ids.length) toast.success(`Archived ${jobsWord(done)}`);
      else toast.error(`Archived ${done} of ${jobsWord(ids.length)}. Try the rest again.`);
    });
  }
  // Delete what's selected (founder, 14 Oct 2026) — one call for the lot, and the toast
  // says what actually went.
  function bulkDelete() {
    const ids = [...selected];
    if (!confirm(`Delete ${jobsWord(ids.length)}? This can't be undone.`)) return;
    startBulk(async () => {
      try {
        const r = await deleteJobs(ids);
        setSelected(new Set());
        router.refresh();
        if (r.error) toast.error(r.error);
        else if (r.failed) toast.error(`Deleted ${r.deleted} of ${jobsWord(ids.length)}. ${r.failed} couldn't be deleted.`);
        else toast.success(`Deleted ${jobsWord(r.deleted)}`);
      } catch {
        toast.error("Couldn't delete those jobs. Check your connection and try again.");
      }
    });
  }
  function deleteOne(id: string) {
    if (!confirm("Delete this job? This can't be undone.")) return;
    startBulk(async () => {
      try {
        const r = await deleteJob(id);
        setSelected((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        router.refresh();
        if (r.error) toast.error(r.error);
        else toast.success("Job deleted");
      } catch {
        toast.error("Couldn't delete that job. Check your connection and try again.");
      }
    });
  }

  // ── Board / kanban (WEB-47/188) — drag a card to any column to set its status ──
  function handleDrop(target: JobStatus) {
    const id = dragId;
    setDragId(null);
    if (!id) return;
    startBulk(async () => {
      await setJobStatus(id, target);
      router.refresh();
    });
  }

  return (
    <div>
      {/* Bulk-action bar (WEB-48) */}
      {view === "list" && selected.size > 0 ? (
        <div className={BULK_BAR}>
          <span className="text-[13px] font-medium text-ink">{selected.size} selected</span>
          {/* Phones have no header checkbox, so the bar offers it. */}
          {!allSelected ? (
            <button onClick={toggleAll} disabled={pending} className={`${buttonClass("utility")} lg:hidden`}>
              <CheckCircle className="h-3.5 w-3.5" /> Select all
            </button>
          ) : null}
          <button
            onClick={() => runBulk(markComplete)}
            disabled={pending}
            className={buttonClass("utility")}
          >
            <Check className="h-3.5 w-3.5" /> Mark complete
          </button>
          {canViewMoney ? (
            <button
              onClick={() => runBulk(markPaid)}
              disabled={pending}
              className={buttonClass("utility")}
            >
              <CreditCard className="h-3.5 w-3.5" /> Mark as paid
            </button>
          ) : null}
          <button
            onClick={() => exportRows(selectedRows, "jobs-selection.csv")}
            disabled={pending}
            className={buttonClass("utility")}
          >
            <Download className="h-3.5 w-3.5" /> Export
          </button>
          {isAdmin ? (
            <button onClick={bulkArchive} disabled={pending} className={buttonClass("utility")}>
              <Archive className="h-3.5 w-3.5" /> Archive
            </button>
          ) : null}
          {isAdmin ? (
            <button
              onClick={bulkDelete}
              disabled={pending}
              className={`${buttonClass("utility")} text-red-600 hover:bg-red-50`}
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          ) : null}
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
          {JOB_STATUS_ORDER.map((key) => {
            const colRows = filtered.filter((r) => r.status === key);
            return (
              <div
                key={key}
                onDragOver={(e) => e.preventDefault()}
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
                      <p className="truncate text-[13px] font-medium text-ink">{jobTitle(r)}</p>
                      {r.customer ? (
                        <p className="mt-0.5 truncate text-[12px] text-muted">{r.customer}</p>
                      ) : r.address ? (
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
          {/* WEB-418 — the standalone "Display" pill is gone; its column options now live
              in the header's View sliders toggle (JobsToolbar). The table hugs the card's
              top hairline with nothing between it and the header divider.
              WEB-383 — no -mx-5 gutter bleed: it pushed the leading select column into the
              clipped bleed so the checkbox never showed. Sits in-flow, matching Certificates.
              WEB-471 — T_WRAP scrolls the table within the canvas instead of clipping columns
              off the edge on tablet. */}
          <div className={T_WRAP}>
            <table className={T_TABLE}>
              <thead>
                <tr className="group text-faint">
                  {/* WEB-419 — tight leading checkbox column; the select-all is invisible until
                      the header is hovered (or once any row is selected), like the mock. */}
                  <th className={selCell(hasSelection)}>
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all jobs"
                      className={checkboxClass(hasSelection)}
                    />
                  </th>
                  {/* Mock order (WEB-418): Job · Customer · Address · Status · Scheduled · Value · Assignee. */}
                  <th className={TH_LEAD}>
                    <button onClick={() => toggleSort("job")} className="flex items-center gap-1 hover:text-ink">
                      Job <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  {isVisible("customer") ? <th className={`${TH} hidden md:table-cell`}>Customer</th> : null}
                  {isVisible("address") ? <th className={`${TH} hidden lg:table-cell`}>Address</th> : null}
                  {isVisible("status") ? <th className={TH}>Status</th> : null}
                  {isVisible("scheduled") ? (
                    <th className={`${TH} hidden md:table-cell`}>
                      <button onClick={() => toggleSort("scheduled")} className="flex items-center gap-1 hover:text-ink">
                        Scheduled <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  ) : null}
                  {canViewMoney && isVisible("value") ? (
                    <th className={`${TH} hidden text-right md:table-cell`}>
                      <button onClick={() => toggleSort("value")} className="ml-auto flex items-center gap-1 hover:text-ink">
                        Value <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  ) : null}
                  {isAdmin && isVisible("assigned") ? <th className={`${TH} hidden md:table-cell`}>Assignee</th> : null}
                  <th className="w-8 px-2" />
                </tr>
              </thead>
              <tbody>
                {sorted.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-12 text-center text-[13px] text-faint">
                      No jobs match these filters.
                    </td>
                  </tr>
                ) : (
                  sorted.map((r) => {
                    const chip = JOB_STATUS_META[r.status];
                    // Shared row-menu content — rendered by both right-click (RowMenu)
                    // and the hover ⋯ button (RowDots) via the Radix primitive context.
                    const rowMenu = (
                      <>
                        <CMItem icon={ArrowRight} onSelect={() => router.push(`/dashboard/jobs/${r.id}`)}>
                          Open
                        </CMItem>
                        {/* On a phone this is how selecting starts: long-press, Select. */}
                        <CMItem icon={CheckCircle} onSelect={() => toggleRow(r.id)}>
                          {selected.has(r.id) ? "Deselect" : "Select"}
                        </CMItem>
                        <CMSub icon={Circle} label="Status" preview={JOB_STATUS_META[r.status].label}>
                          {pickableStatuses(canViewMoney).map((s) => (
                            <CMItem key={s} onSelect={() => run(() => setJobStatus(r.id, s))}>
                              <StatusBadge {...JOB_STATUS_META[s]} size="sm" />
                            </CMItem>
                          ))}
                        </CMSub>
                        {isAdmin ? (
                          <CMSub icon={Users} label="Assignee" preview={r.assignedName}>
                            {staff.map((s) => (
                              <CMItem key={s.id} onSelect={() => run(() => reassignJob(r.id, s.id))}>
                                <span className="flex items-center gap-2">
                                  <Avatar name={s.name} src={s.avatarUrl} size="xs" />
                                  {s.isSelf ? `${s.name} (you)` : s.name}
                                </span>
                              </CMItem>
                            ))}
                          </CMSub>
                        ) : null}
                        <CMSub icon={BarChart3} label="Priority" preview={r.priority ?? undefined}>
                          {PRIORITIES.map((p) => (
                            <CMItem key={p.level} onSelect={() => run(() => updateJobMeta(r.id, { priority: p.label }))}>
                              <span className="flex w-full items-center justify-between gap-2">
                                <PriorityBadge level={p.level} size="sm" />
                                {r.priority === p.label ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                              </span>
                            </CMItem>
                          ))}
                          <CMItem onSelect={() => run(() => updateJobMeta(r.id, { priority: null }))}>
                            <span className="flex w-full items-center justify-between gap-2">
                              <PriorityBadge level="none" size="sm" />
                              {!r.priority ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                            </span>
                          </CMItem>
                        </CMSub>
                        <DateSub value={r.targetDate} onPick={(v) => run(() => updateJobMeta(r.id, { targetDate: v }))} />
                        <LabelsSub value={r.labels} onPersist={(next) => startBulk(async () => { await updateJobMeta(r.id, { labels: next }); })} />
                        <CMSep />
                        <CMItem icon={Star} onSelect={() => run(() => setJobFavourite(r.id, !r.favourite))}>
                          {r.favourite ? "Remove favourite" : "Favourite"}
                        </CMItem>
                        <CMItem icon={Copy} onSelect={() => startBulk(async () => { await duplicateJob(r.id); router.refresh(); })}>
                          Duplicate
                        </CMItem>
                        <CMItem icon={Link} onSelect={() => copyLink(`/dashboard/jobs/${r.id}`)}>
                          Copy link
                        </CMItem>
                        {isAdmin ? (
                          <>
                            <CMSep />
                            <CMItem icon={Archive} onSelect={() => run(() => setJobArchived(r.id, true))}>
                              Archive
                            </CMItem>
                            <CMItem
                              icon={Trash2}
                              danger
                              onSelect={() => deleteOne(r.id)}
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
                        onClick={() => (tapSelects(hasSelection) ? toggleRow(r.id) : router.push(`/dashboard/jobs/${r.id}`))}
                        className={rowClass(selected.has(r.id))}
                      >
                        <td className={selCell(hasSelection)} onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selected.has(r.id)}
                            onChange={() => toggleRow(r.id)}
                            aria-label={`Select ${r.customer}`}
                            className={checkboxClass(selected.has(r.id) || hasSelection)}
                          />
                        </td>
                        <td className={`${TD_LEAD} text-ink`}>
                          <span className="flex items-center gap-1.5">
                            {r.favourite ? <Star className="h-3 w-3 shrink-0 text-amber-600" /> : null}
                            <span className="truncate font-medium">{jobTitle(r)}</span>
                          </span>
                          {/* WEB-471 — mobile stacked sub-lines: the Customer column is hidden
                              below md and Value below sm, so surface them here so nothing (esp.
                              money) is lost on narrow screens. */}
                          {r.customer || (canViewMoney && r.value) ? (
                            <span className="mt-0.5 block truncate text-[13px] text-muted md:hidden">
                              {[r.customer, canViewMoney && r.value ? gbp(r.value) : null].filter(Boolean).join(" · ")}
                            </span>
                          ) : null}
                        </td>
                        {isVisible("customer") ? (
                          <td className={`${TD} text-muted hidden md:table-cell`}>{r.customer || "—"}</td>
                        ) : null}
                        {isVisible("address") ? (
                          <td className={`${TD} text-muted hidden lg:table-cell`}>{r.address || "—"}</td>
                        ) : null}
                        {isVisible("status") ? (
                          <td className={`${TD} max-md:pl-1 max-md:pr-0`} onClick={(e) => e.stopPropagation()}>
                            <Menu>
                              <MenuButton className="rounded-full p-0.5 transition-colors hover:bg-paper data-[open]:bg-paper">
                                <StatusBadge {...chip} />
                              </MenuButton>
                              <MenuItems portal align="start" width={190} className="max-h-72 overflow-y-auto">
                                {pickableStatuses(canViewMoney).map((s) => (
                                  <button key={s} onClick={() => run(() => setJobStatus(r.id, s))} className={PICK_ITEM}>
                                    <StatusBadge {...JOB_STATUS_META[s]} size="sm" />
                                    {r.status === s ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                                  </button>
                                ))}
                              </MenuItems>
                            </Menu>
                          </td>
                        ) : null}
                        {isVisible("scheduled") ? (
                          <td className={`${TD} text-muted hidden md:table-cell`} suppressHydrationWarning>
                            {formatScheduled(r.scheduledAt)}
                          </td>
                        ) : null}
                        {canViewMoney && isVisible("value") ? (
                          <td className={`${TD} text-right text-ink tabular-nums hidden md:table-cell`}>
                            {r.value ? gbp(r.value) : "—"}
                          </td>
                        ) : null}
                        {isAdmin && isVisible("assigned") ? (
                          <td className={`${TD} hidden md:table-cell`} onClick={(e) => e.stopPropagation()}>
                            <Menu>
                              <MenuButton className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[13px] text-muted transition-colors hover:bg-paper hover:text-ink data-[open]:bg-paper">
                                <Avatar name={r.assignedName} src={r.assignedAvatar} size="xs" />
                                {r.assignedName}
                              </MenuButton>
                              <MenuItems portal align="start" width={220} className="max-h-64 overflow-y-auto">
                                {staff.map((s) => (
                                  <button key={s.id} onClick={() => run(() => reassignJob(r.id, s.id))} className={PICK_ITEM}>
                                    <span className="flex items-center gap-2">
                                      <Avatar name={s.name} src={s.avatarUrl} size="xs" />
                                      {s.isSelf ? `${s.name} (you)` : s.name}
                                    </span>
                                    {r.assignedTo === s.id ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                                  </button>
                                ))}
                              </MenuItems>
                            </Menu>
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
            {filtered.length} of {rows.length} {rows.length === 1 ? "job" : "jobs"}
          </p>
        </>
      )}
    </div>
  );
}
