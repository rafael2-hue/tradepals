"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, ArrowRight, Circle, Copy, Check } from "@/lib/icons";
import { StatusBadge } from "./StatusBadge";
import { RowMenu, RowDots, CMItem, CMSub } from "./ContextMenu";
import { setCertificateStatus } from "@/app/dashboard/certificates/actions";
import { useCertsFilter } from "./CertificatesFilter";
import { CERT_TYPE_META, CERT_STATUS_META, CERT_OUTCOME_META, type CertStatus } from "@/lib/certificates-types";

function shortDate(s: string | null): string {
  return s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

/** Copy an absolute app link to the clipboard (row-menu "Copy link"). */
function copyLink(path: string) {
  void navigator.clipboard?.writeText(window.location.origin + path);
}

/**
 * Certificates table (WEB-368) — borderless, hover-highlight rows (CLAUDE.md #7),
 * row-click → the cert editor. All list controls (search / type / status / display /
 * export) live in the PageHeader cluster via <CertificatesToolbar>; this body has no
 * inline filter chrome. Reads the filtered rows + column visibility from context.
 */
export default function CertificatesTable() {
  const router = useRouter();
  const [, start] = useTransition();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });
  const { rows, filtered, isVisible } = useCertsFilter();

  return (
    <div>
      <table className="w-full text-left">
        <thead>
          <tr className="text-[12px] text-faint">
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
              <td colSpan={5} className="px-5 py-12 text-center text-[13px] text-faint">
                {rows.length === 0 ? "No certificates yet." : "No certificates match these filters."}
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
      <p className="mt-3 text-[13px] text-faint">
        {filtered.length} of {rows.length} {rows.length === 1 ? "certificate" : "certificates"}
      </p>
    </div>
  );
}
