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
 * Every competitor figure is published, linked and dated. Commusoft's absence of a price
 * is reported as an absence — we never publish an estimate under a vendor's name.
 */

const FEE = `${PLATFORM_FEE_PCT.toFixed(1)}%`;

export const metadata: Metadata = {
  title: "Pricing | TradePals",
  description:
    "No subscription and no per-person fee. Every tool, every certificate and your whole team are included for everyone, no seat fees. We take 3.9% when an invoice is paid through the app.",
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
                There is no subscription, no per-person charge and no minimum term. Every tool,
                every certificate and everyone in the firm are included, with no seat fees. When
                a customer pays an invoice through the app we take {FEE} of that invoice. That is
                the whole price list.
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
              a month, at any headcount. No subscription, no seats, no tiers.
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
                of an invoice your customer pays through the app.
              </p>
              <ul className="mb-8 mt-7 space-y-3">
                {FEE_TERMS.map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-[14px] leading-relaxed">
                    <Check className="mt-[3px] h-4 w-4 flex-none text-white/70" />
                    {t}
                  </li>
                ))}
              </ul>
              <p className="mt-auto border-t border-white/20 pt-5 text-[13px] leading-relaxed text-white/80">
                You see the fee and your net figure on the invoice before you send it.
              </p>
            </div>
          </Card>
        </div>
      </Section>

      {/* 3 · The comparison. Published prices only, linked and dated. */}
      <Section id="compare">
        <SectionHead
          eyebrow="Compared with a subscription"
          title="The same firm, priced two ways."
          lede="Tradify publishes a price list, so the arithmetic below is checkable: the per-user price, multiplied by the headcount, multiplied by twelve months. Commusoft publishes no price at all, so there is nothing to check."
        />
        <div className="mt-10">
          <StatPanel
            headline="A subscription charges you for every person. We charge you for none of them."
            lead={{
              figure: "£0",
              label:
                "what TradePals costs in licence fees, whether there are three of you or twenty-five",
            }}
            stats={TRADIFY_STATS}
            note="Annual figures are Tradify's published Pro price multiplied by headcount and by twelve months. Base plans only — the add-ons a vendor sells on top are not counted. Prices as published, 30 July 2026."
          />
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card>
            <p className="text-[15px] font-semibold text-ink">Tradify publishes its prices</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Lite £34, Pro £37 and Plus £44 per user per month, with a 14-day free trial. It is
              on their own site, which is why the sum above can be checked rather than believed.
            </p>
            <a
              href="https://www.tradifyhq.com/en-gb/pricing"
              target="_blank"
              rel="noreferrer noopener"
              className="mt-3 inline-block text-[12.5px] font-medium text-muted underline decoration-line underline-offset-2 hover:text-ink"
            >
              tradifyhq.com/en-gb/pricing, retrieved 30 July 2026
            </a>
          </Card>
          <Card>
            <p className="text-[15px] font-semibold text-ink">Commusoft does not</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Their plans are named but none of them carries a figure, so the only way to find
              out what it would cost you is to book a demo and be quoted. Their own page says the
              product is &ldquo;specifically designed for businesses with 6 or more staff&rdquo;.
              We are not going to invent a number and print it under their name, so there is no
              figure for them in the panel above. The absence is the point.
            </p>
            <a
              href="https://www.commusoft.com/en-gb/plans/"
              target="_blank"
              rel="noreferrer noopener"
              className="mt-3 inline-block text-[12.5px] font-medium text-muted underline decoration-line underline-offset-2 hover:text-ink"
            >
              commusoft.com/en-gb/plans, retrieved 30 July 2026
            </a>
          </Card>
        </div>
      </Section>

      {/* 4 · What "everything" means. Cert types named, never counted (§7a). */}
      <Section id="included">
        <SectionHead
          eyebrow="What is included"
          title="Everything, for everyone in the firm."
          lede="There are no plans and no tiers, so there is no feature to unlock and nothing to upgrade to. What a person can see is decided by the role you give them, not by what you pay."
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
            title="Someone else may already be paying for your training."
            lede="There are four government schemes that pay for electrical qualifications in the UK, and which one is yours depends on your age, your income and what you have already studied. Answer six questions and we will tell you which, then put you in front of a provider who runs it."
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

      {/* 6 · FAQ */}
      <Section id="faq">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <SectionHead eyebrow="FAQ" title="The small print, in plain words." />
          <div className="space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="group rounded-xl border border-line bg-paper px-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[14.5px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="shrink-0 text-[20px] font-normal leading-none text-faint transition-transform duration-200 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="-mt-1 pb-4 text-[14px] leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </Section>

      {/* 7 · Close */}
      <Section rhythm="loose">
        <div className="rounded-2xl border border-line bg-paper px-8 py-12 text-center sm:px-12">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
            Nothing to pay until a customer pays you.
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-muted">
            Set the firm up, put your team on it and send the first invoice. The only bill you
            will ever get is {FEE} of an invoice that has already been paid.
          </p>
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
  "Every tool and every certificate, included for everyone, no seat fees",
  "Everyone in the firm, with roles and per-person permissions",
  "The web app and the iPhone app on the same account",
  "No cap on jobs, quotes, invoices or certificates",
];

