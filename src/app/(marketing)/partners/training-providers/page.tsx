import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card from "@/components/marketing/Card";
import StatPanel from "@/components/marketing/StatPanel";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = {
  title: "For training providers | TradePals",
  description:
    "Funded, pre-qualified students sent to your centre. Your first enrolment is free, and your learners get TradePals free either way.",
};

/**
 * /partners/training-providers — the page a provider is sent to after a cold call
 * or email, so the offer can be read rather than re-explained.
 *
 * Load-bearing, do not remove: the funding conditions in WHAT_WE_ASK (age band,
 * the £25,750 threshold, prior Level 3, region), the Advanced Learner Loan caveat,
 * and the "none yet" answer. The honest gap is why a provider believes the rest.
 */

const OFFER = [
  {
    t: "You pay nothing until a student enrols",
    d: "No retainer, no setup fee, no minimum, no exclusivity.",
  },
  {
    t: "Your first enrolment is free",
    d: "You judge the leads before a penny changes hands.",
  },
  {
    t: "Your learners get TradePals free either way",
    d: "Certificates built to the published BS 7671 layouts, calculators, and a tutor view of every learner's work.",
  },
  {
    t: "We qualify the funding first",
    d: "Each lead arrives tagged with the scheme that applies to them.",
  },
  {
    t: "Listed as a partner provider",
    d: "Named on tradepals.co with a link to your site.",
  },
  {
    t: "Cancel whenever",
    d: "No contract, no notice period.",
  },
];

/** The funding rules. Protected content: keep every condition. */
const WHAT_WE_ASK = [
  "Age band. Gates the apprenticeship and the free first Level 3",
  "Whether they earn under £25,750. Gates Free Courses for Jobs",
  "Whether they already hold a Level 3. Gates both of the above",
  "Postcode. Gates regional Skills Bootcamps, and finds you",
];

const FAQS = [
  {
    q: "How many students have you sent so far?",
    a: "None yet. You would be among the first. That is why the first enrolment is free.",
  },
  {
    q: "Do you send the same lead to several providers?",
    a: "No. One lead goes to one provider, matched on region and scheme.",
  },
  {
    q: "What do you get out of the free software?",
    a: "Learners tend to keep using TradePals once they start trading. We charge 3.9% when an invoice is paid through the app.",
  },
  {
    q: "Do you charge the student anything?",
    a: "Never. And we tell them honestly when nothing funds their route.",
  },
];

export default function TrainingProvidersPage() {
  return (
    <main className="flex-1">
      <Section rhythm="tight">
        <div className="max-w-3xl">
          <SectionHead
            as="h1"
            eyebrow="For training providers"
            title="Funded students, sent to you, paid for on enrolment."
            lede="We check which government scheme funds someone's electrical training. If they qualify for a course you run, we send them."
          />
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href={`mailto:${COMPANY.contactEmail}?subject=${encodeURIComponent("TradePals referral partnership")}`}
              className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Start sending us students
            </a>
            <Link
              href="/training"
              className="inline-flex items-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
            >
              See the checker
            </Link>
          </div>
        </div>
      </Section>

      <Section id="offer">
        <SectionHead eyebrow="The offer" title="There is no version of this where you lose money." />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {OFFER.map((o) => (
            <Card key={o.t}>
              <p className="text-[15px] font-semibold text-ink">{o.t}</p>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">{o.d}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section id="cost">
        <StatPanel
          headline="Here is the whole cost, in one number."
          lead={{
            figure: "£250",
            label: "per student who enrols, after your first one. Nothing per lead, nothing monthly.",
          }}
          note="If nobody enrols, you never receive an invoice."
        />
      </Section>

      <Section id="why-qualified">
        <SectionHead
          eyebrow="Why these leads are different"
          title="The expensive part of admissions is finding out who is fundable."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Card>
            <p className="text-[15px] font-semibold text-ink">What we ask them</p>
            <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-muted">
              {WHAT_WE_ASK.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </Card>
          <Card>
            <p className="text-[15px] font-semibold text-ink">What you receive</p>
            <p className="mt-3 text-[14px] leading-relaxed text-muted">
              Their contact details, their answers, and the funding route those answers point to.
            </p>
            <p className="mt-3 text-[14px] leading-relaxed text-muted">
              We are straight with them that the Advanced Learner Loan is a loan, not a grant. So
              nobody arrives with the wrong expectation.
            </p>
          </Card>
        </div>
      </Section>

      <Section id="faq">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <SectionHead eyebrow="Questions" title="The ones you are about to ask." />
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

      <Section rhythm="loose">
        <div className="rounded-2xl border border-line bg-paper px-8 py-12 text-center sm:px-12">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
            One email and you are on the list.
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-muted">
            Tell us which qualifications you run and which regions you cover.
          </p>
          <a
            href={`mailto:${COMPANY.contactEmail}?subject=${encodeURIComponent("TradePals referral partnership")}`}
            className="mt-7 inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
          >
            {COMPANY.contactEmail}
          </a>
        </div>
      </Section>
    </main>
  );
}
