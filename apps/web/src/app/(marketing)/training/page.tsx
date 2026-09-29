import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card from "@/components/marketing/Card";
import StatPanel from "@/components/marketing/StatPanel";
import FundingForm from "@/components/marketing/FundingForm";
import { SCHEMES, SCHEME_ORDER, FUNDING_CHECKED } from "@/lib/training";
import { APP_SIGNUP_URL } from "@/lib/links";

export const metadata: Metadata = {
  title: "Electrician courses & funding | TradePals",
  description:
    "Find out which government funding pays for your electrician training. Free Courses for Jobs, funded apprenticeships, Skills Bootcamps. One form, we match you to a provider.",
};

/**
 * /training (docs/copy/training.md) — the affiliate engine. A visitor answers six
 * questions, learns which government scheme pays for their qualification, and the lead
 * goes to a training provider tagged with our ref code.
 *
 * This is the only marketing page that earns cash directly, so it stays honest: the
 * loan route is labelled as a loan, every caveat is shown next to the offer, and the
 * consent line names exactly who gets the answers.
 */
export default async function TrainingPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;

  return (
    <main className="flex-1">
      {/* 1 · Hero */}
      <Section rhythm="tight">
        <div className="max-w-3xl">
          <SectionHead
            as="h1"
            eyebrow="Training & funding"
            title="Most people pay for electrician training they could have got funded."
            lede="Four government schemes pay for electrical training. Answer six questions and we will tell you which one is yours."
          />
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#find"
              className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Find my funded route
            </a>
            <Link
              href="/training/funding"
              className="inline-flex items-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
            >
              See the four routes
            </Link>
          </div>
        </div>
      </Section>

      {/* 2 · The routes */}
      <Section id="routes">
        <SectionHead
          eyebrow="The routes"
          title="Four ways the training gets paid for."
          lede={`Checked ${FUNDING_CHECKED}. Rules change each academic year, so we re-check and show the date.`}
        />
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {SCHEME_ORDER.filter((id) => SCHEMES[id].isGrant).map((id) => {
            const s = SCHEMES[id];
            return (
              <Card key={id}>
                <p className="text-[15px] font-semibold text-ink">{s.name}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-faint">{s.who}</p>
                <p className="mt-3 text-[14px] leading-relaxed text-ink">{s.pays}</p>
                <p className="mt-2 text-[13px] leading-relaxed text-muted">{s.caveat}</p>
                <a
                  href={s.source.href}
                  className="mt-3 inline-block text-[12.5px] font-medium text-muted underline decoration-line underline-offset-2 hover:text-ink"
                >
                  {s.source.label}
                </a>
              </Card>
            );
          })}
        </div>
        <p className="mt-5 text-[13px] leading-relaxed text-muted">
          Advanced Learner Loans defer the fee, they do not remove it. We list that route last, on
          the funding page.
        </p>
      </Section>


      {/* 2b · Which learner are you — the four routes in. Each card id is a live menu
          destination (nav-data.ts links /training#school-leavers, #apprentices,
          #college-learners, #career-changers), and verify:marketing fails an anchor
          holding under 120 characters. Do not remove an id, and do not trim a card to
          a bare heading. */}
      <Section id="learners">
        <SectionHead
          eyebrow="Which one are you"
          title="Four ways in, and they do not qualify for the same money."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {LEARNERS.map((l) => (
            <Card key={l.id} id={l.id}>
              <p className="text-[15px] font-semibold text-ink">{l.title}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-faint">{l.who}</p>
              <p className="mt-3 text-[14px] leading-relaxed text-ink">{l.route}</p>
              {l.note ? (
                <p className="mt-2 text-[13px] leading-relaxed text-muted">{l.note}</p>
              ) : null}
            </Card>
          ))}
        </div>
      </Section>

      {/* 3 · The form */}
      <Section id="find">
        <SectionHead
          align="center"
          eyebrow="Six questions"
          title="Find out what you qualify for."
          lede="Every question decides a scheme. We ask for nothing else."
        />
        <div className="mt-10">
          <FundingForm refCode={ref} />
        </div>
      </Section>

      {/* 4 · Employers */}
      <Section id="employers">
        <StatPanel
          headline="Thinking about taking on an apprentice?"
          lead={{
            figure: "£0",
            label:
              "what an apprentice aged 16–24 costs a non-levy employer in training, for new starts from 1 August 2026",
            source: {
              label: "GOV.UK",
              href: "https://www.gov.uk/government/publications/apprenticeship-funding/apprenticeship-funding",
            },
          }}
          note={
            <>
              We place apprentices with electrical firms. They do their certificates in TradePals, so
              you get the finished PDFs.{" "}
              <Link href="/support" className="font-medium underline underline-offset-2">
                Take on an apprentice
              </Link>
              .
            </>
          }
        />
      </Section>

      {/* 5 · Colleges */}
      <Section id="colleges">
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <SectionHead
            eyebrow="For colleges"
            title="Teaching the 2365? Your department can use it free."
            lede="Certificates in the published BS 7671 layouts, nine calculators, and a tutor view of every learner's work."
          />
          <div className="lg:pt-2">
            <Link
              href="/colleges"
              className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              For colleges
            </Link>
          </div>
        </div>
      </Section>

      {/* 6 · FAQ */}
      <Section id="faq">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <SectionHead eyebrow="FAQ" title="Questions, answered." />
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
            If you are already qualified, start using it today.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-muted">
            TradePals is free to use. You pay 3.9% only when an invoice is paid through the app.
          </p>
          <Link
            href={APP_SIGNUP_URL}
            className="mt-7 inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
          >
            Get started free
          </Link>
        </div>
      </Section>
    </main>
  );
}

/** `note` carries the caveat where there is one, so it is optional. Every card must
 *  still render over 120 characters — see the anchor rule above. */
const LEARNERS: {
  id: string;
  title: string;
  who: string;
  route: string;
  note?: string;
}[] = [
  {
    id: "school-leavers",
    title: "School leaver",
    who: "16–18, leaving school or sixth form",
    route: "A funded apprenticeship pays the training and you earn while you learn.",
    note: "You need an employer first. We help with that.",
  },
  {
    id: "apprentices",
    title: "Apprentice",
    who: "Already working for a firm and studying",
    route: "From 1 August 2026 a non-levy employer pays nothing for an apprentice aged 16–24.",
    note: "Free TradePals account. Do your certificates on it.",
  },
  {
    id: "college-learners",
    title: "College learner",
    who: "Studying the 2365 at an FE college",
    route: "First full Level 3 and aged 19–23? Tuition is free. Under 19 it is funded as part of your education.",
  },
  {
    id: "career-changers",
    title: "Career changer",
    who: "24 or over, retraining",
    route: "Free Courses for Jobs covers a full Level 3 if you earn under £25,750 and do not already hold one.",
    note: "Otherwise a Skills Bootcamp or an Advanced Learner Loan.",
  },
];

/** The loan answer and the "you might not qualify" answer are load-bearing — they are
 *  why this page is trusted. Cut marketing prose before either of them. */
const FAQS = [
  {
    q: "Is this actually free?",
    a: "Four of the five routes are grants and cost you nothing. The fifth is a loan, and we label it as one.",
  },
  {
    q: "Do you charge me anything?",
    a: "No. Training providers pay us for the introduction. We never sell your details.",
  },
  {
    q: "What if I don't qualify for anything?",
    a: "We say so plainly and show you what the course costs.",
  },
  {
    q: "How long does it take?",
    a: "Level 2 and Level 3 together take 18 months to 3 years.",
  },
];
