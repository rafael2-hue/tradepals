"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "@/components/icons";

export type Feature = { title: string; body: string; visual: ReactNode };

/**
 * Gmail's feature list: one feature open at a time, its picture beside the list on a
 * computer and under the open feature on a phone. The first is open to start with.
 */
export default function FeatureTabs({ id, items }: { id: string; items: Feature[] }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="mt-10 grid items-center gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
      <ul className="border-t border-line">
        {items.map((f, i) => {
          const active = i === open;
          return (
            <li key={f.title} className="border-b border-line">
              <button
                type="button"
                aria-expanded={active}
                aria-controls={`${id}-${i}`}
                onClick={() => setOpen(i)}
                className={`flex w-full items-center justify-between gap-4 border-l-2 py-4 pl-4 pr-1 text-left text-[16px] font-semibold transition-colors ${
                  active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {f.title}
                <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${active ? "rotate-180" : ""}`} />
              </button>
              <div id={`${id}-${i}`} hidden={!active} className="border-l-2 border-ink pb-5 pl-4">
                <p className="text-[14.5px] leading-relaxed text-muted">{f.body}</p>
                <div className="mt-5 lg:hidden">{f.visual}</div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="hidden lg:block">{items[open].visual}</div>
    </div>
  );
}
