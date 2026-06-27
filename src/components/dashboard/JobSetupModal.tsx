"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { X, Loader2, Plus, Trash2, Paperclip, Toolbox } from "@/lib/icons";
import { createQuote } from "@/app/dashboard/quotes/actions";
import { createInvoice } from "@/app/dashboard/invoices/actions";
import { reassignJob, updateJobFields } from "@/app/dashboard/jobs/actions";

// Browser-only Mapbox address search — every address picked carries coords (WEB-215).
const AddressAutocomplete = dynamic(() => import("@/components/AddressAutocomplete"), { ssr: false });
import { linkEmailToJob, listAssignableStaff } from "@/app/dashboard/inbox/link-actions";
import type { StaffLite } from "@/lib/jobs";

/** The email an email-originated job is seeded from (WEB-190). */
export type EmailSeed = {
  messageId: string;
  threadId?: string;
  fromEmail: string;
  fromName: string;
  subject: string;
  snippet: string;
  attachments: string[]; // filenames, for the documents section
};

const FIELD =
  "h-[40px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const LABEL = "text-[12px] font-medium text-faint";
const SECTION = "rounded-2xl border border-line bg-paper p-4";

type Line = { description: string; quantity: number; unitPrice: number };

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 2 }).format(n);
}

/**
 * Guided "set up a job from an email" flow (WEB-190): one screen, ordered sections —
 * customer → job → assign → documents → invoice — that creates ONE real job (via
 * createInvoice when an invoice is prepared, else createQuote), assigns it, links the
 * source email, and lands on the editable job. Never a dead-end on the quote page.
 */