const FEE_TERMS = [
  "Nothing on cash or a bank transfer",
  "Nothing in a quiet month",
  "Taken as the payment settles, then the rest goes to your own bank",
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
    label: "a year for three people on Tradify Pro: 3 × £37 a month × 12",
    source: TRADIFY_SOURCE,
  },
  {
    figure: "£4,440",
    label: "a year for ten people: 10 × £37 a month × 12",
    source: TRADIFY_SOURCE,
  },
  {
    figure: "£11,100",
    label: "a year for twenty-five people: 25 × £37 a month × 12",
    source: TRADIFY_SOURCE,
  },
];

const INCLUDED = [
  {
    title: "Winning the work",
    body: "Email enquiries become jobs, quotes get built by voice on site or typed at the desk, and every customer record carries the whole history back to the first enquiry.",
  },
  {
    title: "Running the job",
    body: "Jobs, the schedule, your team and who is assigned to what, plus notes, photos and documents against the job they belong to.",
  },
  {
    title: "Certificates",
    body: "EIC, EICR, Minor Works, PAT, fire alarm to BS 5839, emergency lighting to BS 5266, EV charger, Solar PV, battery storage and G98/G99 DNO notification. Fill them by voice while you are still on site.",
  },
  {
    title: "The part above the form",
    body: "Photograph a board and the app drafts the C1, C2, C3 and FI observations for you to check. Each certificate hangs off a live job record and flows into the handover pack.",
  },
  {
    title: "Field tools",
    body: "Schedule of test results, nine calculators grounded in the reference tables, RAMS packs, danger notifications, circuit schedules and the handover pack.",
  },
  {
    title: "Getting paid",
    body: "Invoices, card payments and reporting. Payments settle into your own bank account rather than sitting with us for a week.",
  },
  {
    title: "SPARK, the office assistant",
    body: "It can do around seventy things across the app, from raising a quote to booking a job in. Every one of them shows you what it is about to do and waits for you to confirm before it runs.",
  },
  {
    title: "Your accounts",
    body: "Xero, QuickBooks and FreeAgent. Three integrations that work, rather than a long list that mostly does not apply to an electrical firm.",
  },
  {
    title: "Both surfaces",
    body: "The web app runs the business from the desk. The phone app is the one your engineers carry on site. Same account, same data, no second bill.",
  },
];

const FAQS = [
  {
    q: "Is there a subscription?",
    a: "No. There is no monthly fee, no per-person fee and no minimum term. The only charge is 3.9% of an invoice that a customer pays through the app.",
  },
  {
    q: "What if I get paid by bank transfer or cash?",
    a: "Then there is no fee. We charge on invoices paid through the app and on nothing else, so the choice of how you get paid is yours.",
  },
  {
    q: "Do I pay more as the firm grows?",
    a: "No. Roles and per-person permissions are included for everyone, no seat fees. A firm of twenty-five pays the same as a sole trader, which is nothing.",
  },
  {
    q: "Is anything held back behind a higher plan?",
    a: "There are no plans, so there is nothing to unlock. Every feature is available to every account. What a person can see is set by their role — you decide whether an engineer sees job values, or only the jobs assigned to them.",
  },
  {
    q: "When is the fee taken, and where does my money go?",
    a: "The fee comes off as the payment settles and the rest goes straight into your own bank account. You see the fee and your net figure on the invoice before you send it, so there is never a surprise afterwards.",
  },
  {
    q: "What do I need to set up before I can take a card payment?",
    a: "Card payments run on Stripe. You connect your bank account once, and after that payouts go to you directly. Until you do, everything else still works. You can quote, schedule, certify and invoice without it.",
  },
];
