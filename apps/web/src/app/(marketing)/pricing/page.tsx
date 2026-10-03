import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import { Check } from "@/lib/icons";
import { APP_SIGNUP_URL } from "@/lib/links";
import { PLATFORM_FEE_PCT } from "@/lib/fees";

/**
 * /pricing — pay as you go (founder decision, 3 October 2026; supersedes the two
 * packages of 30 September). The software is free for everyone; TradePals earns
 * the card fee when a customer pays an invoice through the app (lib/fees.ts).
 * The per-person price comparison lives on /switch.
 *
 * Palette (CLAUDE.md #2): white / onyx here. Blue is money-only and unused.
 */

const FEE = `${PLATFORM_FEE_PCT.toFixed(1)}%`;

export const metadata: Metadata = {
  title: "Pricing | TradePals",
  description: `Free to use, Capture and every certificate included. We take ${FEE} when a customer pays an invoice by card through the app.`,
};

const SOFTWARE = [
  "Capture: photos in, certificate filled",
  "Every certificate, with no monthly limit",
  "Jobs, customers, schedule and projects",
  "Quotes and invoices",
  "Your whole team, no seat fees",
];

const FEE_TERMS = [
  "Only on invoices paid by card through the app",
  "Nothing on cash or bank transfer",
  "You see your net figure before you send",
];

export default function PricingPage() {
  return (
    <main className="flex-1">
      <Section rhythm="tight">
        <SectionHead
          as="h1"
          align="center"
          title="You only pay when you get paid."
          lede={`TradePals is free to use. We take ${FEE} when a customer pays an invoice by card through the app.`}
        />
      </Section>

      <Section rhythm="none" className="pb-20 sm:pb-28">
        <div className="mx-auto grid max-w-4xl items-stretch gap-4 md:grid-cols-2">
          <PriceCard figure="£0" unit="a month" title="The software" items={SOFTWARE} featured />
          <PriceCard figure={FEE} unit="per card payment" title="When a customer pays" items={FEE_TERMS} />
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={APP_SIGNUP_URL}
            className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
          >
            Get started free
          </Link>
          <Link
            href="/demo/capture"
            className="inline-flex items-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
          >
            Try Capture
          </Link>
        </div>
      </Section>
    </main>
  );
}

function PriceCard({
  figure,
  unit,
  title,
  items,
  featured,
}: {
  figure: string;
  unit: string;
  title: string;
  items: string[];
  featured?: boolean;
}) {
  return (
    <div className={`flex flex-col rounded-2xl border bg-paper p-8 sm:p-9 ${featured ? "border-ink shadow-soft" : "border-line"}`}>
      <p className="text-[17px] font-semibold text-ink">{title}</p>
      <p className="mt-6 flex items-baseline gap-1.5">
        <span className="text-[clamp(2.6rem,6vw,3.4rem)] font-semibold leading-none tracking-[-0.04em] text-ink">{figure}</span>
        <span className="text-[14px] text-muted">{unit}</span>
      </p>
      <ul className="mt-7 space-y-3">
        {items.map((t) => (
          <li key={t} className="flex items-start gap-2.5 text-[14px] leading-relaxed text-ink">
            <Check className="mt-[3px] h-4 w-4 flex-none text-ink" />
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}
