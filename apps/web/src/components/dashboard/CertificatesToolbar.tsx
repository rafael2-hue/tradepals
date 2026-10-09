"use client";

import { Search, Filter, Download } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import DisplayProperties from "./DisplayProperties";
import { useCertsFilter, CERT_COLUMNS } from "./CertificatesFilter";
import Tip from "./Tip";
import {
  CERT_TYPE_META,
  CERT_STATUS_META,
  CERT_OUTCOME_META,
  type CertRow,
  type CertType,
  type CertStatus,
} from "@/lib/certificates-types";

/**
 * Certificates header action cluster (WEB-368): Filter (search + type + status) ·
 * Display (columns) · Export — the round-icon buttons that hold what used to be
 * inline chrome in the table body (CLAUDE.md #9/#11). Reads shared state from
 * CertificatesFilter so the table reacts. Active filter = subtle grey, not a solid
 * onyx fill (CLAUDE.md #2/#7). Matches the Jobs/Customers header pattern.
 */
const TYPES: CertType[] = ["eicr", "eic", "meiwc", "pat", "fire_alarm", "emergency_lighting", "ev_charger"];
const STATUSES: CertStatus[] = ["in_progress", "completed"];

const ROUND =
  "group/tip relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink data-[open]:bg-ink/5 data-[open]:text-ink";
const CHIP_ON = "bg-canvas text-ink"; // subtle grey highlight — NOT bg-ink (#2/#7)
const CHIP_OFF = "text-muted hover:bg-canvas hover:text-ink";

function exportCsv(list: CertRow[]) {
  const headers = ["Client", "Type", "Status", "Outcome", "Certificate no.", "Inspection date"];
  const lines = list.map((r) =>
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

export default function CertificatesToolbar() {
  const f = useCertsFilter();

  const typeChips: { key: CertType | "all"; label: string }[] = [
    { key: "all", label: "All" },
    ...TYPES.map((t) => ({ key: t, label: CERT_TYPE_META[t].label })),
  ];
  const statusChips: { key: CertStatus | "all"; label: string }[] = [
    { key: "all", label: "Any status" },
    ...STATUSES.map((s) => ({ key: s, label: CERT_STATUS_META[s].label })),
  ];

  return (
    <>
      {/* Filter — search + type + status */}
      <Menu>
        <MenuButton aria-label="Filter" className={ROUND}>
          <span className="relative flex">
            <Filter className="h-4 w-4" strokeWidth={2} />
            {f.activeFilterCount ? (
              <span className="absolute -right-1.5 -top-1.5 h-1.5 w-1.5 rounded-full bg-ink" />
            ) : null}
          </span>
          <Tip label="Filter" align="end" />
        </MenuButton>
        <MenuItems align="end" width={280} closeOnClick={false} className="p-3">
          <div className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-2.5 py-1.5 focus-within:border-ink/40">
            <Search className="h-3.5 w-3.5 shrink-0 text-faint" />
            <input
              value={f.q}
              onChange={(e) => f.setQ(e.target.value)}
              placeholder="Search client, address or cert no."
              className="w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-faint"
            />
          </div>

          <p className="px-1 pb-1.5 pt-3 text-[11px] font-medium text-faint">Type</p>
          <div className="flex flex-wrap gap-1.5">
            {typeChips.map((c) => (
              <button
                key={c.key}
                onClick={() => f.setType(c.key)}
                className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  f.type === c.key ? CHIP_ON : CHIP_OFF
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <p className="px-1 pb-1.5 pt-3 text-[11px] font-medium text-faint">Status</p>
          <div className="flex flex-wrap gap-1.5">
            {statusChips.map((c) => (
              <button
                key={c.key}
                onClick={() => f.setStatus(c.key)}
                className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  f.status === c.key ? CHIP_ON : CHIP_OFF
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </MenuItems>
      </Menu>

      {/* Display — column visibility (shared control, rendered as a round button) */}
      <DisplayProperties
        columns={CERT_COLUMNS}
        isVisible={f.isVisible}
        toggle={f.toggle}
        reset={f.reset}
        buttonClassName={ROUND}
      />

      {/* Export */}
      <button onClick={() => exportCsv(f.filtered)} title="Export CSV" aria-label="Export CSV" className={`${ROUND} max-md:hidden`}>
        <Download className="h-4 w-4" strokeWidth={2} />
      </button>
    </>
  );
}
