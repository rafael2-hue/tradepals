"use client";

import { useState } from "react";

const faqs = [
  {
    question: "Who is SitePilot for?",
    answer:
      "SitePilot is built specifically for UK electricians, plumbers, gas engineers, and HVAC installers — both sole traders and small firms with up to 15+ engineers. If you spend your days on-site and your evenings doing admin, SitePilot is for you.",
  },
  {
    question: "How does the AI receptionist work?",
    answer:
      "When you can't answer a call, SitePilot's AI picks up. It understands trade-specific language (\"my boiler's making a banging noise\", \"I need more sockets in my kitchen\"), collects the customer's details, checks your calendar, and books a provisional appointment. You get a structured summary of every call. It also handles WhatsApp, SMS, Facebook, Instagram, and website enquiries — all with under 60 seconds response time.",
  },
  {
    question: "How does the AI quoting work?",
    answer:
      "Take photos on-site and record a voice note describing the job. SitePilot generates a fully itemised quote: labour (based on job type and complexity), materials (with live trade prices from suppliers like Screwfix, CEF, and Wolseley), compliance fees, waste disposal, VAT, and your configured margin. The customer gets a professional branded PDF and accepts with one tap.",
  },
  {
    question: "Which certificates can SitePilot generate?",
    answer:
      "Electrical: EIC, MEIWC, EICR (BS 7671 18th Edition Amendment 2 compliant). Gas: Gas Safety Record (CP12), Benchmark Commissioning Checklist. Renewables: MCS Installation Certificate. Plus unvented hot water, OFTEC, and FGAS certificates. All pre-populated from your job data and test results — no double entry.",
  },
  {
    question: "Does it work offline?",
    answer:
      "Yes. Core features work without signal: job notes, photos, checklists, test result entry, and time tracking. Everything syncs automatically when you get signal back. We know that basements, new builds, and rural properties often have no signal — this isn't optional, it's essential.",
  },
  {
    question: "Can I use it if I'm not VAT registered?",
    answer:
      "Absolutely. SitePilot adapts to your VAT status. If you're not VAT registered, quotes and invoices are generated without VAT. If you are, it's applied correctly. CIS deductions are handled too, if applicable.",
  },
  {
    question: "What about data security and GDPR?",
    answer:
      "All customer data is encrypted at rest and in transit. We're fully GDPR-compliant with proper data retention policies, right to deletion, and data export. Customer photos and property data are handled with appropriate security. For firms, role-based access means apprentices see different things than the office manager.",
  },
  {
    question: "Is there a free trial?",
    answer:
      "Yes — 14 days, no card required. We're confident SitePilot will pay for itself in the first week. One missed lead recovered or one evening saved on quoting covers the monthly cost.",
  },
  {
    question: "When is SitePilot launching?",
    answer:
      "We're in development now. Join the waitlist to get early access and help shape the product. Waitlist members get priority access and a founding member discount.",
  },
];

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="py-20">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <div className="text-sm font-semibold text-brand-600 uppercase tracking-wide mb-3">
            FAQ
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">
            Common questions
          </h2>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, i) => (
            <div
              key={i}
              className="border border-slate-200 rounded-xl overflow-hidden"
            >
              <button
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-slate-50 transition-colors"
              >
                <span className="text-sm font-semibold text-slate-900 pr-4">
                  {faq.question}
                </span>
                <svg
                  className={`w-5 h-5 text-slate-400 shrink-0 transition-transform ${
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
                <div className="px-6 pb-4">
                  <p className="text-sm text-slate-600 leading-relaxed">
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
