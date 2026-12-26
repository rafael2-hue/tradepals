"use client";

import { useTransition } from "react";
import { openPortal } from "@/app/subscribe/actions";
import { toast } from "@/lib/toast";
import { buttonClass } from "./Button";

/** Sends an owner or admin to Stripe's portal: card, invoices, cancel. */
export function ManageBilling({ label, variant = "utility" }: { label: string; variant?: "utility" | "primary" }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={buttonClass(variant)}
      onClick={() =>
        start(async () => {
          const { data, error } = await openPortal();
          if (data?.url) window.location.assign(data.url);
          else toast.error(error ?? "Couldn't open billing. Try again.");
        })
      }
    >
      {pending ? "Opening…" : label}
    </button>
  );
}

/** A payment failed: everything still works until `lockDate`. Sits above every page. */
export default function SubscriptionBanner({ lockDate, canManage }: { lockDate: string; canManage: boolean }) {
  return (
    <div role="status" className="flex shrink-0 items-center justify-between gap-3 bg-amber-50 px-5 py-2.5 text-[13px] text-amber-900 sm:px-6">
      <p>
        {canManage
          ? `Your last payment didn't go through. Update your card by ${lockDate} to keep access.`
          : `Your firm's last payment didn't go through. Ask the account owner to update the card by ${lockDate}.`}
      </p>
      {canManage ? <ManageBilling label="Update card" variant="primary" /> : null}
    </div>
  );
}
