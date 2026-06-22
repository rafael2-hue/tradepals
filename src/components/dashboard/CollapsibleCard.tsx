"use client";

import { useState } from "react";
import { ChevronDown } from "@/lib/icons";

/**
 * Collapsible right-panel card (WEB-77) — the shared kit for the Linear-style
 * record view. A titled card whose body expands/collapses; used identically on
 * the Customer and Lead/Job detail pages.
 */
export default function CollapsibleCard({
  title,
  count,
  defaultOpen = true,
  children,
}: {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-2xl border border-line bg-paper shadow-soft">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-5 py-3.5 text-left"
      >
        <span className="flex items-center gap-2 text-[13px] font-medium text-ink-700">
          {title}
          {typeof count === "number" ? <span className="text-[13px] font-normal text-faint">{count}</span> : null}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-faint transition-transform ${open ? "" : "-rotate-90"}`} />
      </button>
      {open ? <div className="px-5 pb-4">{children}</div> : null}
    </section>
  );
}
