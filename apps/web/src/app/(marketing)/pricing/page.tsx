import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import { Check } from "@/lib/icons";
import { APP_SIGNUP_URL } from "@/lib/links";
import { FEE_LABEL } from "@/lib/fees";
import { PLAN } from "@/lib/subscription";

/**
 * /pricing — one subscription for the whole firm after a trial (founder decision,
 * 26 December 2026; PLAN in lib/subscription.ts). Card payments on invoices carry only
 * Stripe's cost (lib/fees.ts).
 * The per-person price comparison lives on /switch.
 *
 * Palette (CLAUDE.md #2): white / onyx here. Blue is money-only and unused.
 */

export const metadata: Metadata = {
  title: "Pricing | TradePals",
  description: `${PLAN.price} a month for your whole firm, Capture and every certificate included. Free for ${PLAN.trialDays} days.`,
};

const SOFTWARE = [
  "Capture: photos in, certificate filled",
  "Every certificate, with no monthly limit",
  "Jobs, customers, schedule and projects",
  "Quotes and invoices",
  "Your whole team, no seat fees",
];

const FEE_TERMS = [
  "Covers what Stripe charges. We keep none of it",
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
          title={`${PLAN.price} a month. Everything included.`}
          lede={`One price for your whole firm. Try it free for ${PLAN.trialDays} days and cancel any time.`}
        />
      </Section>

      <Section rhythm="none" className="pb-20 sm:pb-28">
        <div className="mx-auto grid max-w-4xl items-stretch gap-4 md:grid-cols-2">
          <PriceCard figure={PLAN.price} unit="a month" title="TradePals" items={SOFTWARE} featured />
          <PriceCard figure={FEE_LABEL} unit="by card" title="When a customer pays" items={FEE_TERMS} />
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={APP_SIGNUP_URL}
            className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
          >
            Start free trial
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
      <p className="mt-6 flex flex-wrap items-baseline gap-x-1.5 gap-y-2">
        <span className="whitespace-nowrap text-[clamp(2.6rem,6vw,3.4rem)] font-semibold leading-none tracking-[-0.04em] text-ink">{figure}</span>
        <span className="whitespace-nowrap text-[14px] text-muted">{unit}</span>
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
