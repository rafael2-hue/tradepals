"use client";

import { useState } from "react";
import { ChevronDown } from "@/lib/icons";

/**
 * A titled, collapsible section of a record's side column (WEB-77), used on the
 * Customer and Project pages. Simplicity first (founder, 9 Oct 2026): a heading with
 * its count and a chevron, the content under it — no box, border or shadow; spacing
 * separates one section from the next.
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
    <section>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-ink/5"
      >
        <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          {title}
          {typeof count === "number" ? <span className="text-[13px] font-normal text-faint">{count}</span> : null}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-faint transition-transform ${open ? "" : "-rotate-90"}`} />
      </button>
      {open ? <div className="mt-2">{children}</div> : null}
    </section>
  );
}
