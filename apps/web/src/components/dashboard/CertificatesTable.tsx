"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, ArrowRight, Circle, Copy, Check, CheckCircle, Trash2, Download, X } from "@/lib/icons";
import { StatusBadge } from "./StatusBadge";
import { RowMenu, RowDots, CMItem, CMSub, CMSep } from "./ContextMenu";
import { buttonClass } from "./Button";
import { setCertificateStatus, deleteCertificate } from "@/app/dashboard/certificates/actions";
import { toast } from "@/lib/toast";
import { useCertsFilter } from "./CertificatesFilter";
import { CERT_TYPE_META, CERT_STATUS_META, CERT_OUTCOME_META, certDisplayName, type CertStatus } from "@/lib/certificates-types";
import { T_TABLE, TH, TH_LEAD, TD, TD_LEAD, ICON_CELL, BULK_BAR, selCell, tapSelects, checkboxClass, rowClass } from "@/lib/table";

function shortDate(s: string | null): string {
  return s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

/** Copy an absolute app link to the clipboard (row-menu "Copy link"). */
function copyLink(path: string) {
  void navigator.clipboard?.writeText(window.location.origin + path);
  toast.success("Link copied");
}

// Bulk-bar button — the shared utility button style (WEB-437), matches JobsTable's bar.
const BULK_BTN = buttonClass("utility");

/**
 * Certificates table (WEB-368) — borderless, hover-highlight rows (CLAUDE.md #7),
 * row-click → the cert editor. All list controls (search / type / status / display /
 * export) live in the PageHeader cluster via <CertificatesToolbar>; this body has no
 * inline filter chrome. Reads the filtered rows + column visibility from context.
 *
 * WEB-383/384 — hover single-select + multi-select (Set-based, mirrors JobsTable), with
 * a bulk-action bar (set status · delete · export) wired to the existing per-cert server
 * actions in a loop, so each write hits the shared backend + realtime (reflects on mobile).
 */
export default function CertificatesTable() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });
  const { rows, filtered, isVisible } = useCertsFilter();

  // ── Selection + bulk actions (WEB-383/384) ──────────────────────────────────
  const allSelected = filtered.length > 0 && filtered.every((r) => selected.has(r.id));
  const hasSelection = selected.size > 0;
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
    start(async () => {
      await Promise.all(ids.map((id) => fn(id)));
      setSelected(new Set());
      router.refresh();
    });
  }
  // The toast says what actually went: a certificate the database won't let go stays.
  function bulkDelete() {
    const ids = [...selected];
    const word = (n: number) => `${n} certificate${n === 1 ? "" : "s"}`;
    if (!confirm(`Delete ${word(ids.length)}? This can't be undone.`)) return;
    start(async () => {
      try {
        const results = await Promise.all(ids.map((id) => deleteCertificate(id)));
        const done = results.filter((r) => !r.error).length;
        setSelected(new Set());
        router.refresh();
        if (done === ids.length) toast.success(`Deleted ${word(done)}`);
        else toast.error(done ? `Deleted ${done} of ${word(ids.length)}. ${ids.length - done} couldn't be deleted.` : results.find((r) => r.error)?.error ?? "Couldn't delete those certificates.");
      } catch {
        toast.error("Couldn't delete those certificates. Check your connection and try again.");
      }
    });
  }
  function exportSelected() {
    const headers = ["Client", "Type", "Status", "Outcome", "Inspection"];
    const lines = selectedRows.map((r) =>
      [
        r.client,
        CERT_TYPE_META[r.type].label,
        CERT_STATUS_META[r.status].label,
        r.outcome ? CERT_OUTCOME_META[r.outcome].label : "",
        r.inspectionDate ? new Date(r.inspectionDate).toLocaleDateString("en-GB") : "",
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(","),
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "certificates-selection.csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  const colCount = 2 + [isVisible("type"), isVisible("status"), isVisible("inspection")].filter(Boolean).length;

  return (
    <div>
      {/* Bulk-action bar (WEB-384) — appears when ≥1 row is selected. */}
      {hasSelection ? (
        <div className={BULK_BAR}>
          <span className="text-[13px] font-medium text-ink">{selected.size} selected</span>
          {!allSelected ? (
            <button onClick={toggleAll} disabled={pending} className={`${BULK_BTN} lg:hidden`}>
              <CheckCircle className="h-3.5 w-3.5" /> Select all
            </button>
          ) : null}
          <button onClick={() => runBulk((id) => setCertificateStatus(id, "in_progress"))} disabled={pending} className={BULK_BTN}>
            <Circle className="h-3.5 w-3.5" /> In progress
          </button>
          <button onClick={() => runBulk((id) => setCertificateStatus(id, "completed"))} disabled={pending} className={BULK_BTN}>
            <Check className="h-3.5 w-3.5" /> Completed
          </button>
          <button onClick={exportSelected} disabled={pending} className={BULK_BTN}>
            <Download className="h-3.5 w-3.5" /> Export
          </button>
          <button
            onClick={bulkDelete}
            disabled={pending}
            className={`${BULK_BTN} text-red-600 hover:bg-red-50`}
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
          <button onClick={() => setSelected(new Set())} className="ml-auto inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink">
            <X className="h-3.5 w-3.5" /> Clear
          </button>
        </div>
      ) : null}
      <table className={T_TABLE}>
        <thead>
          <tr className="group text-faint">
            <th className={selCell(hasSelection)}>
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                aria-label="Select all certificates"
                className={checkboxClass(hasSelection)}
              />
            </th>
            <th className={TH_LEAD}>Certificate</th>
            {isVisible("type") ? <th className={TH}>Type</th> : null}
            {isVisible("status") ? <th className={TH}>Status</th> : null}
            {isVisible("inspection") ? (
              <th className={`${TH} hidden text-right md:table-cell`}>Inspection</th>
            ) : null}
            <th className="w-8 px-2" />
          </tr>
        </thead>
        <tbody>
          {filtered.length === 0 ? (
            <tr>
              <td colSpan={colCount} className="px-5 py-12 text-center text-[13px] text-faint">
                {rows.length === 0 ? "No certificates yet." : "No certificates match these filters."}
              </td>
            </tr>
          ) : (
            filtered.map((r) => {
              const typeChip = CERT_TYPE_META[r.type];
              const statusChip = CERT_STATUS_META[r.status];
              const outcomeChip = r.outcome ? CERT_OUTCOME_META[r.outcome] : null;
              const isSel = selected.has(r.id);
              const rowMenu = (
                <>
                  <CMItem icon={ArrowRight} onSelect={() => router.push(`/dashboard/certificates/${r.id}`)}>
                    Open
                  </CMItem>
                  <CMItem icon={CheckCircle} onSelect={() => toggleRow(r.id)}>
                    {isSel ? "Deselect" : "Select"}
                  </CMItem>
                  <CMSub icon={Circle} label="Status" preview={CERT_STATUS_META[r.status].label}>
                    {(["in_progress", "completed"] as CertStatus[]).map((s) => (
                      <CMItem key={s} onSelect={() => run(() => setCertificateStatus(r.id, s))}>
                        <span className="flex flex-1 items-center justify-between">
                          <StatusBadge {...CERT_STATUS_META[s]} size="sm" />
                          {r.status === s ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                        </span>
                      </CMItem>
                    ))}
                  </CMSub>
                  <CMItem icon={Copy} onSelect={() => copyLink(`/dashboard/certificates/${r.id}`)}>
                    Copy link
                  </CMItem>
                  <CMSep />
                  <CMItem
                    icon={Trash2}
                    danger
                    onSelect={() => {
                      if (confirm("Delete this certificate? This can't be undone.")) run(() => deleteCertificate(r.id));
                    }}
                  >
                    Delete
                  </CMItem>
                </>
              );
              return (
                <RowMenu key={r.id} menu={rowMenu} width={210}>
                  <tr
                    onClick={() => (tapSelects(hasSelection) ? toggleRow(r.id) : router.push(`/dashboard/certificates/${r.id}`))}
                    className={rowClass(isSel)}
                  >
                    <td className={selCell(hasSelection)} onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSel}
                        onChange={() => toggleRow(r.id)}
                        aria-label={`Select ${r.client}`}
                        className={checkboxClass(isSel || hasSelection)}
                      />
                    </td>
                    <td className={TD_LEAD}>
                      {/* WEB-435 — the cert's display name `{number} – {type label}` is the
                          row identity; client + address sit underneath as context. */}
                      <div className="text-[13px] text-ink max-md:text-[15px] max-md:font-medium">{certDisplayName(r.certificateNumber, r.type)}</div>
                      <div className="truncate text-[13px] text-faint max-md:max-w-[60vw]">
                        {r.address && r.address !== r.client ? `${r.client} · ${r.address}` : r.client}
                      </div>
                    </td>
                    {isVisible("type") ? (
                      <td className={`${TD} max-md:hidden`}>
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-faint" />
                          {typeChip.label}
                        </span>
                      </td>
                    ) : null}
                    {isVisible("status") ? (
                      <td className={TD}>
                        <StatusBadge {...statusChip} />
                        {outcomeChip ? <StatusBadge {...outcomeChip} size="sm" className="ml-2" /> : null}
                      </td>
                    ) : null}
                    {isVisible("inspection") ? (
                      <td className={`${TD} text-right text-faint tabular-nums hidden md:table-cell`}>
                        {shortDate(r.inspectionDate)}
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
      <p className="mt-3 text-[13px] text-faint">
        {filtered.length} of {rows.length} {rows.length === 1 ? "certificate" : "certificates"}
      </p>
    </div>
  );
}
