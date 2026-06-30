"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markComplete, markPaid } from "@/app/dashboard/jobs/actions";
import { sendInvoice } from "@/app/dashboard/invoices/actions";

/**
 * Job-detail actions (WEB-211 redesign): one context-aware money primary reflecting the
 * stage (Send invoice → Mark as paid) + Mark complete as a utility button. No giant
 * full-width pills, no assignment control (assignment lives once in Properties), tight
 * radii + the button hierarchy (money = blue, secondary = utility white).
 * WEB-281: Send invoice opens a review/confirm step + shows explicit send feedback.
 */
const MONEY = "rounded-lg bg-brand-500 px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-brand-600 disabled:opacity-60";
const UTIL = "rounded-lg border border-line bg-paper px-4 py-2 text-[13px] font-medium text-ink shadow-button transition-colors hover:bg-canvas disabled:opacity-60";

export default function JobActions({
  jobId,
  canMarkPaid,
  canSendInvoice,
  invoiceSent,
  isPaid,
  isCompleted,
  customerEmail,
  invoiceAmount,
}: {
  jobId: string;
  canMarkPaid: boolean;
  canSendInvoice: boolean;
  invoiceSent: boolean;
  isPaid: boolean;
  isCompleted: boolean;
  customerEmail: string | null;
  invoiceAmount: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const [reviewing, setReviewing] = useState(false);

  // Close the review modal on Escape (design rule #10).
  useEffect(() => {
    if (!reviewing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) setReviewing(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reviewing, pending]);

  function run(fn: () => Promise<{ error: string | null }>) {
    setError(null);
    setNote(null);
    start(async () => {
      const { error } = await fn();
      if (error) setError(error);
      else router.refresh();
    });
  }

  // Mark complete auto-sends the invoice (WEB-195) — show whether it sent or why it skipped.
  function complete() {
    setError(null);
    setNote(null);
    start(async () => {
      const r = await markComplete(jobId);
      if (r.error) {
        setError(r.error);
        return;
      }
      setNote(
        r.invoiceSent
          ? { text: "Marked complete — invoice sent to the customer.", ok: true }
          : { text: `Marked complete${r.note ? ` — ${r.note}` : ""}`, ok: false },
      );
      router.refresh();
    });
  }

  // WEB-281 — send after the review step, then surface an explicit result (no silent send).
  function confirmSend() {
    setError(null);
    setNote(null);
    start(async () => {
      const r = await sendInvoice(jobId);
      if (r.error) {
        setError(r.error);
        return;
      }
      setReviewing(false);
      setNote(
        r.emailSent
          ? { text: `Invoice sent to ${r.customerEmail ?? "the customer"}.`, ok: true }
          : {
              text: "Payment link created, but no email was sent — add a customer email and resend.",
              ok: false,
            },
      );
      router.refresh();
    });
  }

  const moneyPrimary =
    !isPaid && invoiceSent && canMarkPaid
      ? { label: "Mark as paid", kind: "pay" as const }
      : canSendInvoice
        ? { label: invoiceSent ? "Resend invoice" : "Send invoice", kind: "send" as const }
        : null;

  if (!moneyPrimary && isCompleted) return null;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {moneyPrimary ? (
          <button
            onClick={() => (moneyPrimary.kind === "pay" ? run(() => markPaid(jobId)) : setReviewing(true))}
            disabled={pending}
            className={MONEY}
          >
            {moneyPrimary.label}
          </button>
        ) : null}
        {!isCompleted ? (
          <button
            onClick={complete}
            disabled={pending}
            title="Completing the job sends the customer's invoice"
            className={UTIL}
          >
            Mark complete
          </button>
        ) : null}
      </div>
      {!isCompleted && canSendInvoice && !invoiceSent ? (
        <p className="mt-2 text-[12px] text-faint">Marking complete sends the customer&apos;s invoice.</p>
      ) : null}
      {error ? <p className="mt-2 text-[13px] text-red-600">{error}</p> : null}
      {note ? <p className={`mt-2 text-[13px] ${note.ok ? "text-green-600" : "text-muted"}`}>{note.text}</p> : null}

      {reviewing ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
          onClick={() => !pending && setReviewing(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-line bg-paper p-5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[15px] font-semibold text-ink">{invoiceSent ? "Resend invoice" : "Send invoice"}</h3>
            <p className="mt-1 text-[13px] text-muted">
              Review before sending — the customer gets a branded email with a secure payment link.
            </p>
            <dl className="mt-4 space-y-2 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-faint">Amount</dt>
                <dd className="font-medium text-ink">£{invoiceAmount.toFixed(2)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-faint">To</dt>
                <dd className="text-right font-medium text-ink">
                  {customerEmail || <span className="text-red-600">No email on file</span>}
                </dd>
              </div>
            </dl>
            {!customerEmail ? (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-700">
                Add a customer email on the job so they receive the payment link. You can still create the link
                and copy it from the invoice to send manually.
              </p>
            ) : null}
            {error ? <p className="mt-3 text-[13px] text-red-600">{error}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setReviewing(false)} disabled={pending} className={UTIL}>
                Cancel
              </button>
              <button onClick={confirmSend} disabled={pending} className={MONEY}>
                {pending ? "Sending…" : invoiceSent ? "Resend" : "Send invoice"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
