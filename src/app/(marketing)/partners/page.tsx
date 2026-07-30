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
    ask: "£250 per enrolment, TradePals named in your course pack, free accounts for your learners, and a 20-minute demo slot with a tutor.",
  },
  {
    id: "wholesalers",
    eyebrow: "Wholesalers",
    title: "Order flow from electricians mid-job, with the basket already itemised.",
    lede: "Materials are spoken into the app on site. The list is built, priced and compared before anyone opens a browser — which is the moment the buying decision is actually made.",
    gets: [
      {
        t: "Buying intent, at the point of specification",
        d: "Not a search result days later. The electrician is standing in the job listing what it needs.",
      },
      {
        t: "Larger, more accurate baskets",
        d: "The list comes off the job, so it is complete. Fewer second trips, fewer returns.",
      },
      {
        t: "Branch pickup routing",
        d: "Send the order to the branch on their route and drive the footfall.",
      },
    ],
    ask: "Affiliate margin on order value, plus paid placement in the price comparison.",
  },
  {
    id: "advertisers",
    eyebrow: "Advertisers",
    title: "Reach electricians while they are specifying, not while they are reading.",
    lede: "Manufacturers, test-gear brands and insurers currently pay for trade press and stand space, with no attribution. We can target by the job actually in progress and show you what it produced.",
    gets: [
      {
        t: "Targeting by job type",
        d: "An EV charge-point certificate in progress is a different audience from a fire alarm commissioning. We know which is open.",
      },
      {
        t: "Placement the end customer sees",
        d: "The certificate and the handover pack go to the electrician's customer as well as the electrician.",
      },
      {
        t: "Attribution",
        d: "We can show orders placed, not impressions estimated.",
      },
    ],
    ask: "Paid placement, priced per impression or per order.",
  },
  {
    id: "developers",
    eyebrow: "Developers & AI agents",
    title: "A REST API and an MCP endpoint over the same job record.",
    lede: "Everything a person can do in TradePals is reachable programmatically, under a scoped key the account owner mints. A firm's own assistant, a partner integration or an autonomous agent all come through the same authenticated door.",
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
