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
    "Funded, pre-qualified students sent to your centre. You pay nothing until one enrols, the first enrolment is free, and your learners get TradePals free either way.",
};

/**
 * /partners/training-providers — the page a provider is sent to after a cold call
 * or email, so the offer can be read rather than re-explained.
 *
 * Written to be answerable in one sitting: what we send, what it costs, what we ask
 * for, and the objections a provider will actually raise (including "how many have
 * you sent so far", which is answered honestly rather than dodged).
 */

const OFFER = [
  {
    t: "You pay nothing until a student enrols",
    d: "No retainer, no setup fee, no minimum and no exclusivity. If we never send anyone who enrols, this costs you nothing at all.",
  },
  {
    t: "Your first enrolment is free",
    d: "The first student who enrols through us costs you nothing. You see whether the leads are any good before a penny changes hands.",
  },
  {
    t: "Your learners get TradePals free — signed up or not",
    d: "Certificates built to the published BS 7671 layouts, nine calculators and a tutor view of every learner's certificates. Free for your department whether or not you take the referral deal.",
  },
  {
    t: "We qualify the funding before the lead reaches you",
    d: "Age band, income band, prior Level 3 and region, checked up front, so the lead arrives tagged with which scheme applies to them.",
  },
  {
    t: "Listed as a partner provider",
    d: "Named on tradepals.co with a link to your site, on the page people land on when they search for funded electrical training.",
  },
  {
    t: "Cancel whenever, no contract",
    d: "One page, no lock-in, no notice period. Tell us to stop and we stop.",
  },
];

const FAQS = [
  {
    q: "How many students have you sent so far?",
    a: "None yet — you would be among the first. That is exactly why the first enrolment is free and why there is nothing to pay up front. We are asking you to take a channel that cannot cost you anything, not to take our word for its volume.",
  },
  {
    q: "What does a lead actually look like?",
    a: "Name, email, postcode, age band, whether they earn under £25,750, and whether they already hold a Level 3 — plus which funding route those answers point to. It reaches you the moment they submit.",
  },
  {
    q: "Do you send the same lead to several providers?",
    a: "No. One lead goes to one provider, matched on region and on the scheme they qualify for.",
  },
  {
    q: "When do we pay?",
    a: "When a student you received from us actually enrols. We invoice £250 per enrolment, after the first one. Not per lead, not per enquiry.",
  },
  {
    q: "What do you get out of the free software?",
    a: "Learners who qualify while using TradePals tend to keep using it when they start trading, and we charge a fee on invoices paid through the app. That is our business model, so a student who never issues an invoice costs us nothing and we would rather they learned on it.",
  },
  {
    q: "Do you charge the student anything?",
    a: "Never. We do not take money from learners, and we tell them honestly when the answer is that nothing funds their route.",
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
            lede="We run a funding checker for people who want to become electricians. They answer six questions, we work out which government scheme pays for their training, and when someone qualifies for a route you run, we send them to you."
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
        <SectionHead
          eyebrow="The offer"
          title="There is no version of this where you lose money."
          lede="Every line below is designed so the downside is zero. That is deliberate — you have not heard of us, and we would rather remove the risk than argue about it."
        />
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
            label: "per student who enrols, after your first one. Nothing per lead, nothing per enquiry, nothing monthly.",
          }}
          note={
            <>
              Invoiced when the student actually starts. If nobody enrols, you never receive an
              invoice.
            </>
          }
        />
      </Section>

      <Section id="why-qualified">
        <div className="max-w-3xl">
          <SectionHead
            eyebrow="Why these leads are different"
            title="The expensive part of admissions is finding out who is fundable."
            lede="Someone rings up wanting to be an electrician. Three conversations later it turns out they already hold a Level 3, or they earn over the threshold, and nothing pays for it. That time is gone and you never get it back."
          />
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Card>
            <p className="text-[15px] font-semibold text-ink">What we ask them</p>
            <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-muted">
              <li>Age band — gates the apprenticeship and the free first Level 3</li>
              <li>Whether they earn under £25,750 — gates Free Courses for Jobs</li>
              <li>Whether they already hold a Level 3 — gates both of the above</li>
              <li>Postcode — gates regional Skills Bootcamps, and finds you</li>
            </ul>
          </Card>
          <Card>
            <p className="text-[15px] font-semibold text-ink">What you receive</p>
            <p className="mt-3 text-[14px] leading-relaxed text-muted">
              Their contact details, their answers, and the funding route those answers point to.
              You are picking up a conversation that has already been qualified, not starting one.
            </p>
            <p className="mt-3 text-[14px] leading-relaxed text-muted">
              We are also straight with them about the Advanced Learner Loan being a loan rather
              than a grant, so nobody arrives at your door with the wrong expectation.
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
            Tell us which qualifications you run and which regions you cover. There is nothing to
            sign and nothing to pay.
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
