"use client";

import { useState } from "react";

const faqs = [
  {
    question: "Who is TradePals for?",
    answer:
      "TradePals is built for UK electricians, plumbers, gas engineers, and HVAC installers — sole traders and small firms with up to 15+ engineers. If you spend your days on-site and your evenings doing admin, it's for you.",
  },
  {
    question: "How does the AI receptionist work?",
    answer:
      "When you can't answer, TradePals's AI picks up. It understands trade language (\"my boiler's making a banging noise\"), collects details, checks your calendar, and books provisional appointments. Works on calls, WhatsApp, SMS, Facebook, Instagram, and your website — all under 60 seconds.",
  },
  {
    question: "How does AI quoting work?",
    answer:
      "Take photos on-site and record a voice note. TradePals generates a fully itemised quote: labour, materials (with live trade prices from Screwfix, CEF, Wolseley etc.), compliance fees, waste, VAT, and your margin. Customer gets a branded PDF and accepts with one tap.",
  },
  {
    question: "Which certificates can it generate?",
    answer:
      "Electrical: EIC, MEIWC, EICR (BS 7671 18th Edition compliant). Gas: Gas Safety Record, Benchmark Checklist. Renewables: MCS Certificate. Plus unvented hot water, OFTEC, and FGAS. All pre-populated from job data — no double entry.",
  },
  {
    question: "Does it work offline?",
    answer:
      "Yes. Job notes, photos, checklists, test results, and time tracking all work without signal. Syncs when you're back online. Essential for basements, new builds, and rural sites.",
  },
  {
    question: "Is there a free trial?",
    answer:
      "14 days, no card required. TradePals pays for itself in week one — one recovered lead or one evening saved covers the monthly cost.",
  },
  {
    question: "When is TradePals launching?",
    answer:
      "We're in development now. Join the waitlist for early access and a founding member discount.",
  },
];

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="py-24">
      <div className="max-w-[800px] mx-auto px-5 sm:px-6">
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl font-bold text-charcoal-900 tracking-tight">
            Frequently asked questions
          </h2>
        </div>

        <div className="divide-y divide-charcoal-200">
          {faqs.map((faq, i) => (
            <div key={i}>
              <button
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                className="w-full flex items-center justify-between py-5 text-left group"
              >
                <span className="text-[15px] font-semibold text-charcoal-900 pr-8 group-hover:text-brand-600 transition-colors">
                  {faq.question}
                </span>
                <svg
                  className={`w-5 h-5 text-charcoal-400 shrink-0 transition-transform duration-200 ${
                    openIndex === i ? "rotate-180" : ""
                  }`}
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                  />
                </svg>
              </button>
              {openIndex === i && (
                <div className="pb-5">
                  <p className="text-[15px] text-charcoal-500 leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
