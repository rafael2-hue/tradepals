import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card from "@/components/marketing/Card";
import StatPanel from "@/components/marketing/StatPanel";
import { Check, Minus } from "@/lib/icons";
import { APP_SIGNUP_URL } from "@/lib/links";
import { PLATFORM_FEE_PCT } from "@/lib/fees";
import { PACKAGES, PACKAGE_ORDER, type PackageId } from "@/lib/packages";
import { cn } from "@/lib/cn";

/**
 * /pricing — two packages (founder decision, 30 September 2026), replacing the
 * "free, 3.9% only" page. Names, prices, allowances and what's in each come from
 * lib/packages.ts; change them there, never here.
 *
 * Rules this page keeps:
 * • Prices are shown before VAT and say so.
 * • The 3.9% card-payment fee is disclosed plainly: it still applies to invoices a
 *   customer pays by card through the app, and to nothing else.
 * • Every competitor figure is published, linked and dated (the Tradify per-user
 *   price); Commusoft publishes none, so none is printed.
 * • Palette (CLAUDE.md #2): white / onyx here. Blue is money-only and unused.
 * • Certificate TYPES are named, never counted (§7a).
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
      {/* 1 · Hero */}
      <Section rhythm="tight">
        <SectionHead
          as="h1"
          align="center"
          eyebrow="Pricing"
          title="Two packages. Pick the one that fits the way you work."
          lede="Certify for the paperwork. Business for the whole firm. Both include Capture."
        />
      </Section>

      {/* 2 · The two packages */}
      <Section rhythm="none" className="pb-16 sm:pb-24">
        <div className="mx-auto grid max-w-4xl items-stretch gap-4 md:grid-cols-2">
          {PACKAGE_ORDER.map((id) => (
            <PackageCard key={id} id={id} />
          ))}
        </div>
        <p className="mx-auto mt-6 max-w-2xl text-center text-[14px] leading-relaxed text-muted">
          Prices are per month, before VAT. Already signed up? Choose your package in the app under Settings,
          Plan &amp; payments.
        </p>
      </Section>

      {/* 3 · What's in each, side by side */}
      <Section id="compare-packages">
        <SectionHead align="center" title="What's in each package." />
        <div className="mx-auto mt-10 max-w-4xl overflow-x-auto rounded-2xl border border-line bg-paper">
          <table className="w-full min-w-[520px] text-left">
            <thead>
              <tr>
                <th className="px-5 py-4 text-[13px] font-medium text-muted" />
                {PACKAGE_ORDER.map((id) => (
                  <th key={id} className="px-5 py-4 text-[15px] font-semibold text-ink">
                    {PACKAGES[id].name}
                    <span className="block text-[13px] font-medium text-muted">£{PACKAGES[id].priceGbp} a month</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.label} className="border-t border-line">
                  <td className="px-5 py-3.5 text-[14px] font-medium text-ink">{r.label}</td>
                  <td className="px-5 py-3.5 text-[14px] text-muted">
                    <Cell value={r.certify} />
                  </td>
                  <td className="px-5 py-3.5 text-[14px] text-muted">
                    <Cell value={r.business} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Card className="mx-auto mt-6 max-w-4xl">
          <p className="text-[15px] font-semibold text-ink">Card payments on invoices</p>
          <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
            When a customer pays an invoice by card through the app, we take {FEE} of it and the rest settles into
            your own bank. Nothing on cash or bank transfer. You see the fee and your net figure before you send.
          </p>
        </Card>
      </Section>

      {/* 4 · Against a per-person subscription. Published prices only, linked and dated. */}
      <Section id="compare">
        <SectionHead
          eyebrow="Compared with a subscription per person"
          title="Business is one price for the whole firm."
          lede={`£${business.priceGbp} a month covers every electrician and the office. Per-person software charges for each of them.`}
        />
        <div className="mt-10">
          <StatPanel
            lead={{
              figure: `£${(business.priceGbp * 12).toLocaleString("en-GB")}`,
              label: "a year for Business, at three people or twenty-five, before VAT",
            }}
            stats={TRADIFY_STATS}
            note={
              <>
                Tradify&rsquo;s published Pro price × headcount × 12 months. Base plans only. Add-ons are not counted.{" "}
                <a
                  href="https://www.tradifyhq.com/en-gb/pricing"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline decoration-panel-line underline-offset-4 hover:text-panel-ink"
                >
                  tradifyhq.com/en-gb/pricing, retrieved 30 July 2026
                </a>
                . Commusoft publishes no price, so we print none under their name.
              </>
            }
          />
        </div>
      </Section>

      {/* 5 · Close */}
      <Section rhythm="loose">
        <div className="rounded-2xl border border-line bg-paper px-8 py-12 text-center sm:px-12">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
            Leave site with the paperwork done.
          </h2>
          <p className="mt-3 text-[16px] text-muted">See Capture on sample photos before you choose.</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={APP_SIGNUP_URL}
              className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Get started
            </Link>
            <Link
              href="/demo/capture"
              className="inline-flex items-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
            >
              Try Capture
            </Link>
          </div>
        </div>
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
      <div className="flex items-center justify-between gap-3">
        <p className="text-[17px] font-semibold text-ink">{p.name}</p>
        {featured ? (
          <span className="rounded-md bg-ink px-2 py-0.5 text-[12px] font-medium text-paper">Whole firm</span>
        ) : null}
      </div>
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

type RowValue = boolean | string;

function Cell({ value }: { value: RowValue }) {
  if (value === true) return <Check className="h-4 w-4 text-ink" aria-label="Included" />;
  if (value === false) return <Minus className="h-4 w-4 text-faint" aria-label="Not included" />;
  return <span className="font-medium text-ink">{value}</span>;
}

const ROWS: { label: string; certify: RowValue; business: RowValue }[] = [
  { label: "Capture: photos in, certificate filled", certify: true, business: true },
  {
    label: "Certificates a month",
    certify: String(certify.certificatesPerMonth),
    business: "Unlimited",
  },
  { label: "Every certificate type", certify: true, business: true },
  { label: "Calculators, RAMS and site tools", certify: true, business: true },
  { label: "Document folder", certify: true, business: true },
  { label: "Jobs, customers (CRM) and projects", certify: false, business: true },
  { label: "Schedule for the team", certify: false, business: true },
  { label: "Quotes and invoices", certify: false, business: true },
  { label: "Card payments on invoices", certify: false, business: `${FEE} per paid invoice` },
  { label: "Inbox", certify: false, business: true },
  { label: "Xero, QuickBooks and FreeAgent", certify: false, business: true },
  { label: "People", certify: "One user", business: "Whole team, no seat fees" },
];

/**
 * Tradify's published per-user price, multiplied out (recomputed 30 July 2026):
 * 3 × £37 × 12 = £1,332 · 10 × £37 × 12 = £4,440 · 25 × £37 × 12 = £11,100.
 * The source sits on each figure because each one is a claim about another company.
 */
const TRADIFY_SOURCE = {
  label: "Tradify, 30 July 2026",
  href: "https://www.tradifyhq.com/en-gb/pricing",
};

const TRADIFY_STATS = [
  { figure: "£1,332", label: "three people on Tradify Pro: 3 × £37 a month × 12", source: TRADIFY_SOURCE },
  { figure: "£4,440", label: "ten people: 10 × £37 a month × 12", source: TRADIFY_SOURCE },
  { figure: "£11,100", label: "twenty-five people: 25 × £37 a month × 12", source: TRADIFY_SOURCE },
];
