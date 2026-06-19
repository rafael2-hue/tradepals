"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reassignJob, markComplete, markPaid } from "@/app/dashboard/jobs/actions";
import { sendInvoice } from "@/app/dashboard/invoices/actions";
import type { StaffLite } from "@/lib/jobs-types";

/**
 * Job-detail actions (WEB-38): reassign (admin), mark complete, mark paid.
 * Each calls a server action that hits the same RPC/columns as the app and
 * revalidates, then we refresh so the timeline + status update in place.
 */
export default function JobActions({
  jobId,
  assignedTo,
  staff,
  isAdmin,
  canMarkPaid,
  canSendInvoice,
  invoiceSent,
  isPaid,
  isCompleted,
}: {
  jobId: string;
  assignedTo: string | null;
  staff: StaffLite[];
  isAdmin: boolean;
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

  return (
    <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <h3 className="text-[15px] font-semibold text-ink">Actions</h3>

      {isAdmin && staff.length > 0 ? (
        <label className="mt-4 block">
          <span className="text-[13px] text-muted">Assigned to</span>
          <select
            defaultValue={assignedTo ?? ""}
            disabled={pending}
            onChange={(e) => e.target.value && run(() => reassignJob(jobId, e.target.value))}
            className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-[14px] text-ink outline-none focus:border-brand-400"
          >
            <option value="" disabled>
              Choose a team member…
            </option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.isSelf ? `${s.name} (you)` : s.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <div className="mt-4 flex flex-col gap-2.5">
        {canSendInvoice ? (
          <button
            onClick={() => run(() => sendInvoice(jobId))}
            disabled={pending}
            className="h-[44px] rounded-full bg-brand-500 text-[14px] font-medium text-white hover:bg-brand-600 disabled:opacity-60"
          >
            {invoiceSent ? "Resend invoice" : "Send invoice"}
          </button>
        ) : null}
        {!isCompleted ? (
          <button
            onClick={() => run(() => markComplete(jobId))}
            disabled={pending}
            className="h-[44px] rounded-full border border-line bg-paper text-[14px] font-medium text-ink hover:bg-canvas disabled:opacity-60"
          >
            Mark complete
          </button>
        ) : null}
        {canMarkPaid && !isPaid ? (
          <button
            onClick={() => run(() => markPaid(jobId))}
            disabled={pending}
            className="h-[44px] rounded-full bg-brand-500 text-[14px] font-medium text-white hover:bg-brand-600 disabled:opacity-60"
          >
            Mark as paid
          </button>
        ) : null}
      </div>

      {error ? <p className="mt-3 text-[13px] text-red-600">{error}</p> : null}
    </div>
  );
}
