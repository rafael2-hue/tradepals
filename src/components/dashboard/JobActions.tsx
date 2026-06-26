"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markComplete, markPaid } from "@/app/dashboard/jobs/actions";
import { sendInvoice } from "@/app/dashboard/invoices/actions";

/**
 * Job-detail actions (WEB-211 redesign): one context-aware money primary reflecting the
 * stage (Send invoice → Mark as paid) + Mark complete as a utility button. No giant
 * full-width pills, no assignment control (assignment lives once in Properties), tight
 * radii + the button hierarchy (money = blue, secondary = utility white).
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

  function run(fn: () => Promise<{ error: string | null }>) {
    setError(null);
    start(async () => {
      const { error } = await fn();
      if (error) setError(error);
      else router.refresh();
    });
  }

  const moneyPrimary =
    !isPaid && invoiceSent && canMarkPaid
      ? { label: "Mark as paid", fn: () => markPaid(jobId) }
      : canSendInvoice
        ? { label: invoiceSent ? "Resend invoice" : "Send invoice", fn: () => sendInvoice(jobId) }
        : null;

  if (!moneyPrimary && isCompleted) return null;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {moneyPrimary ? (
          <button onClick={() => run(moneyPrimary.fn)} disabled={pending} className={MONEY}>
            {moneyPrimary.label}
          </button>
        ) : null}
        {!isCompleted ? (
          <button onClick={() => run(() => markComplete(jobId))} disabled={pending} className={UTIL}>
            Mark complete
          </button>
        ) : null}
      </div>
      {error ? <p className="mt-2 text-[13px] text-red-600">{error}</p> : null}
    </div>
  );
}
