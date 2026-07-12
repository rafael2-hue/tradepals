"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Copy, Trash2, Star, Archive, Link, ArrowUpDown, Download, X, Tag, Merge } from "@/lib/icons";
import {
  deleteContact,
  duplicateContact,
  setContactFavourite,
  setContactArchived,
  setContactTags,
  mergeContacts,
} from "@/app/dashboard/customers/actions";
import { RowMenu, RowDots, CMItem, CMSep } from "./ContextMenu";
import { LabelChip } from "./StatusBadge";
import { useAuth } from "./AuthProvider";
import { useCustomersFilter } from "./CustomersFilter";
import { toast } from "@/lib/toast";
import DisplayProperties from "./DisplayProperties";
import { useColumnVisibility, type ColumnDef } from "@/lib/use-column-visibility";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

/** Copy an absolute app link to the clipboard (row-menu "Copy link"). */
function copyLink(path: string) {
  void navigator.clipboard?.writeText(window.location.origin + path);
  toast.success("Link copied");
}

// Bulk-bar button — utility style, rounded to match JobsTable's bar (CLAUDE.md #13).
const BULK_BTN =
  "inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-canvas disabled:opacity-50";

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
  function bulkDelete() {
    if (!confirm(`Delete ${actionable.length} customer${actionable.length === 1 ? "" : "s"}? This can't be undone.`)) return;
    start(async () => {
      await Promise.all(actionable.map((c) => deleteContact(c.contactId!)));
      setSelected(new Set());
      router.refresh();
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
    const headers = ["Customer", "Email", "Phone", "Address", "Jobs", ...(canViewMoney ? ["Lifetime value"] : [])];
    const lines = selectedRows.map((c) =>
      [
        c.name,
        c.email ?? "",
        c.phone ?? "",
        c.address ?? "",
        c.jobCount,
        ...(canViewMoney ? [c.lifetimeValue ?? 0] : []),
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

  // Column picker (WEB-179) — value column only exists when the user can see money.
  const columns = useMemo<ColumnDef[]>(
    () => [
      { key: "customer", label: "Customer", always: true },
      { key: "contact", label: "Contact" },
      { key: "address", label: "Address" },
      { key: "jobs", label: "Jobs" },
      ...(canViewMoney ? [{ key: "value", label: "Lifetime value" } as ColumnDef] : []),
    ],
    [canViewMoney],
  );
  const { isVisible, toggle, reset } = useColumnVisibility("customers", columns);
  const colCount =
    2 +
    [isVisible("contact"), isVisible("address"), isVisible("jobs"), canViewMoney && isVisible("value")].filter(Boolean)
      .length +
    1;

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <DisplayProperties columns={columns} isVisible={isVisible} toggle={toggle} reset={reset} />
      </div>
      {/* Bulk-action bar (WEB-384) — appears when ≥1 row is selected. */}
      {hasSelection ? (
        <div className="mb-3 flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-canvas px-4 py-2.5">
          <span className="text-[13px] font-medium text-ink">
            {selected.size} selected
            {actionable.length !== selected.size ? (
              <span className="ml-1 font-normal text-faint">({actionable.length} editable)</span>
            ) : null}
          </span>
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
                aria-label="Select all customers"
                className="h-3.5 w-3.5 cursor-pointer accent-ink align-middle"
              />
            </th>
            <th className="px-5 py-3 font-medium">
              <button onClick={() => toggleSort("name")} className="flex items-center gap-1 hover:text-ink">
                Customer <ArrowUpDown className="h-3 w-3" />
              </button>
            </th>
            {isVisible("contact") ? <th className="hidden px-5 py-3 font-medium md:table-cell">Contact</th> : null}
            {isVisible("address") ? <th className="hidden px-5 py-3 font-medium lg:table-cell">Address</th> : null}
            {isVisible("jobs") ? (
              <th className="px-5 py-3 text-right font-medium">
                <button onClick={() => toggleSort("jobs")} className="ml-auto flex items-center gap-1 hover:text-ink">
                  Jobs <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
            ) : null}
            {canViewMoney && isVisible("value") ? (
              <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">
                <button onClick={() => toggleSort("value")} className="ml-auto flex items-center gap-1 hover:text-ink">
                  Lifetime <ArrowUpDown className="h-3 w-3" />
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
                    onClick={() => router.push(`/dashboard/customers/${encodeURIComponent(c.key)}`)}
                    className="group cursor-pointer transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg"
                  >
                    <td className="w-9 px-2 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSel}
                        onChange={() => toggleRow(c.key)}
                        aria-label={`Select ${c.name}`}
                        className={`h-3.5 w-3.5 cursor-pointer accent-ink align-middle transition-opacity ${
                          isSel || hasSelection ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                        }`}
                      />
                    </td>
                    <td className="px-5 py-3.5 text-[13px] text-ink">
                      <span>{c.name}</span>
                      {(c.tags ?? []).length ? (
                        <span className="mt-1 flex flex-wrap gap-1">
                          {(c.tags ?? []).map((t) => (
                            <LabelChip key={t} name={t} size="sm" />
                          ))}
                        </span>
                      ) : null}
                    </td>
                    {isVisible("contact") ? (
                      <td className="hidden px-5 py-3.5 text-[13px] text-muted md:table-cell">{c.email || c.phone || "—"}</td>
                    ) : null}
                    {isVisible("address") ? (
                      <td className="hidden px-5 py-3.5 text-[13px] text-muted lg:table-cell">{c.address || "—"}</td>
                    ) : null}
                    {isVisible("jobs") ? (
                      <td className="px-5 py-3.5 text-right text-[13px] text-ink">{c.jobCount}</td>
                    ) : null}
                    {canViewMoney && isVisible("value") ? (
                      <td className="hidden px-5 py-3.5 text-right text-[13px] text-ink sm:table-cell">
                        {c.lifetimeValue ? gbp(c.lifetimeValue) : "—"}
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
    </div>
  );
}
