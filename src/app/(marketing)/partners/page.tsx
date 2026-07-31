import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card from "@/components/marketing/Card";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = {
  title: "Partners | TradePals",
  description:
    "What we offer training providers, wholesalers, advertisers and developers, and the ask.",
};

/**
 * /partners (docs/ecosystem-incentives.md) — one page, one section per commercial
 * counterparty, so every audience link in the Solutions menu resolves rather than
 * pointing at a page that does not exist yet.
 *
 * Each section states what they get AND what we ask for. A partner page that only
 * lists benefits reads as a pitch; one that names the ask reads as a deal.
 *
 * Length is deliberate: two cards per section, one idea each. Do not grow this back
 * into three-card sections — the third card was always a restatement of the lede.
 */

type Partner = {
  id: string;
  eyebrow: string;
  title: string;
  lede: string;
  gets: { t: string; d: string }[];
  ask: string;
  /** A dedicated page for this audience, where one exists. */
  more?: { label: string; href: string };
};

const PARTNERS: Partner[] = [
  {
    id: "training-providers",
    eyebrow: "Training providers",
    title: "Enrolled students, funded by the government, not by us.",
    lede: "Our funding matcher at /training finds the scheme that pays. Leads reach you already qualified against it.",
    gets: [
      {
        t: "Pre-qualified applicants",
        d: "Age, income band and prior qualifications are checked before the lead reaches you.",
      },
      {
        t: "Completions compound",
        d: "More funded starts, more completions, more organic applicants.",
      },
    ],
    // Must match /partners/training-providers, which is the full version of this same
    // offer. It states the first enrolment is free and that learner accounts are free
    // whether or not a provider takes the referral deal — so neither term may be
    // dropped here, or the summary quotes a worse deal than the page it summarises.
    ask: "£250 per enrolment, and your first enrolment is free. Nothing per lead, nothing monthly, no contract. Name us in your course pack and give a tutor 20 minutes for a demo. Learners get TradePals free either way.",
    more: { label: "The full offer", href: "/partners/training-providers" },
  },
  {
    id: "wholesalers",
    // ⚠️ ORDERING IS NOT BUILT. `src/app/dashboard/parts/page.tsx` is a phase-1 front-end
    // preview and `PartsPanel.tsx:28,201` says so on the screen: "PLACEHOLDER — the
    // catalogue, prices and suppliers below are in-file sample data", "Ordering isn't
    // wired up yet". The homepage FAQ and /switch's honest-gaps list both state plainly
    // that nothing is orderable today. This section used to describe order flow, priced
    // baskets, branch routing and a price comparison in the present tense, which
    // contradicted both of those pages and would have been read by a wholesaler as a
    // live integration. Keep every sentence here on the right side of that line: the
    // materials list is real, the ordering step is not.
    eyebrow: "Wholesalers",
    title: "The materials list exists. The ordering step does not.",
    lede: "Materials are spoken into the app on site and come back as priced lines on the quote. The Parts screen is a preview with sample data, and nothing is orderable through it today.",
    gets: [
      {
        t: "Buying intent",
        d: "The list is written where the buying decision is made.",
      },
      {
        t: "What we would build with you",
        d: "Sending that basket to a branch, and a price against a line. Neither is built.",
      },
    ],
    ask: "Nothing yet. We want a launch supply partner to design the ordering step with.",
  },
  {
    id: "advertisers",
    eyebrow: "Advertisers",
    title: "Reach electricians while they are specifying, not while they are reading.",
    // Same discipline as the wholesalers block above: there is no advertising surface in
    // this codebase at all, so nothing here may be written in the present tense. The
    // "attribution" card previously promised "orders placed", which is the same unbuilt
    // ordering step the homepage FAQ and /switch both say is not there.
    lede: "There is no ad placement in the product today. We are testing the idea with brands before we build it.",
    gets: [
      {
        t: "Targeting by job type",
        d: "An EV charge-point certificate is a different audience from a fire alarm commissioning.",
      },
      {
        t: "Attribution we would have to earn",
        d: "Reporting depends on the ordering step, which is not built. We will not sell a number we cannot measure.",
      },
    ],
    ask: "A conversation, and what you would pay for. Nothing is live to buy.",
  },
  {
    id: "developers",
    eyebrow: "Developers & AI agents",
    title: "A REST API and an MCP endpoint over the same job record.",
    // Do NOT restore "everything a person can do is reachable programmatically". The
    // API surface is not a mirror of the app, and we cannot source that sentence to a
    // file. What IS in this repo: the account owner mints and revokes scoped keys in
    // the app, and the app shows them the REST base and the MCP URL
    // (`src/app/dashboard/developers/page.tsx`, `api_keys`). Claim that, nothing wider.
    lede: "Your jobs, reached under a scoped key the account owner mints and revokes in the app.",
    gets: [
      { t: "MCP endpoint", d: "Connect an assistant without writing an integration." },
      { t: "One record, one source", d: "The same job the electrician sees." },
    ],
    ask: "Nothing. Build on it.",
  },
];

export default function PartnersPage() {
  return (
    <main className="flex-1">
      <Section rhythm="tight">
        <div className="max-w-3xl">
          <SectionHead
            as="h1"
            eyebrow="Partners"
            title="Four ways to work with us, and what each one costs."
          />
        </div>
      </Section>

      {PARTNERS.map((p) => (
        <Section key={p.id} id={p.id}>
          <div className="max-w-3xl">
            <SectionHead eyebrow={p.eyebrow} title={p.title} lede={p.lede} />
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {p.gets.map((g) => (
              <Card key={g.t}>
                <p className="text-[15px] font-semibold text-ink">{g.t}</p>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">{g.d}</p>
              </Card>
            ))}
          </div>
          <p className="mt-6 max-w-3xl text-[14px] leading-relaxed text-muted">
            <span className="font-semibold text-ink">What we ask for:</span> {p.ask}
          </p>
          {/* Without this, /partners/training-providers is an orphan: nothing on the
              site links to it, so the only way in is a URL from a cold email. */}
          {p.more ? (
            <Link
              href={p.more.href}
              className="mt-4 inline-block text-[14px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
            >
              {p.more.label}
            </Link>
          ) : null}
        </Section>
      ))}

      <Section rhythm="loose">
        <div className="rounded-2xl border border-line bg-paper px-8 py-12 text-center sm:px-12">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
            Talk to us.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-muted">
            Say which of the four you are.
          </p>
          <a
            href={`mailto:${COMPANY.contactEmail}?subject=${encodeURIComponent("TradePals partnership")}`}
            className="mt-7 inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
          >
            {COMPANY.contactEmail}
          </a>
          <p className="mt-6 text-[13px] text-muted">
            Teaching the 2365?{" "}
            <Link href="/colleges" className="font-medium text-ink underline decoration-line underline-offset-2">
              Colleges have their own page
            </Link>
            .
          </p>
        </div>
      </Section>
    </main>
  );
}
