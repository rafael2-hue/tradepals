"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { confirmCheckout, openPortal, startCheckout } from "./actions";

const BTN =
  "inline-flex h-[50px] w-full items-center justify-center rounded-xl bg-primary text-[15px] font-medium text-white transition-colors hover:bg-primary-hover disabled:opacity-60";

/** A button that asks our server for a Stripe page and goes to it. */
function StripeButton({
  go,
  className,
  children,
}: {
  go: () => Promise<{ to: string | null; error: string | null }>;
  className?: string;
  children: ReactNode;
}) {
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className={className}>
      <button
        type="button"
        disabled={pending || leaving}
        className={BTN}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await go();
            if (!r.to) return setError(r.error ?? "Something went wrong. Try again.");
            setLeaving(true); // stay disabled while the browser leaves
            window.location.assign(r.to);
          })
        }
      >
        {pending || leaving ? "Opening…" : children}
      </button>
      {error ? <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{error}</p> : null}
    </div>
  );
}

export function SubscribeButton({ next, className, children }: { next: string | null; className?: string; children: ReactNode }) {
  return (
    <StripeButton
      className={className}
      go={async () => {
        const { data, error } = await startCheckout(next);
        return { to: data?.already ? (next ?? "/dashboard") : (data?.url ?? null), error };
      }}
    >
      {children}
    </StripeButton>
  );
}

export function PortalButton({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <StripeButton
      className={className}
      go={async () => {
        const { data, error } = await openPortal();
        return { to: data?.url ?? null, error };
      }}
    >
      {children}
    </StripeButton>
  );
}

/** Back from Stripe: check a few times, then go in. */
export function ConfirmCheckout({ sessionId, next }: { sessionId: string; next: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let stopped = false;
    (async () => {
      for (const wait of [0, 1500, 3000, 5000]) {
        await new Promise((r) => setTimeout(r, wait));
        if (stopped) return;
        const { data } = await confirmCheckout(sessionId);
        // A full page load, so the proxy checks again with the new status.
        if (data?.complete) return window.location.replace(next);
      }
      if (!stopped) setFailed(true);
    })();
    return () => {
      stopped = true;
    };
  }, [sessionId, next]);

  return (
    <div role="status">
      <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">
        {failed ? "This is taking longer than usual" : "Setting up your account…"}
      </h1>
      <p className="mt-1.5 text-[14px] text-muted">
        {failed ? "Your subscription will switch on by itself shortly. Don't pay again." : "This takes a few seconds."}
      </p>
      {failed ? (
        <button type="button" onClick={() => window.location.reload()} className={cn(BTN, "mt-7")}>
          Check again
        </button>
      ) : null}
    </div>
  );
}
