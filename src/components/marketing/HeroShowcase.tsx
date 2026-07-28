"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BorderBeam } from "@/components/ui/border-beam";
import { cn } from "@/lib/cn";
import { APP_SIGNUP_URL } from "@/lib/links";

/**
 * Hero (shadcnblocks "hero-section-2" layout — centered copy + a tab switcher over
 * a large product screenshot), on this codebase's dark tokens.
 *
 * The three tabs — Customer, Certificate, Invoice — each show a real screenshot of
 * the app. Drop the image files in /public/hero (e.g. /public/hero/customer.png)
 * and set each tab's `src` below; until then a labelled placeholder holds the same
 * frame so nothing shifts. All frames are mounted and toggled by opacity, so
 * switching tabs is instant. BorderBeam rides the frame's border.
 */
const TABS: { label: string; src?: string }[] = [
  { label: "Customer" /* src: "/hero/customer.png" */ },
  { label: "Certificate" /* src: "/hero/certificate.png" */ },
  { label: "Invoice" /* src: "/hero/invoice.png" */ },
];

export default function HeroShowcase() {
  const [active, setActive] = useState(0);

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
                  "rounded-xl px-5 py-2 text-[13px] font-medium transition-colors",
                  active === i ? "bg-paper text-ink" : "text-muted hover:text-ink",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Screenshot frame — ~30% wider than the copy. All tabs mounted, toggled by
          opacity (instant switch). BorderBeam rides the border. */}
      <div className="mx-auto mt-8 w-full max-w-[1500px] px-4 sm:px-8">
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-paper">
          {TABS.map((t, i) => (
            <div
              key={t.label}
              aria-hidden={active !== i}
              className={cn(
                "absolute inset-0 transition-opacity duration-200",
                active === i ? "opacity-100" : "opacity-0",
              )}
            >
              {t.src ? (
                <Image
                  src={t.src}
                  alt={`TradePals — ${t.label}`}
                  fill
                  unoptimized
                  sizes="(max-width: 1024px) 100vw, 1500px"
                  className="object-cover object-top"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-canvas to-line/40 text-faint">
                  <span className="text-[14px] font-medium text-muted">{t.label} screenshot</span>
                  <span className="text-[12px]">Add a real app screenshot for this tab</span>
                </div>
              )}
            </div>
          ))}
          <BorderBeam className="z-20" size={360} duration={14} />
        </div>
      </div>
    </section>
  );
}
