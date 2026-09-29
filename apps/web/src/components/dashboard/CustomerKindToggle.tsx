"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * Individual / Business segmented toggle on the customer detail (WEB-249).
 * Business reveals the company / commercial fields. Saves via the passed action.
 */
const KINDS = ["individual", "business"] as const;

export default function CustomerKindToggle({ value, onSave }: { value: string; onSave: (v: string) => Promise<void> }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function set(v: string) {
    if (v === value) return;
    start(async () => {
      await onSave(v);
      router.refresh();
    });
  }

  return (
    <div className="inline-flex rounded-lg border border-line bg-canvas p-0.5">
      {KINDS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => set(k)}
          disabled={pending}
          className={`rounded-md px-3 py-1 text-[13px] font-medium capitalize transition-colors disabled:opacity-60 ${
            value === k ? "bg-paper text-ink shadow-button" : "text-muted hover:text-ink"
          }`}
        >
          {k}
        </button>
      ))}
    </div>
  );
}
