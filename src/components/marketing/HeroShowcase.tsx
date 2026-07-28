"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BorderBeam } from "@/components/ui/border-beam";
import { cn } from "@/lib/cn";
import { APP_SIGNUP_URL } from "@/lib/links";

/**
 * Hero (adapted from the shadcnblocks "hero-section-2" layout — centered copy + a
 * tab switcher over a large product screenshot), rebuilt on this codebase's dark
 * tokens. The tabs swap a real app screenshot; BorderBeam rides the frame's border.
 *
 * TO ADD SCREENSHOTS: drop image files in /public (e.g. /public/hero/jobs.png) and
 * set each tab's `src` below. Until a `src` is set, the frame shows a labelled
 * placeholder at the same locked aspect ratio, so adding an image never shifts the
 * layout.
 */
const TABS: { label: string; src?: string }[] = [
  { label: "Jobs" /* src: "/hero/jobs.png" */ },
  { label: "Schedule" /* src: "/hero/schedule.png" */ },
  { label: "Certificates" /* src: "/hero/certificates.png" */ },
  { label: "Invoices" /* src: "/hero/invoices.png" */ },
  { label: "SPARK" /* src: "/hero/spark.png" */ },
];

export default function HeroShowcase() {
  const [active, setActive] = useState(0);
  const tab = TABS[active];

  return (
    <section className="mx-auto w-full max-w-6xl px-6 pt-16 sm:px-10 sm:pt-24">
      {/* Centered copy */}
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

      {/* Tab switcher */}
      <div className="mt-10 flex justify-center">
        <div className="inline-flex flex-wrap justify-center gap-1 rounded-2xl bg-canvas p-1">
          {TABS.map((t, i) => (
            <button
              key={t.label}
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

      {/* Screenshot frame — swaps by tab. Drop a real screenshot into each tab's src. */}
      <div className="relative mx-auto mt-8 aspect-[16/10] w-full overflow-hidden rounded-2xl bg-paper">
        {tab.src ? (
          <Image
            key={tab.label}
            src={tab.src}
            alt={`TradePals — ${tab.label}`}
            fill
            unoptimized
            sizes="(max-width: 1024px) 100vw, 1024px"
            className="object-cover object-top"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-canvas to-line/40 text-faint">
            <span className="text-[14px] font-medium text-muted">{tab.label} screenshot</span>
            <span className="text-[12px]">Add a real screenshot for this tab</span>
          </div>
        )}
        <BorderBeam size={340} duration={14} />
      </div>
    </section>
  );
}
