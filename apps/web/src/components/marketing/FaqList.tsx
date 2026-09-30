"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "@/lib/icons";
import { cn } from "@/lib/cn";

/**
 * FAQ accordion (the Gmail "Find the answers" pattern): questions open one at a
 * time or all at once with "Expand all". The first starts open so the section
 * never reads as a wall of closed rows. Palette-safe for the marketing gate.
 */
export default function FaqList({ items }: { items: { q: string; a: ReactNode }[] }) {
  const [open, setOpen] = useState<Set<number>>(() => new Set([0]));
  const base = useId();
  const all = open.size === items.length;

  function toggle(i: number) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  return (
    <div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen(all ? new Set() : new Set(items.map((_, i) => i)))}
          className="text-[14px] font-medium text-muted transition-colors hover:text-ink"
        >
          {all ? "Collapse all" : "Expand all"}
        </button>
      </div>
      <ul className="mt-3 border-t border-line">
        {items.map((it, i) => {
          const isOpen = open.has(i);
          return (
            <li key={it.q} className="border-b border-line">
              <h3>
                <button
                  type="button"
                  id={`${base}-q-${i}`}
                  aria-expanded={isOpen}
                  aria-controls={`${base}-a-${i}`}
                  onClick={() => toggle(i)}
                  className="flex w-full items-center justify-between gap-6 py-5 text-left text-[16px] font-medium text-ink"
                >
                  {it.q}
                  <ChevronDown
                    className={cn("h-4 w-4 shrink-0 text-muted transition-transform", isOpen && "rotate-180")}
                  />
                </button>
              </h3>
              {isOpen ? (
                <div
                  id={`${base}-a-${i}`}
                  role="region"
                  aria-labelledby={`${base}-q-${i}`}
                  className="-mt-1 pb-5 pr-10 text-[15px] leading-relaxed text-muted"
                >
                  {it.a}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
