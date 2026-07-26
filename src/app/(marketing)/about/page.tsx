import type { Metadata } from "next";
import Link from "next/link";
import { APP_SIGNUP_URL } from "@/lib/links";

export const metadata: Metadata = {
  title: "About us | TradePals",
  description:
    "TradePals is one live record for the whole job: enquiry, quote, work on site, certificate, invoice and payment. Built in the UK to BS 7671.",
};

/**
 * About us (WEB-325, mock 08) — story paragraphs, four value cards, "The road
 * ahead" vertical timeline (dotted lead-in stub, grey dots + rail) and the
 * closing outro + CTA row. Copy verbatim from the mock.
 */
const VALUES = [
  {
    t: "Built to BS 7671",
    d: "Certificates, testing and calculators grounded in the 18th Edition.",
  },
  {
    t: "One live record",
    d: "Office and site on the same job, synced in about a second.",
  },
  {
    t: "Whole team included",
    d: "Roles and permissions on every plan, even the free one.",
  },
  {
    t: "Payments by Stripe",
    d: "Card payment on every invoice, money released to your bank.",
  },
];

const ROAD = [
  {
    title: "One live record",
    when: "Live now",
    p: "Quote, certificate, invoice and payment on one job record. Drive it by voice, or snap a photo of the board and let AI draft the C1, C2, C3 and FI defect codes onto the certificate. The office runs on the web, the field runs on the phone, and the whole team works on the same job at the same second.",
  },
  {
    title: "Parts and 50+ integrations",
    when: "Next",
    p: "Speak your materials and we compare prices across wholesalers like CEF and Screwfix, order the parts and drop the cost onto the job. Plus the tools electricians already use every day — accounting, calendars and more — plugged straight in, so the job record talks to the rest of the business on its own.",
  },
  {
    title: "Paperwork by voice, anywhere",
    when: "In the works",
    p: "We are making the software fluid, so the right action is never more than a sentence away. A smart watch companion is in the works: speak to your watch or phone on the tools and the certificate, the test schedule or whatever the job needs documenting writes itself in the background.",
  },
  {
    title: "Partnered with the industry",
    when: "The goal",
    p: "We are seeking to partner with the governing bodies, so the industry always has software that keeps up with technology, stays simple to use and never breaks the bank.",
  },
];

export default function AboutPage() {
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-[1040px] px-6 pb-[70px] pt-[38px]">
        <p className="pb-2.5 text-[12.5px] font-semibold text-faint">About us</p>
        <h1 className="pb-2.5 text-[31px] font-bold tracking-tight text-ink">
          Run the job, not the office.
        </h1>
        <p className="max-w-[760px] py-3 text-[14.5px] leading-[1.7] text-ink">
          Every electrician we know does two jobs. The one they trained for, and the one that
          starts after the van is parked: quotes to write, invoices to chase, certificates to
          fill in, next week to schedule. The second job eats the evenings.
        </p>
        <p className="max-w-[760px] py-3 text-[14.5px] leading-[1.7] text-ink">
          <span className="font-semibold">TradePals is one live record for the whole job</span>:
          from the first enquiry, through the quote, the work on site, the certificate, the
          invoice and the payment. The office runs on the web, the field runs on the phone, and
          the whole team sees the same job at the same second.
        </p>
        <p className="max-w-[760px] py-3 text-[14.5px] leading-[1.7] text-ink">
          We build it in the UK, around the standards you actually work to. Not software with a
          trade skin on it. A work tool.
        </p>

        <div className="grid gap-3 pb-2 pt-[22px] sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map((v) => (
            <div key={v.t} className="rounded-[14px] border border-line p-4">
              <p className="pb-1 text-[13px] font-semibold text-ink">{v.t}</p>
              <p className="text-[12.5px] leading-normal text-muted">{v.d}</p>
            </div>
          ))}
        </div>

        {/* The network — Pass and Earn, a live differentiator surfaced from the
            Support page onto About (WEB-482). */}
        <div className="mt-[22px] rounded-[16px] border border-line bg-canvas p-6">
          <p className="pb-1.5 text-[12.5px] font-semibold text-faint">The network</p>
          <p className="pb-2 text-[19px] font-semibold tracking-tight text-ink">
            Pass a lead, earn on it.
          </p>
          <p className="max-w-[720px] text-[14px] leading-[1.7] text-muted">
            Fully booked, or a job outside your patch? Pass it to another firm on the TradePals
            network and earn a commission when the customer pays. Work you would have turned
            away still puts money in the bank.
          </p>
        </div>

        <section className="pt-[38px]">
          <h2 className="pb-1 text-[12.5px] font-semibold text-faint">The road ahead</h2>
          <p className="pb-1 text-[19px] font-semibold tracking-tight text-ink">
            Where this is going.
          </p>
          <p className="max-w-[740px] text-[15px] leading-relaxed text-muted">
            The timeline of the software, from what is live today to where we are taking it.
          </p>

          <div className="mt-5">
            {/* Dotted lead-in stub */}
            <div className="ml-[5px] h-6 border-l-2 border-dotted border-[#c9c9cf]" />
            {ROAD.map((item, i) => (
              <div key={item.title} className="relative pb-[26px] pl-7">
                {i < ROAD.length - 1 ? (
                  <span className="absolute -bottom-1 left-[5px] top-3.5 w-0.5 bg-line" />
                ) : null}
                <span className="absolute left-0 top-[3px] h-3 w-3 rounded-full border-2 border-[#c9c9cf] bg-paper" />
                <p className="text-sm font-semibold text-ink">
                  {item.title}
                  <span className="ml-2 text-xs font-medium text-faint">{item.when}</span>
                </p>
                <p className="max-w-[760px] pt-1 text-[13.5px] leading-[1.65] text-muted">
                  {item.p}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-1.5 max-w-[780px] text-[14.5px] leading-[1.7] text-ink">
            Where this ends up is simple. TradePals becomes the industry&apos;s standard
            software: the place where the trade&apos;s work is recorded, certified and paid,
            connected to the suppliers and accountants it already runs on, and recognised by
            the bodies that set its standards. In the field it fades into the background. Work
            gets spoken, documented and paid without anyone sitting down to do admin. Every
            release closes the gap between doing the work and having it on record, and the
            price stays low enough that no firm is ever priced out of working this way.
          </p>
        </section>

        <div className="flex items-center gap-3 pt-[26px]">
          <Link
            href={APP_SIGNUP_URL}
            className="rounded-[9px] bg-ink px-[15px] py-2 text-[13px] font-semibold text-paper"
          >
            Get started free
          </Link>
          <Link
            href="/demo"
            className="inline-flex items-center whitespace-nowrap rounded-full border border-line bg-paper px-[15px] py-2 text-[13px] font-medium text-muted shadow-button hover:text-ink"
          >
            Try the live demo →
          </Link>
        </div>
      </div>
    </main>
  );
}
