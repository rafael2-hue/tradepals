import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card from "@/components/marketing/Card";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = {
  title: "Partners | TradePals",
  description:
    "Training providers, wholesalers, advertisers and developers. What TradePals offers each, and what we ask for in return.",
};

/**
 * /partners (docs/ecosystem-incentives.md) — one page, one section per commercial
 * counterparty, so every audience link in the Solutions menu resolves rather than
 * pointing at a page that does not exist yet.
 *
 * Each section states what they get AND what we ask for. A partner page that only
 * lists benefits reads as a pitch; one that names the ask reads as a deal.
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
    lede: "We run the funding matcher at /training. A visitor answers six questions, we work out which government scheme pays for their qualification, and the lead comes to you already qualified against it.",
    gets: [
      {
        t: "Pre-qualified applicants",
        d: "Age, income band and prior qualifications are checked before the lead reaches you, so you are not spending admissions time on people nothing funds.",
      },
      {
        t: "Volume without ad spend",
        d: "You already buy these leads. This channel is paid on enrolment, so it costs you nothing until one converts.",
      },
      {
        t: "Completions compound",
        d: "More funded starts means more completions, more reviews and more organic applicants.",
      },
    ],
    // Must match /partners/training-providers, which is the full version of this same
    // offer. It states the first enrolment is free and that learner accounts are free
    // whether or not a provider takes the referral deal — so neither term may be
    // dropped here, or the summary quotes a worse deal than the page it summarises.
    ask: "£250 per enrolment, and your first enrolment is free. Nothing per lead, nothing monthly, no contract. We ask to be named in your course pack and for a 20-minute demo slot with a tutor. Your learners get TradePals free either way.",
    more: { label: "The full offer for training providers", href: "/partners/training-providers" },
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
    title: "The materials list already exists. The ordering step is what we want to build with you.",
    lede: "An electrician speaks the materials into the app while standing in the job, and they come back as priced lines on the quote. That list is written at the moment the buying decision is actually made. What does not exist yet is the step that sends it to you: the Parts screen in the app is a preview with sample data, and nothing is orderable through it today. We are looking for a supply partner to build that step with, not announcing one we have already built.",
    gets: [
      {
        t: "Buying intent, at the point of specification",
        d: "Not a search result days later. The electrician is standing in the job listing what it needs, and that is the part that works today.",
      },
      {
        t: "A basket that comes off the job",
        d: "The list is built from the work rather than typed from memory later, so what reaches you is already itemised.",
      },
      {
        t: "What we would build with you",
        d: "Sending that basket to a branch, and a price shown against a line. Neither is built. Both are the reason for the conversation.",
      },
    ],
    ask: "Nothing yet, because there is nothing to charge for yet. We want a launch supply partner to design the ordering step with. Commercial terms are a conversation once it is real, not a rate card we are quoting today.",
  },
  {
    id: "advertisers",
    eyebrow: "Advertisers",
    title: "Reach electricians while they are specifying, not while they are reading.",
    // Same discipline as the wholesalers block above: there is no advertising surface in
    // this codebase at all, so nothing here may be written in the present tense. The
    // "attribution" card previously promised "orders placed", which is the same unbuilt
    // ordering step the homepage FAQ and /switch both say is not there.
    lede: "Manufacturers, test-gear brands and insurers currently pay for trade press and stand space, with no attribution. We think the better place to reach an electrician is the job in front of them. To be clear about where this stands: there is no ad placement in the product today. This is a proposition we are testing with brands before we build it.",
    gets: [
      {
        t: "Targeting by job type",
        d: "An EV charge-point certificate in progress is a different audience from a fire alarm commissioning, and the app knows which is open.",
      },
      {
        t: "Placement the end customer sees",
        d: "The certificate and the handover pack go to the electrician's customer as well as the electrician. Those documents exist today.",
      },
      {
        t: "Attribution we would have to earn",
        d: "Reporting on what a placement produced depends on the ordering step, which is not built. We would rather say that than sell a number we cannot yet measure.",
      },
    ],
    ask: "A conversation, and your view on what you would pay for. Nothing is live to buy, so there is no rate card and nothing to sign.",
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
    lede: "Your jobs reached under a scoped key the account owner mints and revokes in the app. A firm's own assistant, a partner integration or an autonomous agent all come through the same authenticated door, onto the same records the electrician sees.",
    gets: [
      { t: "Scoped API keys", d: "Minted and revoked by the account owner in the app." },
      { t: "MCP endpoint", d: "Connect TradePals to an assistant without writing an integration." },
      { t: "One record, one source", d: "The same job the electrician sees. No parallel schema, no sync." },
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
            lede="Every section below says what you get and what we ask for. We would rather you read the ask up front than find it on a call."
          />
        </div>
      </Section>

      {PARTNERS.map((p) => (
        <Section key={p.id} id={p.id}>
          <div className="max-w-3xl">
            <SectionHead eyebrow={p.eyebrow} title={p.title} lede={p.lede} />
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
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
            Tell us which of the four you are, and we will send the terms rather than book a call.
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
