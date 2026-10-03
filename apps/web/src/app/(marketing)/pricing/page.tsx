import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import { Check } from "@/lib/icons";
import { APP_SIGNUP_URL } from "@/lib/links";
import { PLATFORM_FEE_PCT } from "@/lib/fees";
import { PACKAGES, PACKAGE_ORDER, type PackageId } from "@/lib/packages";
import { cn } from "@/lib/cn";

/**
 * /pricing — the two packages and nothing else (founder: "a lot simpler",
 * 30 September 2026). Names, prices, allowances and what's in each come from
 * lib/packages.ts; change them there, never here. The per-person price comparison
 * lives on /switch.
 *
 * Rules this page keeps:
 * • Prices are shown before VAT and say so.
 * • The 3.9% card-payment fee is disclosed plainly under the packages.
 * • Palette (CLAUDE.md #2): white / onyx here. Blue is money-only and unused.
 */

const FEE = `${PLATFORM_FEE_PCT.toFixed(1)}%`;
const certify = PACKAGES.certify;
const business = PACKAGES.business;

export const metadata: Metadata = {
  title: "Pricing | TradePals",
  description: `Certify £${certify.priceGbp} a month or Business £${business.priceGbp} a month, plus VAT. Capture and every certificate in both.`,
};

export default function PricingPage() {
  return (
    <main className="flex-1">
      <Section rhythm="tight">
        <SectionHead as="h1" align="center" title="Two packages. Both include Capture." />
      </Section>

      <Section rhythm="none" className="pb-20 sm:pb-28">
        <div className="mx-auto grid max-w-4xl items-stretch gap-4 md:grid-cols-2">
          {PACKAGE_ORDER.map((id) => (
            <PackageCard key={id} id={id} />
          ))}
        </div>
        <p className="mx-auto mt-6 max-w-2xl text-center text-[14px] leading-relaxed text-muted">
          Prices are per month plus VAT, and you can cancel any time. Invoices your customers pay by card through the app carry a{" "}
          {FEE} fee.
        </p>
        <p className="mt-4 text-center text-[14px]">
          <Link href="/demo/capture" className="font-medium text-ink underline underline-offset-4 hover:opacity-80">
            Try Capture on sample photos first
          </Link>
        </p>
      </Section>
    </main>
  );
}

function PackageCard({ id }: { id: PackageId }) {
  const p = PACKAGES[id];
  const featured = id === "business";
  return (
    <div
      className={cn(
        "flex flex-col rounded-2xl border bg-paper p-8 sm:p-9",
        featured ? "border-ink shadow-soft" : "border-line",
      )}
    >
      <p className="text-[17px] font-semibold text-ink">{p.name}</p>
      <p className="mt-1 text-[14px] text-muted">{p.forWho}</p>
      <p className="mt-6 flex items-baseline gap-1.5">
        <span className="text-[clamp(2.6rem,6vw,3.4rem)] font-semibold leading-none tracking-[-0.04em] text-ink">
          £{p.priceGbp}
        </span>
        <span className="text-[14px] text-muted">a month + VAT</span>
      </p>
      <ul className="mb-8 mt-7 space-y-3">
        {p.includes.map((t) => (
          <li key={t} className="flex items-start gap-2.5 text-[14px] leading-relaxed text-ink">
            <Check className="mt-[3px] h-4 w-4 flex-none text-ink" />
            {t}
          </li>
        ))}
      </ul>
      <Link
        href={`${APP_SIGNUP_URL}?package=${id}`}
        className={cn(
          "mt-auto inline-flex items-center justify-center rounded-xl px-5 py-3 text-[15px] font-semibold transition-colors",
          featured
            ? "bg-ink text-paper hover:opacity-90"
            : "border border-line bg-paper text-ink shadow-button hover:bg-canvas",
        )}
      >
        Choose {p.name}
      </Link>
    </div>
  );
}
