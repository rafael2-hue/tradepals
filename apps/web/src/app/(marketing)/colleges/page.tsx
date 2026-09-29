import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card from "@/components/marketing/Card";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = {
  title: "For colleges & training providers | TradePals",
  description:
    "Free BS 7671 certificate software for electrical departments. Certificates built to the published BS 7671 layouts, nine calculators, and a tutor view of every learner's certificates and test results.",
};

/**
 * /colleges (docs/copy/training.md) — the department pitch.
 *
 * Colleges are funded bodies and cannot take commission, so the offer is deliberately
 * NOT money. It is the two things they are actually measured on and struggle to
 * evidence — employer engagement and learner destinations — plus a tool that costs
 * them no budget line and needs no procurement.
 */
export default function CollegesPage() {
  return (
    <main className="flex-1">
      <Section rhythm="tight">
        <div className="max-w-3xl">
          <SectionHead
            as="h1"
            eyebrow="For colleges & training providers"
            title="Your learners qualify on the software the trade actually uses."
            lede="Free for the whole department. Certificates built to the published BS 7671 layouts, nine calculators, and a tutor view."
          />
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/support"
              className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Book 20 minutes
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

      <Section>
        <SectionHead
          eyebrow="What it gives the department"
          title="Two of these are things you already get inspected on."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Card>
            <p className="text-[15px] font-semibold text-ink">Employer links</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Firms on our network offering apprenticeships, introduced to your department. Employer
              engagement is the judgement line hardest to evidence with real names.
            </p>
          </Card>
          <Card>
            <p className="text-[15px] font-semibold text-ink">Destination data</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Learners who keep their account after qualifying stay visible. Destinations are
              reported and scored, and normally guesswork.
            </p>
          </Card>
          <Card>
            <p className="text-[15px] font-semibold text-ink">A tutor view</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Every learner's certificates and schedules of test results in one place. Mark real
              records instead of collecting paper.
            </p>
          </Card>
          <Card>
            <p className="text-[15px] font-semibold text-ink">No budget line, no procurement</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Free for the department and every learner. Nothing to sign off, because nothing to
              pay.
            </p>
          </Card>
        </div>
      </Section>

      <Section>
        <SectionHead
          eyebrow="What learners get"
          title="They leave with more than a certificate."
          lede="Qualify inside TradePals and the certificates, templates and first customers are already there on day one of trading."
        />
      </Section>


      {/* Anchored so the Solutions menu can point at universities and schools
          directly. Both are real audiences with different asks, but not yet enough
          different content to justify their own routes. */}
      <Section id="universities">
        <SectionHead
          eyebrow="Universities"
          title="Building services and electrical engineering departments."
          lede="Same offer as an FE college. Useful where a course covers installation and inspection, and students head for contracting rather than design."
        />
        {/* Both anchored sections carry their own next step. The 30 July link audit
            recorded them as reachable but thin — a named menu item that lands on a
            heading and a paragraph with nothing to do is a dead end with a 200. */}
        <div className="mt-7">
          <DepartmentCta subject="TradePals for our university department" />
        </div>
      </Section>

      <Section id="schools">
        <SectionHead
          eyebrow="Schools & sixth forms"
          title="Showing what the trade actually looks like."
          lede="We walk a group through a real certificate, explain the funded routes into the trade, and name employers taking apprentices. Free, and we do not sell to students."
        />
        <div className="mt-7">
          <DepartmentCta subject="TradePals for our school or sixth form" />
        </div>
      </Section>

      <Section rhythm="loose">
        <div className="rounded-2xl border border-line bg-paper px-8 py-12 text-center sm:px-12">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
            Twenty minutes with your electrical team.
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-muted">
            We will show a tutor how a learner fills an EICR, and leave you the accounts whether you
            adopt it or not.
          </p>
          <a
            href={`mailto:${COMPANY.contactEmail}?subject=${encodeURIComponent("TradePals for our electrical department")}`}
            className="mt-7 inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
          >
            {COMPANY.contactEmail}
          </a>
        </div>
      </Section>
    </main>
  );
}

/** The one utility CTA the anchored sections share. Onyx is the primary fill
 *  (CLAUDE.md #13); blue is money-only and there is no money on this page. */
function DepartmentCta({ subject }: { subject: string }) {
  return (
    <a
      href={`mailto:${COMPANY.contactEmail}?subject=${encodeURIComponent(subject)}`}
      className="inline-flex items-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
    >
      Book 20 minutes
    </a>
  );
}