export default function JobSetupModal({ email, onClose }: { email: EmailSeed; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(email.fromName);
  const [emailAddr, setEmailAddr] = useState(email.fromEmail);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [summary, setSummary] = useState(email.subject);
  const [description, setDescription] = useState(email.snippet);
  const [staff, setStaff] = useState<StaffLite[]>([]);
  const [assigneeId, setAssigneeId] = useState("");
  const [withInvoice, setWithInvoice] = useState(false);
  const [lines, setLines] = useState<Line[]>([{ description: "", quantity: 1, unitPrice: 0 }]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    listAssignableStaff().then(setStaff).catch(() => {});
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const setLine = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const invoiceTotal = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0);

  function create() {
    if (!name.trim()) {
      setError("Add the customer's name.");
      return;
    }
    setError(null);
    start(async () => {
      let jobId: string | undefined;
      if (withInvoice) {
        const valid = lines.filter((l) => l.description.trim() && Number(l.quantity) > 0);
        if (!valid.length) {
          setError("Add at least one invoice line, or turn the invoice off.");
          return;
        }
        const r = await createInvoice({
          name: name.trim(),
          phone: phone.trim(),
          email: emailAddr.trim(),
          address: address.trim(),
          lineItems: valid.map((l) => ({
            description: l.description.trim(),
            quantity: Number(l.quantity),
            unitPrice: Number(l.unitPrice),
          })),
        });
        if (r.error) {
          setError(r.error);
          return;
        }
        jobId = r.jobId;
      } else {
        const r = await createQuote({
          name: name.trim(),
          phone: phone.trim(),
          email: emailAddr.trim(),
          quote: {
            customer_name: name.trim(),
            customer_address: address.trim(),
            customer_description: description.trim(),
            job_summary: summary.trim() || "Job from email",
            line_items: [],
            total_estimate_low: 0,
            total_estimate_high: 0,
            notes: "",
            urgency: "routine",
            timestamp: new Date().toISOString(),
          },
        });
        if (r.error) {
          setError(r.error);
          return;
        }
        jobId = r.jobId;
      }
      if (!jobId) {
        setError("Couldn't create the job — please try again.");
        return;
      }
      if (assigneeId) await reassignJob(jobId, assigneeId);
      // Persist the picked coordinates so the job's location map renders (WEB-215);
      // create_guest_job/createInvoice don't take lat/lng.
      if (geo) await updateJobFields(jobId, { customerLat: geo.lat, customerLng: geo.lng, customerAddressVerified: true });
      await linkEmailToJob({
        jobId,
        messageId: email.messageId,
        threadId: email.threadId,
        fromEmail: email.fromEmail,
        subject: email.subject,
        snippet: email.snippet,
      });
      router.push(`/dashboard/jobs/${jobId}`);
    });
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div className="relative z-[81] flex max-h-[88vh] w-full max-w-[620px] flex-col rounded-2xl border border-line bg-canvas shadow-lift">
        <div className="flex shrink-0 items-center justify-between border-b border-line bg-paper px-5 py-3">
          <p className="flex items-center gap-2 text-[14px] font-medium text-ink">
            <Toolbox className="h-4 w-4 text-muted" /> New job from email
          </p>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          {/* 1 — Customer */}
          <div className={SECTION}>
            <p className="mb-2.5 text-[13px] font-medium text-ink">Customer</p>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="col-span-2 flex flex-col gap-1">
                <span className={LABEL}>Name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} className={FIELD} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={LABEL}>Email</span>
                <input value={emailAddr} onChange={(e) => setEmailAddr(e.target.value)} className={FIELD} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={LABEL}>Phone</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className={FIELD} />
              </label>
              <label className="col-span-2 flex flex-col gap-1">
                <span className={LABEL}>Address</span>
                <AddressAutocomplete
                  value={address}
                  placeholder="Search an address…"
                  className={FIELD}
                  onChange={(v) => {
                    setAddress(v);
                    setGeo(null);
                  }}
                  onSelect={(s) => {
                    setAddress(s.address);
                    setGeo({ lat: s.lat, lng: s.lng });
                  }}
                />
              </label>
            </div>
          </div>

          {/* 2 — Job */}
          <div className={SECTION}>
            <p className="mb-2.5 text-[13px] font-medium text-ink">Job</p>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Summary</span>
              <input value={summary} onChange={(e) => setSummary(e.target.value)} className={FIELD} />
            </label>
            <label className="mt-2.5 flex flex-col gap-1">
              <span className={LABEL}>Details</span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className={`${FIELD} h-auto resize-none py-2.5`}
              />
            </label>
          </div>

          {/* 3 — Assign (admins only; listAssignableStaff returns [] otherwise) */}
          {staff.length > 0 ? (
            <div className={SECTION}>
              <p className="mb-2.5 text-[13px] font-medium text-ink">Assign to</p>
              <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className={FIELD}>
                <option value="">Unassigned</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.isSelf ? `${s.name} (you)` : s.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {/* 4 — Documents (the source email + its attachments are linked to the job) */}
          <div className={SECTION}>
            <p className="mb-1.5 text-[13px] font-medium text-ink">Documents</p>
            <p className="text-[12px] text-muted">
              The source email is linked to this job — your engineer can open it (and download its attachments) from the
              job&apos;s <span className="text-ink">Linked emails</span>.
            </p>
            {email.attachments.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {email.attachments.map((f, i) => (
                  <span
                    key={i}
                    className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-2 py-1 text-[12px] text-muted"
                  >
                    <Paperclip className="h-3 w-3 shrink-0 text-faint" />
                    <span className="max-w-[180px] truncate">{f}</span>
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          {/* 5 — Invoice (optional; prepared now, auto-sends on Complete — companion ticket) */}
          <div className={SECTION}>
            <label className="flex cursor-pointer items-center justify-between">
              <span className="text-[13px] font-medium text-ink">Prepare an invoice</span>
              <input
                type="checkbox"
                checked={withInvoice}
                onChange={(e) => setWithInvoice(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-ink"
              />
            </label>
            {withInvoice ? (
              <div className="mt-3 space-y-2">
                {lines.map((l, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      value={l.description}
                      onChange={(e) => setLine(i, { description: e.target.value })}
                      placeholder="Description"
                      className={`${FIELD} flex-1`}
                    />
                    <input
                      type="number"
                      min={1}
                      value={l.quantity}
                      onChange={(e) => setLine(i, { quantity: Number(e.target.value) })}
                      aria-label="Quantity"
                      className={`${FIELD} w-16`}
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={l.unitPrice}
                      onChange={(e) => setLine(i, { unitPrice: Number(e.target.value) })}
                      aria-label="Unit price"
                      className={`${FIELD} w-24`}
                    />
                    <button
                      onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, j) => j !== i) : ls))}
                      aria-label="Remove line"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-faint hover:bg-canvas hover:text-ink"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-1">
                  <button
                    onClick={() => setLines((ls) => [...ls, { description: "", quantity: 1, unitPrice: 0 }])}
                    className="flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-ink"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add line
                  </button>
                  <span className="text-[13px] font-medium text-ink">{gbp(invoiceTotal)}</span>
                </div>
              </div>
            ) : null}
          </div>

          {error ? <p className="px-1 text-[12px] text-red-600">{error}</p> : null}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line bg-paper px-5 py-3">
          <button onClick={onClose} className="rounded-full px-3 py-1.5 text-[13px] font-medium text-muted hover:text-ink">
            Cancel
          </button>
          <button
            onClick={create}
            disabled={pending || !name.trim()}
            className="flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-[13px] font-medium text-white hover:bg-ink-700 disabled:opacity-50"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Create job
          </button>
        </div>
      </div>
    </div>
  );
}
