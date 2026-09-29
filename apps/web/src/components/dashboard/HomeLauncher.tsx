"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileText,
  Receipt,
  ShieldCheck,
  Toolbox,
  Contact,
  BarChart3,
  Star,
  Clock,
  type LucideIcon,
} from "@/lib/icons";
import { openAssistant } from "@/lib/assistant-events";

/**
 * Home launcher (WEB-451) — a PostHog-style landing: centered TradePals mark +
 * "Hello {firstName}", a command bar that IS the SPARK entry point (opens the
 * non-modal assistant, never a modal), a row of quick-action chips, and three
 * shortcut columns (Pinned · Recents · Starred). Calm, whitespace-heavy, centered.
 * Brand: white / onyx / blue — blue stays money-only, so none of these neutral
 * nav/create chips are blue.
 */

/** Our Orb identity — Home is now the AI's front door, so it wears the Orb mark. */
function OrbMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <circle cx="10.5" cy="13.5" r="6.4" />
      <circle cx="18.2" cy="6.4" r="2.6" />
    </svg>
  );
}

type ChipDef = { label: string; href: string; icon: LucideIcon };
const CHIPS: Record<string, ChipDef> = {
  quote: { label: "New quote", href: "/dashboard/quotes/new", icon: FileText },
  invoice: { label: "New invoice", href: "/dashboard/invoices/new", icon: Receipt },
  cert: { label: "New certificate", href: "/dashboard/certificates", icon: ShieldCheck },
  jobs: { label: "Jobs", href: "/dashboard/jobs", icon: Toolbox },
  customers: { label: "Customers", href: "/dashboard/customers", icon: Contact },
  reports: { label: "Reports", href: "/dashboard/reporting", icon: BarChart3 },
};

export type HomeRecent = { id: string; customer: string; statusLabel: string; href: string };

function Column({
  title,
  icon: Icon,
  empty,
  children,
}: {
  title: string;
  icon: LucideIcon;
  empty: string;
  children?: React.ReactNode;
}) {
  const hasItems = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center gap-1.5 text-[11.5px] font-medium text-faint">
        <Icon className="h-3.5 w-3.5" />
        {title}
      </div>
      {hasItems ? (
        <div className="space-y-0.5">{children}</div>
      ) : (
        <div className="rounded-md border border-line bg-canvas px-3 py-2.5 text-[12.5px] text-faint">
          {empty}
        </div>
      )}
    </div>
  );
}

export default function HomeLauncher({
  firstName,
  chipKeys,
  recents,
}: {
  firstName: string;
  chipKeys: string[];
  recents: HomeRecent[];
}) {
  const [q, setQ] = useState("");

  function submit() {
    const text = q.trim();
    if (!text) return;
    openAssistant(text); // opens the non-modal SPARK dock and sends this once
    setQ("");
  }

  const chips = chipKeys.map((k) => CHIPS[k]).filter(Boolean);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center px-6 pb-16 pt-[12vh]">
        {/* mark + greeting */}
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-ink text-paper">
          <OrbMark className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-[26px] font-semibold tracking-tight text-ink">
          Hello {firstName}
        </h1>

        {/* command bar — the SPARK entry point */}
        <div className="mt-6 w-full">
          <div className="flex items-center gap-3 rounded-md border border-line bg-paper px-4 py-3 shadow-button transition-colors focus-within:border-ink/30">
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder="What can I help you with?"
              aria-label="Ask SPARK or run a command"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
            />
            <span className="hidden shrink-0 items-center gap-1 text-[12px] text-faint sm:flex">
              <kbd className="rounded border border-line bg-canvas px-1 py-0.5 text-[10.5px] text-muted">/</kbd>
              for commands
            </span>
            <button
              type="button"
              onClick={submit}
              disabled={!q.trim()}
              aria-label="Ask"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-ink text-paper transition-colors hover:bg-ink-700 disabled:opacity-40"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* quick-action chips */}
        {chips.length > 0 ? (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {chips.map((c) => (
              <Link
                key={c.href}
                href={c.href}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
              >
                <c.icon className="h-4 w-4 text-muted" />
                {c.label}
              </Link>
            ))}
          </div>
        ) : null}

        {/* shortcut columns — Pinned · Recents · Starred */}
        <div className="mt-12 grid w-full grid-cols-1 gap-8 sm:grid-cols-3">
          <Column title="Pinned" icon={Star} empty="No pinned items yet" />
          <Column title="Recents" icon={Clock} empty="Nothing recent yet">
            {recents.map((r) => (
              <Link
                key={r.id}
                href={r.href}
                className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-ink transition-colors hover:bg-canvas"
              >
                <span className="min-w-0 flex items-center gap-2">
                  <Toolbox className="h-3.5 w-3.5 shrink-0 text-muted" />
                  <span className="truncate">{r.customer}</span>
                </span>
                <span className="shrink-0 text-[11.5px] text-faint">{r.statusLabel}</span>
              </Link>
            ))}
          </Column>
          <Column title="Starred" icon={Star} empty="No starred items" />
        </div>
      </div>
    </div>
  );
}
