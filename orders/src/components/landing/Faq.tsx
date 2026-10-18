"use client";

import { useState } from "react";
import { ChevronDown } from "@/components/icons";
import { BUTTON } from "@/components/ui";

/** Gmail's FAQ: the first answer open, "Expand all" to open the rest. */
export default function Faq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<Set<number>>(() => new Set([0]));
  const all = open.size === items.length;
  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  return (
    <div className="mx-auto mt-8 max-w-3xl">
      <div className="flex justify-end">
        <button type="button" onClick={() => setOpen(all ? new Set() : new Set(items.map((_, i) => i)))} className={BUTTON.quiet}>
          {all ? "Collapse all" : "Expand all"}
        </button>
      </div>
      <ul className="mt-2 border-t border-line">
        {items.map((f, i) => (
          <li key={f.q} className="border-b border-line">
            <button
              type="button"
              aria-expanded={open.has(i)}
              aria-controls={`faq-${i}`}
              onClick={() => toggle(i)}
              className="flex w-full items-center justify-between gap-4 py-5 text-left text-[16px] font-semibold"
            >
              {f.q}
              <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open.has(i) ? "rotate-180" : ""}`} />
            </button>
            <p id={`faq-${i}`} hidden={!open.has(i)} className="pb-5 pr-8 text-[14.5px] leading-relaxed text-muted">
              {f.a}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
