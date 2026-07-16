"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Receipt, ShieldCheck, CraneTower, Plus, X, ChevronDown, Pencil, Download, ArrowSquareOut } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import FileAttachments from "./FileAttachments";
import PreviewOverlay from "./PreviewOverlay";
import { useJobTabs } from "./JobTabsContext";
import { linkCertToJob, unlinkCertFromJob } from "@/app/dashboard/jobs/actions";
import { linkJobToProject, unlinkJobFromProject } from "@/app/dashboard/projects/actions";
import type { DocItem } from "@/lib/documents";

/**
 * Jobs "Linked" section (WEB-222). Quote/Invoice stay as auto read-only chips (the
 * job owns them). Certificates and the Project are attachable in-place via faint
 * "+ Add <type>" buttons + a picker — backed by existing FKs (eicr_certificates.job_id,
 * jobs.project_id), no migration. Phase 2 (WEB-223) adds file attachments.
 */
const CHIP = "flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink";
const ADD = "inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink disabled:opacity-50";

export default function JobLinks({
  jobId,
  ownerId,
  hasQuote,
  showInvoice,
  certs,
  linkableCerts,
  linkedProject,
  projects,
  docs,
}: {
  jobId: string;
  ownerId: string;
  hasQuote: boolean;
  showInvoice: boolean;
  certs: { id: string; type: string; status: string | null }[];
  linkableCerts: { id: string; type: string }[];
  linkedProject: { id: string; name: string } | null;
  projects: { id: string; name: string }[];
  docs: DocItem[];
}) {
  const router = useRouter();
  const tabs = useJobTabs();
  const [pending, start] = useTransition();
  // WEB-441 — quote/invoice open a live preview overlay instead of navigating to the
  // jobs table (the old <Link href="/dashboard/quotes|invoices"> redirected to a
  // filtered Jobs list). "Edit" jumps to the in-job inline editor tab, staying here.
  const [preview, setPreview] = useState<"quote" | "invoice" | null>(null);
  const run = (fn: () => Promise<{ error: string | null }>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2.5">
        {/* Auto, read-only — the job owns these. WEB-359: the Quote chip only appears
            once the job actually has a quote (an estimate value), mirroring how the
            Invoice chip waits for an invoice. An empty/new job seeds a zero-value quote
            JSONB, so it must NOT surface a Quote link automatically. */}
        {hasQuote ? (
          <button type="button" onClick={() => setPreview("quote")} className={CHIP}>
            <FileText className="h-4 w-4" strokeWidth={2} /> Quote
          </button>
        ) : null}
        {showInvoice ? (
          <button type="button" onClick={() => setPreview("invoice")} className={CHIP}>
            <Receipt className="h-4 w-4" strokeWidth={2} /> Invoice
          </button>
        ) : null}

        {/* Attached certificates — removable */}
        {certs.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1 rounded-full border border-line bg-paper py-1 pl-3.5 pr-1.5 text-[13px] font-medium text-muted">
            <Link href="/dashboard/certificates" className="flex items-center gap-2 hover:text-ink">
              <ShieldCheck className="h-4 w-4" strokeWidth={2} />
              {c.type}
              {c.status === "completed" ? " ✓" : ""}
            </Link>
            <button
              onClick={() => run(() => unlinkCertFromJob(jobId, c.id))}
              disabled={pending}
              aria-label={`Unlink ${c.type}`}
              className="rounded-full p-0.5 text-faint hover:text-red-600 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}

        {/* Attached project — removable */}
        {linkedProject ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-paper py-1 pl-3.5 pr-1.5 text-[13px] font-medium text-muted">
            <Link href={`/dashboard/projects/${linkedProject.id}`} className="flex items-center gap-2 hover:text-ink">
              <CraneTower className="h-4 w-4" strokeWidth={2} />
              {linkedProject.name}
            </Link>
            <button
              onClick={() => run(() => unlinkJobFromProject(linkedProject.id, jobId))}
              disabled={pending}
              aria-label="Unlink project"
              className="rounded-full p-0.5 text-faint hover:text-red-600 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ) : null}
      </div>

      {/* Faint "+ Add <type>" buttons — attach in place, no navigation away */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {linkableCerts.length > 0 ? (
          <Menu>
            <MenuButton className={ADD}>
              <Plus className="h-3.5 w-3.5" /> Add Certificate <ChevronDown className="h-3.5 w-3.5" />
            </MenuButton>
            <MenuItems align="start" width={240} className="max-h-64 overflow-y-auto">
              {linkableCerts.map((c) => (
                <button
                  key={c.id}
                  onClick={() => run(() => linkCertToJob(jobId, c.id))}
                  className="flex w-full px-4 py-2 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"
                >
                  {c.type}
                </button>
              ))}
            </MenuItems>
          </Menu>
        ) : null}

        {!linkedProject && projects.length > 0 ? (
          <Menu>
            <MenuButton className={ADD}>
              <Plus className="h-3.5 w-3.5" /> Add Project <ChevronDown className="h-3.5 w-3.5" />
            </MenuButton>
            <MenuItems align="start" width={240} className="max-h-64 overflow-y-auto">
              {projects.map((p) => (
                <button
                  key={p.id}
                  onClick={() => run(() => linkJobToProject(p.id, jobId))}
                  className="flex w-full px-4 py-2 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"
                >
                  {p.name}
                </button>
              ))}
            </MenuItems>
          </Menu>
        ) : null}
      </div>

      {/* File attachments — Image / PDF / Receipt (WEB-223) */}
      <FileAttachments ownerId={ownerId} jobId={jobId} docs={docs} />

      {/* Quote preview (WEB-441) — the job's own quote document, live over the page.
          "Edit quote" jumps to the in-job Quote tab; never leaves the job. */}
      <PreviewOverlay
        open={preview === "quote"}
        onClose={() => setPreview(null)}
        title="Quote"
        subtitle="Preview"
        actions={[
          {
            label: "Edit quote",
            variant: "primary",
            icon: Pencil,
            onClick: () => tabs?.setActive("Quote"),
          },
          {
            label: "Open PDF",
            icon: ArrowSquareOut,
            href: `/pdf/quote/${jobId}`,
            target: "_blank",
          },
        ]}
      >
        <iframe src={`/pdf/quote/${jobId}`} title="Quote preview" className="h-[70vh] w-full border-0 bg-white" />
      </PreviewOverlay>

      {/* Invoice preview (WEB-441) — the branded invoice PDF, same generator as the
          emailed copy. "Edit invoice" jumps to the in-job Invoice tab. */}
      <PreviewOverlay
        open={preview === "invoice"}
        onClose={() => setPreview(null)}
        title="Invoice"
        subtitle="Preview"
        actions={[
          {
            label: "Edit invoice",
            variant: "primary",
            icon: Pencil,
            onClick: () => tabs?.setActive("Invoice"),
          },
          {
            label: "Download",
            icon: Download,
            href: `/dashboard/invoices/${jobId}/pdf`,
            download: true,
          },
        ]}
      >
        <iframe src={`/dashboard/invoices/${jobId}/pdf`} title="Invoice preview" className="h-[70vh] w-full border-0 bg-white" />
      </PreviewOverlay>
    </div>
  );
}
