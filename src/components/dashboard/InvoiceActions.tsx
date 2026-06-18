"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check } from "lucide-react";
import { markInvoicePaid } from "@/app/dashboard/invoices/actions";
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

  function copy() {
    if (!payUrl) return;
    navigator.clipboard.writeText(payUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  function markPaid() {
    setError(null);
    start(async () => {
      const { error } = await markInvoicePaid(jobId);
      if (error) setError(error);
      else router.refresh();
    });
  }

  const settled = status === "paid" || status === "refunded";

  return (
    <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <h3 className="text-[15px] font-semibold text-ink">Actions</h3>
      <div className="mt-4 flex flex-col gap-2.5">
        {payUrl ? (
          <button
            onClick={copy}
            className="flex h-[44px] items-center justify-center gap-2 rounded-full border border-line bg-paper text-[14px] font-medium text-ink hover:bg-canvas"
          >
            {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy pay link"}
          </button>
        ) : (
          <p className="text-[13px] text-faint">No pay link yet — send the invoice from the app to mint one.</p>
        )}

        {!settled ? (
          <button
            onClick={markPaid}
            disabled={pending}
            className="h-[44px] rounded-full bg-brand-500 text-[14px] font-medium text-white hover:bg-brand-600 disabled:opacity-60"
          >
            {pending ? "Saving…" : "Mark as paid"}
          </button>
        ) : null}
      </div>
      {error ? <p className="mt-3 text-[13px] text-red-600">{error}</p> : null}
    </div>
  );
}
