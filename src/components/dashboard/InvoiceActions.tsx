"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Copy, Check } from "@/lib/icons";
import { markInvoicePaid, sendInvoice } from "@/app/dashboard/invoices/actions";
import type { InvoiceStatus } from "@/lib/invoices-types";

/** Copy pay link + mark-paid for an invoice (WEB-40). */
export default function InvoiceActions({
  jobId,
  payUrl,
  status,
}: {
  jobId: string;
  payUrl: string | null;
  status: InvoiceStatus;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // WEB-324 — when the send fails because the bank isn't connected, link to Settings → Payments.
  const [needsPayouts, setNeedsPayouts] = useState(false);

  function copy() {
    if (!payUrl) return;
    navigator.clipboard.writeText(payUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  function markPaid() {
    setError(null);
    setNeedsPayouts(false);
    start(async () => {
      const { error } = await markInvoicePaid(jobId);
      if (error) setError(error);
      else router.refresh();
    });
  }

  function send() {
    setError(null);
    setNeedsPayouts(false);
    start(async () => {
      const { error, code } = await sendInvoice(jobId);
      if (error) {
        setError(error);
        setNeedsPayouts(code === "payouts_not_ready");
      } else router.refresh();
    });
  }

  const settled = status === "paid" || status === "refunded";

  return (
    <div className="rounded-[18px] border border-line bg-paper p-5">
      <h3 className="text-[13px] font-semibold text-ink">Actions</h3>
      <div className="mt-4 flex flex-col gap-2.5">
        {!settled ? (
          <button
            onClick={send}
            disabled={pending}
            className="h-[44px] rounded-full bg-brand-500 text-[13px] font-medium text-white hover:bg-brand-600 disabled:opacity-60"
          >
            {pending ? "Working…" : payUrl ? "Resend invoice" : "Send invoice"}
          </button>
        ) : null}

        {payUrl ? (
          <button
            onClick={copy}
            className="flex h-[44px] items-center justify-center gap-2 rounded-full border border-line bg-paper text-[13px] font-medium text-ink hover:bg-canvas"
          >
            {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy pay link"}
          </button>
        ) : null}

        {!settled ? (
          <button
            onClick={markPaid}
            disabled={pending}
            className="h-[44px] rounded-full border border-line bg-paper text-[13px] font-medium text-ink hover:bg-canvas disabled:opacity-60"
          >
            Mark as paid
          </button>
        ) : null}
      </div>
      {error ? (
        <div className="mt-3">
          <p className="text-[13px] text-red-600">{error}</p>
          {needsPayouts ? (
            <Link
              href="/dashboard/settings/billing"
              className="mt-1 inline-block text-[13px] font-medium text-brand-600 hover:underline"
            >
              Connect your bank account in Settings →
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
