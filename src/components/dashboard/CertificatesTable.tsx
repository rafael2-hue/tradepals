"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, ArrowRight, Circle, Copy, Check, Trash2, Download, X } from "@/lib/icons";
import { StatusBadge } from "./StatusBadge";
import { RowMenu, RowDots, CMItem, CMSub, CMSep } from "./ContextMenu";
import { setCertificateStatus, deleteCertificate } from "@/app/dashboard/certificates/actions";
import { toast } from "@/lib/toast";
import { useCertsFilter } from "./CertificatesFilter";
import { CERT_TYPE_META, CERT_STATUS_META, CERT_OUTCOME_META, type CertStatus } from "@/lib/certificates-types";

function shortDate(s: string | null): string {
  return s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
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
        <div className="mb-3 flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-canvas px-4 py-2.5">
          <span className="text-[13px] font-medium text-ink">{selected.size} selected</span>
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
            onClick={() => {
              if (confirm(`Delete ${selected.size} certificate${selected.size === 1 ? "" : "s"}? This can't be undone.`))
                runBulk((id) => deleteCertificate(id));
            }}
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
      <table className="w-full text-left">
        <thead>
          <tr className="text-[12px] text-faint">
            <th className="w-9 px-2 py-3">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                aria-label="Select all certificates"
                className="h-3.5 w-3.5 cursor-pointer accent-ink align-middle"
              />
            </th>
            <th className="px-5 py-3 font-medium">Client</th>
            {isVisible("type") ? <th className="px-5 py-3 font-medium">Type</th> : null}
            {isVisible("status") ? <th className="px-5 py-3 font-medium">Status</th> : null}
            {isVisible("inspection") ? (
              <th className="hidden px-5 py-3 text-right font-medium md:table-cell">Inspection</th>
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
                    onClick={() => router.push(`/dashboard/certificates/${r.id}`)}
                    className="group cursor-pointer transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg"
                  >
                    <td className="w-9 px-2 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSel}
                        onChange={() => toggleRow(r.id)}
                        aria-label={`Select ${r.client}`}
                        className={`h-3.5 w-3.5 cursor-pointer accent-ink align-middle transition-opacity ${
                          isSel || hasSelection ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                        }`}
                      />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="text-[13px] text-ink">{r.client}</div>
                      {r.address && r.address !== r.client ? (
                        <div className="text-[13px] text-faint">{r.address}</div>
                      ) : null}
                    </td>
                    {isVisible("type") ? (
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-faint" />
                          {typeChip.label}
                        </span>
                      </td>
                    ) : null}
                    {isVisible("status") ? (
                      <td className="px-5 py-3.5">
                        <StatusBadge {...statusChip} />
                        {outcomeChip ? <StatusBadge {...outcomeChip} size="sm" className="ml-2" /> : null}
                      </td>
                    ) : null}
                    {isVisible("inspection") ? (
                      <td className="hidden px-5 py-3.5 text-right text-[13px] text-faint md:table-cell">
                        {shortDate(r.inspectionDate)}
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
      <p className="mt-3 text-[13px] text-faint">
        {filtered.length} of {rows.length} {rows.length === 1 ? "certificate" : "certificates"}
      </p>
    </div>
  );
}
