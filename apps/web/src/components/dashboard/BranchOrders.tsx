"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Package } from "@/lib/icons";
import type { BranchLink, JobOrder } from "@/app/dashboard/branch/actions";
import { buttonClass } from "./Button";
import { OrderCards, OrderSheet } from "./JobPartsOrder";

/**
 * Ordering from the branch page (founder, 15 Oct 2026), for parts that aren't for a
 * job in TradePals yet, such as the first order right after joining at the counter.
 * The header's Order parts opens the same form a job uses, starting with an empty line.
 */
export function OrderPartsButton({ branches }: { branches: BranchLink[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass("primary")}>
        <Package className="h-3.5 w-3.5" /> Order parts
      </button>
      {open ? (
        <OrderSheet
          jobId={null}
          branches={branches}
          onClose={() => setOpen(false)}
          onPlaced={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

const WAITING = ["sent", "seen", "missing"];

/** Every recent order, kept fresh while the counter is working one. */
export function YourOrders({ orders, showBranch = false }: { orders: JobOrder[]; showBranch?: boolean }) {
  const router = useRouter();
  const waiting = orders.some((o) => WAITING.includes(o.status));

  useEffect(() => {
    if (!waiting) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 20_000);
    return () => window.clearInterval(t);
  }, [waiting, router]);

  return (
    <section className="max-w-[560px]">
      <h2 className="mb-4 text-[17px] font-semibold text-ink">Your orders</h2>
      {orders.length ? (
        <OrderCards orders={orders} plain showBranch={showBranch} onChanged={() => router.refresh()} />
      ) : (
        <p className="text-[14px] text-muted">None yet. Tap Order parts, or order from any job.</p>
      )}
    </section>
  );
}
