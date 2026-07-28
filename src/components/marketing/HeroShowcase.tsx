"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { APP_SIGNUP_URL } from "@/lib/links";

/**
 * Hero (adapted from the shadcnblocks "hero-section-2" layout — centered copy + a
 * tab switcher over a large product preview), rebuilt on this codebase's dark
 * tokens. The preview is the REAL public `/demo` app (fixture data, no auth)
 * embedded in an iframe — VIEW-ONLY: `pointer-events-none` + a transparent shield
 * make it unclickable, so only the tabs and the two CTA buttons are interactive.
 * The preview breaks out wider than the copy so it reads as the product hero.
 */
const TABS: { label: string; path: string }[] = [
  { label: "Jobs", path: "/demo/jobs" },
  { label: "Schedule", path: "/demo/schedule" },
  { label: "Customers", path: "/demo/customers" },
  { label: "Tools", path: "/demo/tools" },
];

export default function HeroShowcase() {
  const [active, setActive] = useState(0);
  const tab = TABS[active];

  return (
    <section className="pt-16 sm:pt-24">
      {/* Centered copy + tabs (kept narrow) */}
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-lg bg-paper py-1.5 pl-2.5 pr-3.5 text-[13px] font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-ink" aria-hidden />
            Built for UK electricians
          </span>
          <h1 className="mt-6 text-[clamp(2.6rem,6vw,4.2rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-ink">
            A modern workflow tool, for modern day electricians
          </h1>
          <p className="mx-auto mt-5 max-w-lg text-[17px] leading-relaxed text-muted">
            Speak a voice note on site and TradePals turns it into the quote, the certificate and the
            invoice — the whole firm, run from your pocket.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={APP_SIGNUP_URL}
              className="inline-flex items-center justify-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Get started free
            </Link>
            <a
              href="#features"
              className="inline-flex items-center justify-center rounded-xl bg-paper px-5 py-3 text-[15px] font-medium text-ink transition-colors hover:bg-line/60"
            >
              See how it works
            </a>
          </div>
        </div>

        {/* Tab switcher (the only interactive control over the preview) */}
        <div className="mt-10 flex justify-center">
          <div className="inline-flex flex-wrap justify-center gap-1 rounded-2xl bg-canvas p-1">
            {TABS.map((t, i) => (
              <button
                key={t.path}
                type="button"
                onClick={() => setActive(i)}
                aria-pressed={active === i}
                className={cn(
                  "rounded-xl px-4 py-2 text-[13px] font-medium transition-colors",
                  active === i ? "bg-paper text-ink" : "text-muted hover:text-ink",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live demo preview — VIEW-ONLY, and ~30% wider than the copy for prominence. */}
      <div className="mx-auto mt-8 w-full max-w-[1500px] px-4 sm:px-8">
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-paper">
          <iframe
            key={tab.path}
            src={tab.path}
            title={`TradePals live demo — ${tab.label}`}
            loading="lazy"
            tabIndex={-1}
            aria-hidden
            className="pointer-events-none absolute inset-0 h-full w-full border-0"
          />
          {/* Transparent shield: catches every click/scroll so the demo can't be
              interacted with — only the tabs and CTAs are clickable. */}
          <div className="absolute inset-0 z-10" aria-hidden />
        </div>
      </div>
    </section>
  );
}
