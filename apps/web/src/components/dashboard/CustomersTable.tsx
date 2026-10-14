"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle, Copy, Trash2, Star, Archive, Link, ArrowUpDown, Download, X, Tag, Merge } from "@/lib/icons";
import {
  deleteContact,
  duplicateContact,
  setContactFavourite,
  setContactArchived,
  setContactTags,
  mergeContacts,
} from "@/app/dashboard/customers/actions";
import { RowMenu, RowDots, CMItem, CMSep } from "./ContextMenu";
import { useAuth } from "./AuthProvider";
import { useCustomersFilter } from "./CustomersFilter";
import { toast } from "@/lib/toast";
import { useColumnVisibility } from "@/lib/use-column-visibility";
import { customersColumns } from "@/lib/table-columns";
import { T_TABLE, T_WRAP, TH, TH_LEAD, TD, TD_LEAD, ICON_CELL, BULK_BAR, selCell, tapSelects, checkboxClass, rowClass } from "@/lib/table";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

/** "Last activity" (WEB-419) in the mock's style — Today / Yesterday / N days ago /
 *  N week(s)/month(s) ago, an absolute "12 Jun" further out, "—" if never. Relative to
 *  "now" so it renders client-side (the cell carries suppressHydrationWarning). */
function formatRelativePast(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "—";
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const days = Math.round((+startOfDay(new Date()) - +startOfDay(d)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 14) return "1 week ago";
  if (days < 28) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 60) return "1 month ago";
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** The customer "Tag" (segment) badge (WEB-419) — a neutral outlined badge, 1px line
 *  border, 11px muted. Uses the shared tight near-square radius (design #8, WEB-460 —
 *  no fully-rounded pills); matches the editable CustomerTags badges. Neutral only —
 *  never a status colour or blue (money-only, rule #2). */
function TagPill({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center rounded-md border border-line px-2 py-0.5 text-[11px] font-medium text-muted">
      {name}
    </span>
  );
}

/** Copy an absolute app link to the clipboard (row-menu "Copy link"). */
function copyLink(path: string) {
  void navigator.clipboard?.writeText(window.location.origin + path);
  toast.success("Link copied");
}

// Bulk-bar button — utility style, rounded to match JobsTable's bar (CLAUDE.md #13).
const BULK_BTN =
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5 disabled:opacity-50";

/**
 * Customers list (WEB-112/113). Sort + tag filter come from CustomersFilter (the
 * header sliders button holds the tag filter; columns sort). Search is the global
 * account search — no per-page search bar (rule #11).
 *
 * WEB-383/384 — hover single-select + multi-select (Set-based, mirrors JobsTable), with a
 * bulk-action bar (add tag · merge · archive · delete · export) wired to the existing per-
 * contact server actions in a loop, so writes hit the shared backend + realtime (mobile
 * reflects). Only rows backed by a real contact record (contactId) are actioned; job-derived
 * pseudo-customers are skipped. Destructive/merge/archive gated to admins (mirrors the row menu).
 */
export default function CustomersTable() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const { sorted, canViewMoney, tag, toggleSort } = useCustomersFilter();
  const [pending, start] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  // ── Selection + bulk actions (WEB-383/384) ──────────────────────────────────
  const allSelected = sorted.length > 0 && sorted.every((c) => selected.has(c.key));
  const hasSelection = selected.size > 0;
  const selectedRows = sorted.filter((c) => selected.has(c.key));
  // Only rows backed by a real contact record can be actioned server-side.
  const actionable = selectedRows.filter((c) => c.contactId);
  function toggleRow(key: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }
  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(sorted.map((c) => c.key)));
  }
  function bulkArchive() {
    start(async () => {
      await Promise.all(actionable.map((c) => setContactArchived(c.contactId!, true)));
      setSelected(new Set());
      router.refresh();
      toast.success(`Archived ${actionable.length} customer${actionable.length === 1 ? "" : "s"}`);
    });
  }
  // The toast says what actually went: a customer the database won't let go stays.
  function bulkDelete() {
    const word = (n: number) => `${n} customer${n === 1 ? "" : "s"}`;
    const total = actionable.length;
    if (!confirm(`Delete ${word(total)}? This can't be undone.`)) return;
    start(async () => {
      try {
        const results = await Promise.all(actionable.map((c) => deleteContact(c.contactId!)));
        const done = results.filter((r) => !r.error).length;
        setSelected(new Set());
        router.refresh();
        if (done === total) toast.success(`Deleted ${word(done)}`);
        else toast.error(done ? `Deleted ${done} of ${word(total)}. ${total - done} couldn't be deleted.` : results.find((r) => r.error)?.error ?? "Couldn't delete those customers.");
      } catch {
        toast.error("Couldn't delete those customers. Check your connection and try again.");
      }
    });
  }
  function bulkTag() {
    const t = window.prompt("Add a tag to the selected customers")?.trim();
    if (!t) return;
    start(async () => {
      // setContactTags REPLACES the tag set — merge onto each row's existing tags to ADD.
      await Promise.all(actionable.map((c) => setContactTags(c.contactId!, Array.from(new Set([...(c.tags ?? []), t])))));
      setSelected(new Set());
      router.refresh();
      toast.success(`Tagged ${actionable.length} customer${actionable.length === 1 ? "" : "s"}`);
    });
  }
  function bulkMerge() {
    if (actionable.length < 2) return;
    const [primary, ...dups] = actionable;
    if (!confirm(`Merge ${dups.length} customer${dups.length === 1 ? "" : "s"} into "${primary.name}"? This can't be undone.`))
      return;
    start(async () => {
      // Sequential — each merge folds a duplicate into the same primary; parallel would race.
      for (const d of dups) await mergeContacts(primary.contactId!, d.contactId!);
      setSelected(new Set());
      router.refresh();
      toast.success("Customers merged");
    });
  }
  function exportSelected() {
    const headers = [
      "Customer",
      "Email",
      "Phone",
      "Address",
      "Tag",
      "Jobs",
      ...(canViewMoney ? ["Lifetime value"] : []),
      "Last activity",
    ];
    const lines = selectedRows.map((c) =>
      [
        c.name,
        c.email ?? "",
        c.phone ?? "",
        c.address ?? "",
        (c.tags ?? []).join("; "),
        c.jobCount,
        ...(canViewMoney ? [c.lifetimeValue ?? 0] : []),
        c.lastActivity ? new Date(c.lastActivity).toLocaleDateString("en-GB") : "",
      ]
        .map((x) => `"${String(x).replace(/"/g, '""')}"`)
        .join(","),
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "customers-selection.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  // Column picker (WEB-179/418) — value column only exists when the user can see money.
  // Shared with the header's Filter & view sliders toggle (CustomersActions).
  const columns = useMemo(() => customersColumns(canViewMoney), [canViewMoney]);
  const { isVisible } = useColumnVisibility("customers", columns);
  const colCount =
    2 +
    [
      isVisible("contact"),
      isVisible("address"),
      isVisible("tag"),
      isVisible("jobs"),
      canViewMoney && isVisible("value"),
      isVisible("activity"),
    ].filter(Boolean).length +
    1;

  return (
    <div>
      {/* WEB-418 — the standalone "Display" pill is gone; column options live in the
          header's Filter & view sliders toggle (CustomersActions). Table hugs the top. */}
      {/* Bulk-action bar (WEB-384) — appears when ≥1 row is selected. */}
      {hasSelection ? (
        <div className={BULK_BAR}>
          <span className="text-[13px] font-medium text-ink">
            {selected.size} selected
            {actionable.length !== selected.size ? (
              <span className="ml-1 font-normal text-faint">({actionable.length} editable)</span>
            ) : null}
          </span>
          {!allSelected ? (
            <button onClick={toggleAll} disabled={pending} className={`${BULK_BTN} lg:hidden`}>
              <CheckCircle className="h-3.5 w-3.5" /> Select all
            </button>
          ) : null}
          <button onClick={bulkTag} disabled={pending || actionable.length === 0} className={BULK_BTN}>
            <Tag className="h-3.5 w-3.5" /> Add tag
          </button>
          {isAdmin ? (
            <button onClick={bulkMerge} disabled={pending || actionable.length < 2} className={BULK_BTN}>
              <Merge className="h-3.5 w-3.5" /> Merge
            </button>
          ) : null}
          <button onClick={exportSelected} disabled={pending || selectedRows.length === 0} className={BULK_BTN}>
            <Download className="h-3.5 w-3.5" /> Export
          </button>
          {isAdmin ? (
            <button onClick={bulkArchive} disabled={pending || actionable.length === 0} className={BULK_BTN}>
              <Archive className="h-3.5 w-3.5" /> Archive
            </button>
          ) : null}
          {isAdmin ? (
            <button onClick={bulkDelete} disabled={pending || actionable.length === 0} className={`${BULK_BTN} text-red-600 hover:bg-red-50`}>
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
                aria-label="Select all customers"
                className={checkboxClass(hasSelection)}
              />
            </th>
            <th className={TH_LEAD}>
              <button onClick={() => toggleSort("name")} className="flex items-center gap-1 hover:text-ink">
                Customer <ArrowUpDown className="h-3 w-3" />
              </button>
            </th>
            {isVisible("contact") ? <th className={`${TH} hidden md:table-cell`}>Contact</th> : null}
            {isVisible("address") ? <th className={`${TH} hidden lg:table-cell`}>Address</th> : null}
            {isVisible("tag") ? <th className={`${TH} hidden md:table-cell`}>Tag</th> : null}
            {isVisible("jobs") ? (
              <th className={TH}>
                <button onClick={() => toggleSort("jobs")} className="flex items-center gap-1 hover:text-ink">
                  Jobs <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
            ) : null}
            {canViewMoney && isVisible("value") ? (
              <th className={`${TH} hidden text-right sm:table-cell`}>
                <button onClick={() => toggleSort("value")} className="ml-auto flex items-center gap-1 hover:text-ink">
                  Lifetime value <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
            ) : null}
            {isVisible("activity") ? (
              <th className={`${TH} hidden pl-[22px] lg:table-cell`}>Last activity</th>
            ) : null}
            <th className="w-8 px-2" />
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td colSpan={colCount} className="px-5 py-12 text-center text-[13px] text-faint">
                {tag ? `No customers tagged "${tag}".` : "No customers yet."}
              </td>
            </tr>
          ) : (
            sorted.map((c) => {
              const isSel = selected.has(c.key);
              const rowMenu = (
                <>
                  <CMItem icon={ArrowRight} onSelect={() => router.push(`/dashboard/customers/${encodeURIComponent(c.key)}`)}>
                    Open
                  </CMItem>
                  <CMItem icon={CheckCircle} onSelect={() => toggleRow(c.key)}>
                    {isSel ? "Deselect" : "Select"}
                  </CMItem>
                  {c.contactId ? (
                    <>
                      <CMSep />
                      <CMItem icon={Star} onSelect={() => run(() => setContactFavourite(c.contactId!, !c.favourite))}>
                        {c.favourite ? "Remove favourite" : "Favourite"}
                      </CMItem>
                      <CMItem icon={Copy} onSelect={() => run(() => duplicateContact(c.contactId!))}>
                        Duplicate
                      </CMItem>
                    </>
                  ) : null}
                  <CMItem icon={Link} onSelect={() => copyLink(`/dashboard/customers/${encodeURIComponent(c.key)}`)}>
                    Copy link
                  </CMItem>
                  {isAdmin && c.contactId ? (
                    <>
                      <CMSep />
                      <CMItem icon={Archive} onSelect={() => run(() => setContactArchived(c.contactId!, true))}>
                        Archive
                      </CMItem>
                      <CMItem
                        icon={Trash2}
                        danger
                        onSelect={() => {
                          if (confirm("Delete this customer?")) run(() => deleteContact(c.contactId!));
                        }}
                      >
                        Delete
                      </CMItem>
                    </>
                  ) : null}
                </>
              );
              return (
                <RowMenu key={c.key} menu={rowMenu} width={210}>
                  <tr
                    onClick={() =>
                      tapSelects(hasSelection) ? toggleRow(c.key) : router.push(`/dashboard/customers/${encodeURIComponent(c.key)}`)
                    }
                    className={rowClass(isSel)}
                  >
                    <td className={selCell(hasSelection)} onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSel}
                        onChange={() => toggleRow(c.key)}
                        aria-label={`Select ${c.name}`}
                        className={checkboxClass(isSel || hasSelection)}
                      />
                    </td>
                    <td className={`${TD_LEAD} text-ink`}>
                      <span className="flex items-center gap-1.5">
                        {c.favourite ? <Star className="h-3 w-3 shrink-0 text-amber-600" /> : null}
                        <span className="truncate font-medium">{c.name}</span>
                      </span>
                      {/* WEB-471 — mobile stacked sub-lines: Contact is hidden below md and
                          Lifetime value below sm, so surface them here so the money column is
                          never lost on narrow screens. */}
                      {/* Phones: one line — how to reach them, how many jobs, what they're worth. */}
                      <span className="mt-0.5 block truncate text-[13px] text-muted md:hidden">
                        {[
                          c.phone || c.email,
                          `${c.jobCount} job${c.jobCount === 1 ? "" : "s"}`,
                          canViewMoney && c.lifetimeValue ? gbp(c.lifetimeValue) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </td>
                    {isVisible("contact") ? (
                      <td className={`${TD} text-muted hidden md:table-cell`}>
                        {[c.email, c.phone].filter(Boolean).join(" · ") || "—"}
                      </td>
                    ) : null}
                    {isVisible("address") ? (
                      <td className={`${TD} text-muted hidden lg:table-cell`}>{c.address || "—"}</td>
                    ) : null}
                    {isVisible("tag") ? (
                      <td className={`${TD} hidden md:table-cell`}>
                        {(c.tags ?? []).length ? (
                          <span className="flex flex-wrap gap-1">
                            {(c.tags ?? []).map((t) => (
                              <TagPill key={t} name={t} />
                            ))}
                          </span>
                        ) : (
                          <span className="text-faint">—</span>
                        )}
                      </td>
                    ) : null}
                    {isVisible("jobs") ? (
                      <td className={`${TD} text-muted tabular-nums hidden md:table-cell`}>{c.jobCount}</td>
                    ) : null}
                    {canViewMoney && isVisible("value") ? (
                      <td className={`${TD} text-right text-ink tabular-nums hidden md:table-cell`}>
                        {c.lifetimeValue ? gbp(c.lifetimeValue) : "—"}
                      </td>
                    ) : null}
                    {isVisible("activity") ? (
                      <td className={`${TD} text-muted hidden pl-[22px] lg:table-cell`} suppressHydrationWarning>
                        {formatRelativePast(c.lastActivity)}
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
    </div>
  );
}
