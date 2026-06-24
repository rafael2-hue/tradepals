"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "@/lib/icons";
import { StatusBadge } from "./StatusBadge";
import { cancelReferral } from "@/app/dashboard/network/actions";
import type { OutgoingReferral } from "@/lib/referrals";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);
}

const REF_KIND: Record<string, "done" | "in_progress" | "todo" | "cancelled"> = {
  paid: "done",
  active: "in_progress",
  pending: "todo",
  cancelled: "cancelled",
};

/** Leads you've passed (WEB-69) — with cancel for ones not yet paid. */
export default function OutgoingReferrals({ rows }: { rows: OutgoingReferral[] }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  function cancel(id: string) {
    setBusyId(id);
    start(async () => {
      await cancelReferral(id);
      setBusyId(null);
      router.refresh();
    });
  }

  if (rows.length === 0) {
    return <p className="px-5 py-8 text-center text-[13px] text-faint">You haven&apos;t passed any leads yet.</p>;
  }

  return (
    <table className="mt-3 w-full text-left">
      <thead>
        <tr className="text-[12px] text-faint">
          <th className="px-5 py-3 font-medium">Sent to</th>
          <th className="px-5 py-3 text-right font-medium">Your cut</th>
          <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Earned</th>
          <th className="px-5 py-3 font-medium">Status</th>
          <th className="px-5 py-3"></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const canCancel = r.status === "pending" || r.status === "active";
          return (
            <tr key={r.id} className="transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg">
              <td className="px-5 py-3 text-[13px] text-ink">{r.refereeEmail || "—"}</td>
              <td className="px-5 py-3 text-right text-[13px] text-muted">{Math.round(r.cut * 100)}%</td>
              <td className="hidden px-5 py-3 text-right text-[13px] text-ink sm:table-cell">
                {r.payout ? gbp(r.payout) : "—"}
              </td>
              <td className="px-5 py-3">
                <StatusBadge
                  kind={REF_KIND[r.status] ?? "todo"}
                  label={r.status.charAt(0).toUpperCase() + r.status.slice(1)}
                  size="sm"
                />
              </td>
              <td className="px-5 py-3 text-right">
                {canCancel ? (
                  <button
                    onClick={() => cancel(r.id)}
                    disabled={busyId === r.id}
                    className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" /> {busyId === r.id ? "…" : "Cancel"}
                  </button>
                ) : null}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
