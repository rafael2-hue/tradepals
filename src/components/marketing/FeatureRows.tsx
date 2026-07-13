import type { ReactNode } from "react";
import Section from "./Section";
import { CertificateIllo, QuoteToPaid, TeamVoice } from "./illustrations";
import { APP_SIGNUP_URL } from "@/lib/links";

/**
 * WEB-315 feature rows — alternating illustration ↔ copy. Three rows covering
 * the ticket's four beats (team/roles + voice-first share the TeamVoice
 * illustration, as WEB-314 specced them as one piece).
 */

const ROWS: {
  title: string;
  body: string;
  linkLabel: string;
  art: ReactNode;
}[] = [
  {
    title: "Quote it, invoice it, get paid",
    body: "A voice note becomes a priced quote your customer approves online. One tap turns it into the invoice with a pay link, and the money lands in your account.",
    linkLabel: "Start quoting",
    art: <QuoteToPaid />,
  },
  {
    title: "Certificates without the Sunday admin",
    body: "EICR, EIC and Minor Works from the same job record. Test results flow straight into a BS 7671 certificate you can send as a PDF from site.",
    linkLabel: "Certify a job",
    art: <CertificateIllo />,
  },
  {
    title: "Your team and your network",
    body: "Assign jobs to your team, pass a lead to a mate when your book is full, and drive it all by voice. One job record, everyone on the same page.",
    linkLabel: "Bring your team",
    art: <TeamVoice />,
  },
];

export default function FeatureRows() {
  return (
    <Section id="features">
      <div className="max-w-2xl">
        <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-faint">
          The workflow
        </p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          From voice note to money in the bank
        </h2>
      </div>

      <div className="mt-14 flex flex-col gap-20 sm:gap-24">
        {ROWS.map((row, i) => (
          <div
            key={row.title}
            className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16"
          >
            <div className={i % 2 === 1 ? "lg:order-2" : undefined}>{row.art}</div>
            <div className={i % 2 === 1 ? "lg:order-1" : undefined}>
              <h3 className="text-2xl font-semibold tracking-tight text-ink">
                {row.title}
              </h3>
              <p className="mt-4 max-w-md text-[16px] leading-relaxed text-muted">
                {row.body}
              </p>
              <a
                href={APP_SIGNUP_URL}
                className="mt-5 inline-block text-[15px] font-medium text-ink underline decoration-line underline-offset-4 transition-colors hover:decoration-ink"
              >
                {row.linkLabel} →
              </a>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
