"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import NextLink from "next/link";
import { Link as LinkIcon, X, Loader2 } from "@/lib/icons";
import { linkCertToCustomer, unlinkCertFromCustomer } from "@/app/dashboard/certificates/actions";

export type CertLinkJob = { id: string; label: string };

/**
 * WEB-351 — link a certificate to a job/customer from either cert editor. Picking a job
 * and linking pulls the client name / address / phone / email from that job's customer
 * (the contact is the source of truth) so a cert created from the Certificates tab stops
 * being an island. Shared by CertificateEditor + SpecialistCertEditor.
 */
export default function CertCustomerLinkCard({
  certId,
  jobs,
  linkedJobId,
}: {
  certId: string;
  jobs: CertLinkJob[];
  linkedJobId: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [choice, setChoice] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const linked = linkedJobId ? jobs.find((j) => j.id === linkedJobId) ?? null : null;

  function link() {
    if (!choice) {
      setMsg({ ok: false, text: "Choose a job first." });
      return;
    }
    setMsg(null);
    start(async () => {
      const { error } = await linkCertToCustomer(certId, choice);
      if (error) setMsg({ ok: false, text: error });
      else {
        setMsg({ ok: true, text: "Linked — client details pulled from the customer." });
        router.refresh();
      }
    });
  }

  function unlink() {
    setMsg(null);
    start(async () => {
      const { error } = await unlinkCertFromCustomer(certId);
      if (error) setMsg({ ok: false, text: error });
      else {
        setMsg({ ok: true, text: "Unlinked from the job." });
        router.refresh();
      }
    });
  }

  return (
    <section className="rounded-[18px] border border-line bg-paper p-5">
      <h3 className="text-[13px] font-semibold text-ink">Customer / job</h3>

      {linkedJobId ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="inline-flex items-center gap-1.5 text-[13px] text-ink">
            <LinkIcon className="h-4 w-4 text-faint" />
            Linked to {linked?.label ?? "a job"}
          </span>
          <NextLink href={`/dashboard/jobs/${linkedJobId}`} className="text-[13px] font-medium text-muted hover:text-ink">
            View job
          </NextLink>
          <button
            onClick={unlink}
            disabled={pending}
            className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-red-600 disabled:opacity-60"
          >
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />} Unlink
          </button>
        </div>
      ) : (
        <>
          <p className="mt-1 text-[12px] text-muted">
            Link this certificate to a job to pull the client name, address, phone and email from the customer.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <select
              value={choice}
              onChange={(e) => setChoice(e.target.value)}
              disabled={jobs.length === 0}
              className="h-[42px] min-w-[240px] flex-1 rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper disabled:opacity-60"
            >
              <option value="">Select a job…</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.label}
                </option>
              ))}
            </select>
            <button
              onClick={link}
              disabled={pending || !choice}
              className="inline-flex h-[42px] items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-60"
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <LinkIcon className="h-4 w-4" />} Link
            </button>
          </div>
          {jobs.length === 0 ? <p className="mt-2 text-[12px] text-faint">No jobs yet — create a job first.</p> : null}
        </>
      )}

      {msg ? <p className={`mt-2 text-[13px] ${msg.ok ? "text-green-600" : "text-red-600"}`}>{msg.text}</p> : null}
    </section>
  );
}
