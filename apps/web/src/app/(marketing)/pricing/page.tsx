import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card from "@/components/marketing/Card";
import StatPanel from "@/components/marketing/StatPanel";
import { Check } from "@/lib/icons";
import { APP_SIGNUP_URL } from "@/lib/links";
import { PLATFORM_FEE_PCT } from "@/lib/fees";

/**
 * /pricing — rebuilt on the shared primitives (docs/marketing-site-v2.md §10 ticket 8).
 *
 * Three things this page has to get right:
 *
 * 1. **There are no plans.** WEB-326 removed every tier gate, so "free plan", "on every
 *    plan" and "even the free one" are all forbidden — they invent a structure the product
 *    does not have. The sanctioned phrasing is "included for everyone, no seat fees"
 *    (`src/lib/access.ts`, and docs/copy/correction-sweep.md).
 * 2. **Never a certificate count** (§7a). A competitor ships far more forms, so the types
 *    are named and the count is never printed. Solar PV, battery storage and G98/G99 are
 *    named here for the first time — they exist at `dashboard/tools/page.tsx:59-68`.
 * 3. **Blue is money-only** (CLAUDE.md #2). The fee panel is the one blue surface on the
 *    marketing site; nothing else on the page may use it.
 *
 * LOAD-BEARING, DO NOT REMOVE TO SAVE WORDS: every competitor figure is published, linked
 * and dated; Commusoft's absence of a price is reported as an absence, never estimated;
 * the certificate card says the app DRAFTS and the electrician checks and signs.
 *
 * Cut from ~1,150 words to ~420 on 31 July 2026. The FAQ went entirely — all six answers
 * restated the hero, the fee panel or the included section. The two competitor cards went
 * too; their sources, dates and the Commusoft caveat moved into the panel note, intact.
 */

const FEE = `${PLATFORM_FEE_PCT.toFixed(1)}%`;

export const metadata: Metadata = {
  title: "Pricing | TradePals",
  description: `Free to use. We take ${FEE} when an invoice is paid through the app.`,
};

export default function PricingPage() {
  return (
    <main className="flex-1">
      {/* 1 · Hero */}
      <Section rhythm="tight">
        <div className="max-w-3xl">
          <SectionHead
            as="h1"
            eyebrow="Pricing"
            title="You only pay when you get paid."
            lede={
              <>
                No subscription. No seat fees. We take {FEE} when a customer pays an invoice
                through the app.
              </>
            }
          />
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={APP_SIGNUP_URL}
              className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Get started free
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
            >
              Try the live demo
            </Link>
          </div>
        </div>
      </Section>

      {/* 2 · The two numbers. The fee panel is the site's one blue surface (CLAUDE.md #2). */}
      <Section id="the-price">
        <div className="grid items-stretch gap-4 lg:grid-cols-[1.35fr_1fr]">
          <Card pad="roomy" className="flex flex-col">
            <p className="text-[13px] font-medium text-muted">The software</p>
            <p className="mt-5 text-[clamp(3rem,7vw,4.5rem)] font-semibold leading-none tracking-[-0.04em] text-ink">
              £0
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              a month, at any headcount.
            </p>
            <ul className="mb-8 mt-7 space-y-3">
              {SOFTWARE_TERMS.map((t) => (
                <li key={t} className="flex items-start gap-2.5 text-[14px] leading-relaxed text-ink">
                  <Check className="mt-[3px] h-4 w-4 flex-none text-faint" />
                  {t}
                </li>
              ))}
            </ul>
            <Link
              href={APP_SIGNUP_URL}
              className="mt-auto inline-flex items-center self-start rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Get started free
            </Link>
          </Card>

          {/* The fee panel. Card supplies the frame; the blue fill is the money colour and
              appears nowhere else on the marketing site. */}
          <Card pad="none" className="overflow-hidden">
            <div className="flex h-full flex-col bg-brand-500 p-8 text-white sm:p-10">
              <p className="text-[13px] font-medium text-white/80">When an invoice is paid</p>
              <p className="mt-5 text-[clamp(3rem,7vw,4.5rem)] font-semibold leading-none tracking-[-0.04em]">
                {FEE}
              </p>
              <p className="mt-3 text-[15px] leading-relaxed text-white/85">
                of an invoice paid through the app.
              </p>
              <ul className="mb-8 mt-7 space-y-3">
                {FEE_TERMS.map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-[14px] leading-relaxed">
                    <Check className="mt-[3px] h-4 w-4 flex-none text-white/70" />
                    {t}
                  </li>
                ))}
              </ul>
              {/* Stripe + the no-surprises line. Both are disclosures, not sales copy. */}
              <p className="mt-auto border-t border-white/20 pt-5 text-[13px] leading-relaxed text-white/80">
                You see the fee and your net figure before you send. Card payments run on Stripe.
                Connect your bank once. Everything else works before you do.
              </p>
            </div>
          </Card>
        </div>
      </Section>

      {/* 3 · The comparison. Published prices only, linked and dated. */}
      <Section id="compare">
        <SectionHead
          eyebrow="Compared with a subscription"
          title="A subscription charges for every person. We charge for none."
        />
        <div className="mt-10">
          <StatPanel
            lead={{
              figure: "£0",
              label: "in licence fees a year, at three people or twenty-five",
            }}
            stats={TRADIFY_STATS}
            note={
              <>
                Tradify&rsquo;s published Pro price × headcount × 12 months. Base plans only.
                Add-ons are not counted.{" "}
                <a
                  href="https://www.tradifyhq.com/en-gb/pricing"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline decoration-panel-line underline-offset-4 hover:text-panel-ink"
                >
                  tradifyhq.com/en-gb/pricing, retrieved 30 July 2026
                </a>
                . Commusoft publishes no price, so we print none under their name.{" "}
                <a
                  href="https://www.commusoft.com/en-gb/plans/"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline decoration-panel-line underline-offset-4 hover:text-panel-ink"
                >
                  commusoft.com/en-gb/plans, retrieved 30 July 2026
                </a>
                .
              </>
            }
          />
        </div>
      </Section>

      {/* 4 · What "everything" means. Cert types named, never counted (§7a). */}
      <Section id="included">
        <SectionHead
          eyebrow="What is included"
          title="Everything, for everyone in the firm."
          lede="No plans, so nothing to unlock. Roles decide what each person sees, not what you pay."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {INCLUDED.map((g) => (
            <Card key={g.title}>
              <p className="text-[15px] font-semibold text-ink">{g.title}</p>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">{g.body}</p>
            </Card>
          ))}
        </div>
      </Section>

      {/* 5 · Not qualified yet */}
      <Section id="training">
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <SectionHead
            eyebrow="Not qualified yet?"
            title="Someone else may be paying for your training."
            lede="Four government schemes pay for electrical qualifications. Which one you can get depends on your age and income. Answer six questions and we will tell you."
          />
          <div className="lg:pt-2">
            <Link
              href="/training#find"
              className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Find my funded route
            </Link>
          </div>
        </div>
      </Section>

      {/* 6 · Close */}
      <Section rhythm="loose">
        <div className="rounded-2xl border border-line bg-paper px-8 py-12 text-center sm:px-12">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
            Nothing to pay until a customer pays you.
          </h2>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={APP_SIGNUP_URL}
              className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Get started free
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
            >
              Try the live demo
            </Link>
          </div>
        </div>
      </Section>
    </main>
  );
}

