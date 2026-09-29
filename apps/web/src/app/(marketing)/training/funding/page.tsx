import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card from "@/components/marketing/Card";
import { SCHEMES, SCHEME_ORDER, FUNDING_CHECKED } from "@/lib/training";

export const metadata: Metadata = {
  title: "Who pays for electrician training in the UK | TradePals",
  description:
    "The four government routes that fund electrical qualifications, who qualifies for each, and what they do not cover. Checked against GOV.UK, with dates.",
};

/**
 * /training/funding (docs/copy/training.md) — the reference page.
 *
 * Exists because every training provider's site buries this behind a phone number.
 * Written to be the most complete honest answer on the open web: what each scheme
 * covers, who qualifies, and — the part nobody else publishes — what it does NOT
 * cover. Sourced from `lib/training.ts` so the rules can never drift from the matcher.
 */
export default function FundingPage() {
  return (
    <main className="flex-1">
      <Section rhythm="tight">
        <div className="max-w-3xl">
          <SectionHead
            as="h1"
            eyebrow="Funding"
            title="Who pays for electrician training in the UK."
            lede={
              <>
                Four government routes fund electrical qualifications, plus one loan that defers the
                cost rather than removing it. Below is who qualifies for each, what it covers and
                what it does not. Checked {FUNDING_CHECKED} — rules change at the start of the
                academic year on 1 August.
              </>
            }
          />
          <Link
            href="/training#find"
            className="mt-8 inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
          >
            Find my funded route
          </Link>
        </div>
      </Section>

      <Section>
        <div className="grid gap-4">
          {SCHEME_ORDER.map((id) => {
            const s = SCHEMES[id];
            return (
              <Card key={id} pad="roomy" id={id}>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="text-[19px] font-semibold tracking-[-0.01em] text-ink">{s.name}</h2>
                  {!s.isGrant ? (
                    <span className="rounded-md bg-canvas px-2 py-0.5 text-[11.5px] font-medium text-faint">
                      a loan, not a grant
                    </span>
                  ) : null}
                </div>

                <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-3">
                  <div>
                    <dt className="text-[12px] font-semibold uppercase tracking-wide text-faint">
                      Who qualifies
                    </dt>
                    <dd className="mt-1.5 text-[14px] leading-relaxed text-ink">{s.who}</dd>
                  </div>
                  <div>
                    <dt className="text-[12px] font-semibold uppercase tracking-wide text-faint">
                      What it pays
                    </dt>
                    <dd className="mt-1.5 text-[14px] leading-relaxed text-ink">{s.pays}</dd>
                  </div>
                  <div>
                    <dt className="text-[12px] font-semibold uppercase tracking-wide text-faint">
                      What it does not cover
                    </dt>
                    <dd className="mt-1.5 text-[14px] leading-relaxed text-muted">{s.caveat}</dd>
                  </div>
                </dl>

                <a
                  href={s.source.href}
                  className="mt-5 inline-block text-[13px] font-medium text-muted underline decoration-line underline-offset-2 hover:text-ink"
                >
                  {s.source.label} · checked {FUNDING_CHECKED}
                </a>
              </Card>
            );
          })}
        </div>
      </Section>

      <Section rhythm="loose">
        <div className="rounded-2xl border border-line bg-paper px-8 py-12 text-center sm:px-12">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
            Six questions will tell you which one is yours.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-muted">
            We will tell you honestly, including when the answer is that nothing funds your route.
          </p>
          <Link
            href="/training#find"
            className="mt-7 inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
          >
            Find my funded route
          </Link>
        </div>
      </Section>
    </main>
  );
}
