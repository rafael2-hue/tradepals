"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Plus, X, ChevronDown } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import FileAttachments from "./FileAttachments";
import { linkCertToProject, unlinkCertFromProject } from "@/app/dashboard/projects/actions";
import type { DocItem } from "@/lib/documents";

/**
 * Project "Linked" section (WEB-223). Attach certificates in-place
 * (eicr_certificates.project_id) + upload file attachments (Image/PDF/Receipt).
 * Mirrors JobLinks; the project↔job links live in ProjectLinkedJobs.
 */
const ADD = "inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink disabled:opacity-50";

export default function ProjectLinks({
  projectId,
  ownerId,
  certs,
  linkableCerts,
  docs,
}: {
  projectId: string;
  ownerId: string;
  certs: { id: string; type: string; status: string | null }[];
  linkableCerts: { id: string; type: string }[];
  docs: DocItem[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ error: string | null }>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  return (
    <div className="space-y-3">
      {certs.length ? (
        <div className="flex flex-wrap gap-2.5">
          {certs.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-1 rounded-full border border-line bg-paper py-1 pl-3.5 pr-1.5 text-[13px] font-medium text-muted">
              <Link href="/dashboard/certificates" className="flex items-center gap-2 hover:text-ink">
                <ShieldCheck className="h-4 w-4" strokeWidth={2} />
                {c.type}
                {c.status === "completed" ? " ✓" : ""}
              </Link>
              <button
                onClick={() => run(() => unlinkCertFromProject(projectId, c.id))}
                disabled={pending}
                aria-label={`Unlink ${c.type}`}
                className="rounded-full p-0.5 text-faint hover:text-red-600 disabled:opacity-50 transition-colors hover:bg-ink/5 active:bg-ink/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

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
                  onClick={() => run(() => linkCertToProject(projectId, c.id))}
                  className="flex w-full px-4 py-2 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"
                >
                  {c.type}
                </button>
              ))}
            </MenuItems>
          </Menu>
        ) : null}
      </div>

      <FileAttachments ownerId={ownerId} projectId={projectId} docs={docs} />
    </div>
  );
}