const SOFTWARE_TERMS = [
  "Every tool and every certificate, for everyone",
  "Roles and permissions for the whole firm",
  "Web and iPhone on one account, no caps",
];

const FEE_TERMS = [
  "Nothing on cash or a bank transfer",
  "Nothing in a quiet month",
  "The rest settles into your own bank",
];

/**
 * Tradify's published per-user price, multiplied out. Recomputed 30 July 2026:
 * 3 × £37 = £111 × 12 = £1,332 · 10 × £37 = £370 × 12 = £4,440 · 25 × £37 = £925 × 12 = £11,100.
 * The source sits on each figure because each one is a claim about another company's price.
 */
const TRADIFY_SOURCE = {
  label: "Tradify, 30 July 2026",
  href: "https://www.tradifyhq.com/en-gb/pricing",
};

const TRADIFY_STATS = [
  {
    figure: "£1,332",
    label: "three people on Tradify Pro: 3 × £37 a month × 12",
    source: TRADIFY_SOURCE,
  },
  {
    figure: "£4,440",
    label: "ten people: 10 × £37 a month × 12",
    source: TRADIFY_SOURCE,
  },
  {
    figure: "£11,100",
    label: "twenty-five people: 25 × £37 a month × 12",
    source: TRADIFY_SOURCE,
  },
];

const INCLUDED = [
  {
    title: "Winning the work",
    body: "Enquiries become jobs. Quotes fill by voice on site.",
  },
  {
    title: "Running the job",
    body: "The schedule, your team, and the notes and photos on every job.",
  },
  {
    title: "Certificates and site paperwork",
    body: "EIC, EICR, Minor Works, PAT, EV charger, solar PV, battery storage, G98/G99. Plus test results, calculators, RAMS and handover packs.",
  },
  {
    // Load-bearing: the app drafts, the electrician checks and signs. Do not cut.
    title: "The part above the form",
    body: "Photograph a board and the app drafts the C1, C2, C3 and FI observations. You check them and sign.",
  },
  {
    title: "Getting paid",
    body: "Invoices, card payments and reporting. Money settles into your own bank, not ours.",
  },
  {
    title: "SPARK and your accounts",
    body: "SPARK does around seventy things and confirms each one first. Xero, QuickBooks and FreeAgent connect.",
  },
];
