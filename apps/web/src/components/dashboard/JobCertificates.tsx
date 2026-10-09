"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, ChevronDown, ShieldCheck, X, Camera } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { StatusBadge } from "./StatusBadge";
import { buttonClass } from "./Button";
import { linkCertToJob, unlinkCertFromJob } from "@/app/dashboard/jobs/actions";

/**
 * The Job record's Certificate tab (WEB-446). The old right-rail "Linked" section is
 * deleted, so the certificate link/unlink affordances it owned live here — the tab IS
 * the link now. Flat on the canvas (rule #17): a section heading + spacing per cert,
 * no inner cards. The cert rows are prepared server-side (CERT_TYPE_META lookup +
 * status copy) and passed in display-ready; this island only owns the mutations.
 */
export type JobCertRow = {
  id: string;
  label: string;
  full: string;
  status: { kind: "todo" | "in_progress" | "done"; label: string };
  outstanding: string;
};

const ADD = "inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink disabled:opacity-50";

export default function JobCertificates({
  jobId,
  certs,
  linkableCerts,
}: {
  jobId: string;
  certs: JobCertRow[];
  linkableCerts: { id: string; type: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ error: string | null }>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  return (
    <div className="max-w-[95ch] space-y-7">
      {certs.length > 0 ? (
        certs.map((c) => (
          <section key={c.id} className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-[13px] font-semibold text-ink">{c.label} · Certificate</h3>
                <p className="mt-0.5 text-[11.5px] text-muted">{c.full}</p>
              </div>
              <span className="flex shrink-0 items-center gap-2">
                <StatusBadge kind={c.status.kind} label={c.status.label} size="sm" />
                <button
                  type="button"
                  onClick={() => run(() => unlinkCertFromJob(jobId, c.id))}
                  disabled={pending}
                  aria-label={`Unlink ${c.label}`}
                  title="Unlink this certificate"
                  className="rounded-full p-0.5 text-faint transition-colors hover:bg-ink/5 hover:text-red-600 disabled:opacity-50 active:bg-ink/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            </div>

            <div>
              <p className="text-[11.5px] font-medium text-faint">Outstanding before issue</p>
              <p className="mt-1 text-[13px] text-muted">{c.outstanding}</p>
            </div>

            <Link href={`/dashboard/certificates/${c.id}`} className={buttonClass("utility")}>
              Open certificate
            </Link>
          </section>
        ))
      ) : (
        <div>
          <ShieldCheck className="mb-2 h-5 w-5 text-faint" strokeWidth={1.7} />
          <p className="text-[13px] font-medium text-ink">No certificate linked yet</p>
          <p className="mt-1 text-[12px] text-faint">
            Capture one from photos of the board and your test sheet, or attach an existing certificate below.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {/* Capture — photos → a filled, checked certificate, saved back onto this job. */}
        <Link href={`/dashboard/capture?job=${jobId}`} className={ADD}>
          <Camera className="h-3.5 w-3.5" /> Capture from photos
        </Link>

        {linkableCerts.length > 0 ? (
          <Menu>
            <MenuButton className={ADD} disabled={pending}>
              <Plus className="h-3.5 w-3.5" /> Add certificate <ChevronDown className="h-3.5 w-3.5" />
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
      </div>
    </div>
  );
}
