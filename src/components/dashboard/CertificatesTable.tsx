"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Download } from "lucide-react";
import {
  CERT_TYPE_META,
  CERT_STATUS_META,
  CERT_OUTCOME_META,
  type CertRow,
  type CertType,
  type CertStatus,
} from "@/lib/certificates-types";

const TYPES: CertType[] = ["eicr", "eic", "meiwc"];
const STATUSES: CertStatus[] = ["in_progress", "completed"];

function shortDate(s: string | null): string {
  return s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

export default function CertificatesTable({ rows }: { rows: CertRow[] }) {
  const router = useRouter();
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

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 focus-within:border-brand-400">
          <Search className="h-4 w-4 text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search client, address or cert no."
            className="w-60 bg-transparent text-[14px] text-ink outline-none placeholder:text-faint"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {typeChips.map((c) => (
            <button
              key={c.key}
              onClick={() => setType(c.key)}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                type === c.key ? "bg-ink text-white" : "border border-line bg-paper text-muted hover:bg-canvas"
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
                status === c.key ? "bg-ink text-white" : "border border-line bg-paper text-muted hover:bg-canvas"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <button
          onClick={exportCsv}
          className="ml-auto flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink"
        >
          <Download className="h-4 w-4" /> Export
        </button>
      </div>

      <div className="mt-4 overflow-hidden rounded-[26px] border border-line bg-paper shadow-soft">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-line text-[12px] uppercase tracking-wide text-faint">
              <th className="px-5 py-3 font-medium">Client</th>
              <th className="px-5 py-3 font-medium">Type</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="hidden px-5 py-3 text-right font-medium md:table-cell">Inspection</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-12 text-center text-[14px] text-faint">
                  No certificates match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const typeChip = CERT_TYPE_META[r.type];
                const statusChip = CERT_STATUS_META[r.status];
                const outcomeChip = r.outcome ? CERT_OUTCOME_META[r.outcome] : null;
                return (
                  <tr
                    key={r.id}
                    onClick={() => router.push(`/dashboard/certificates/${r.id}`)}
                    className="cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-canvas"
                  >
                    <td className="px-5 py-3.5">
                      <div className="text-[15px] text-ink">{r.client}</div>
                      {r.address && r.address !== r.client ? (
                        <div className="text-[13px] text-faint">{r.address}</div>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${typeChip.tone}`}>
                        {typeChip.label}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${statusChip.tone}`}>
                        {statusChip.label}
                      </span>
                      {outcomeChip ? (
                        <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-medium ${outcomeChip.tone}`}>
                          {outcomeChip.label}
                        </span>
                      ) : null}
                    </td>
                    <td className="hidden px-5 py-3.5 text-right text-[14px] text-faint md:table-cell">
                      {shortDate(r.inspectionDate)}
                    </td>
                  </tr>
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
