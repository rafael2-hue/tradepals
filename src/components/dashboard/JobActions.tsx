"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markComplete, markPaid } from "@/app/dashboard/jobs/actions";

/**
 * Job-detail actions (WEB-211 redesign): one context-aware money primary reflecting the
 * stage (Send invoice → Mark as paid) + Mark complete as a utility button.
 * WEB-281: "Send invoice" opens the invoice editor (line items + email copy) pre-filled
 * from this job — the edit/review step before it goes out — rather than sending blindly.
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
}: {
  jobId: string;
  canMarkPaid: boolean;
  canSendInvoice: boolean;
  invoiceSent: boolean;
  isPaid: boolean;
  isCompleted: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);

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
            onClick={() =>
              moneyPrimary.kind === "pay"
                ? run(() => markPaid(jobId))
                : router.push(`/dashboard/invoices/new?job=${jobId}`)
            }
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
    </div>
  );
}
