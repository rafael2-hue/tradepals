"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, Download, FileText, ArrowRight, Circle, Copy, Check } from "@/lib/icons";
import { StatusBadge } from "./StatusBadge";
import { RowMenu, RowDots, CMItem, CMSub } from "./ContextMenu";
import DisplayProperties from "./DisplayProperties";
import { useColumnVisibility, type ColumnDef } from "@/lib/use-column-visibility";
import { setCertificateStatus } from "@/app/dashboard/certificates/actions";
import {
  CERT_TYPE_META,
  CERT_STATUS_META,
  CERT_OUTCOME_META,
  type CertRow,
  type CertType,
  type CertStatus,
} from "@/lib/certificates-types";

const TYPES: CertType[] = ["eicr", "eic", "meiwc", "pat", "fire_alarm", "emergency_lighting", "ev_charger"];
const STATUSES: CertStatus[] = ["in_progress", "completed"];

const CERT_COLUMNS: ColumnDef[] = [
  { key: "client", label: "Client", always: true },
  { key: "type", label: "Type" },
  { key: "status", label: "Status" },
  { key: "inspection", label: "Inspection" },
];

function shortDate(s: string | null): string {
  return s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

/** Copy an absolute app link to the clipboard (row-menu "Copy link"). */
function copyLink(path: string) {
  void navigator.clipboard?.writeText(window.location.origin + path);
}

export default function CertificatesTable({ rows }: { rows: CertRow[] }) {
  const router = useRouter();
  const [, start] = useTransition();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });
  const [q, setQ] = useState("");
  const [type, setType] = useState<CertType | "all">("all");
  const [status, setStatus] = useState<CertStatus | "all">("all");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (type !== "all" && r.type !== type) return false;
      if (status !== "all" && r.status !== status) return false;
      if (
        term &&
        !r.client.toLowerCase().includes(term) &&
        !(r.address ?? "").toLowerCase().includes(term) &&
        !(r.certificateNumber ?? "").toLowerCase().includes(term)
      )
        return false;
      return true;
    });
  }, [rows, q, type, status]);

  function exportCsv() {
    const headers = ["Client", "Type", "Status", "Outcome", "Certificate no.", "Inspection date"];
    const lines = filtered.map((r) =>
      [
        r.client,
        CERT_TYPE_META[r.type].label,
        CERT_STATUS_META[r.status].label,
        r.outcome ? CERT_OUTCOME_META[r.outcome].label : "",
        r.certificateNumber ?? "",
        r.inspectionDate ? new Date(r.inspectionDate).toLocaleDateString("en-GB") : "",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "certificates.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const typeChips: { key: CertType | "all"; label: string }[] = [
    { key: "all", label: "All" },
    ...TYPES.map((t) => ({ key: t, label: CERT_TYPE_META[t].label })),
  ];
  const statusChips: { key: CertStatus | "all"; label: string }[] = [
    { key: "all", label: "Any status" },
    ...STATUSES.map((s) => ({ key: s, label: CERT_STATUS_META[s].label })),
  ];

  const { isVisible, toggle, reset } = useColumnVisibility("certificates", CERT_COLUMNS);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 focus-within:border-brand-400">
          <Search className="h-4 w-4 text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search client, address or cert no."
            className="w-60 bg-transparent text-[13px] text-ink outline-none placeholder:text-faint"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {typeChips.map((c) => (
            <button
              key={c.key}
              onClick={() => setType(c.key)}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                type === c.key ? "bg-ink text-paper" : "border border-line bg-paper text-muted hover:bg-canvas"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {statusChips.map((c) => (
            <button
              key={c.key}
              onClick={() => setStatus(c.key)}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                status === c.key ? "bg-ink text-paper" : "border border-line bg-paper text-muted hover:bg-canvas"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          <DisplayProperties columns={CERT_COLUMNS} isVisible={isVisible} toggle={toggle} reset={reset} />
          <button
            onClick={exportCsv}
            className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink"
          >
            <Download className="h-4 w-4" /> Export
          </button>
        </div>
      </div>

      <div className="mt-4">
        <table className="w-full text-left">
          <thead>
            <tr className="text-[12px] text-faint">
              <th className="px-5 py-3 font-medium">Client</th>
              {isVisible("type") ? <th className="px-5 py-3 font-medium">Type</th> : null}
              {isVisible("status") ? <th className="px-5 py-3 font-medium">Status</th> : null}
              {isVisible("inspection") ? <th className="hidden px-5 py-3 text-right font-medium md:table-cell">Inspection</th> : null}
              <th className="w-8 px-2" />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-[13px] text-faint">
                  No certificates match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const typeChip = CERT_TYPE_META[r.type];
                const statusChip = CERT_STATUS_META[r.status];
                const outcomeChip = r.outcome ? CERT_OUTCOME_META[r.outcome] : null;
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
                  </>
                );
                return (
                  <RowMenu key={r.id} menu={rowMenu} width={210}>
                  <tr
                    onClick={() => router.push(`/dashboard/certificates/${r.id}`)}
                    className="group cursor-pointer transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg"
                  >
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
      </div>
      <p className="mt-3 text-[13px] text-faint">
        {filtered.length} of {rows.length} {rows.length === 1 ? "certificate" : "certificates"}
      </p>
    </div>
  );
}
