"use client";

import { useState } from "react";
import { Plus } from "@/lib/icons";

/**
 * The fold for a record's less-used fields (simplicity first, founder, 9 Oct 2026):
 * a small "More details" link that opens them in place. It starts open when one of
 * them already has a value, and stays as the person left it when the page refreshes.
 */
export default function MoreDetails({
  defaultOpen = false,
  children,
}: {
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      {open ? <div className="mb-2">{children}</div> : null}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="-ml-1.5 inline-flex items-center gap-1.5 rounded-full px-1.5 py-1 text-[13px] text-faint transition-colors hover:bg-ink/5 hover:text-ink"
      >
        {open ? (
          "Fewer details"
        ) : (
          <>
            <Plus className="h-3.5 w-3.5" /> More details
          </>
        )}
      </button>
    </div>
  );
}
