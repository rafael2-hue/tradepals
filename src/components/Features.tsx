"use client";

import { useState } from "react";

const sidebarItems = [
  { id: "receptionist", label: "AI Receptionist", desc: "Answer calls, texts, and enquiries automatically" },
  { id: "quoting", label: "AI Quoting", desc: "Photo + voice to professional quote in minutes" },
  { id: "scheduling", label: "Smart Scheduling", desc: "Route-optimised calendar with customer notifications" },
  { id: "payments", label: "Invoicing & Payments", desc: "Get paid the day you finish the job" },
  { id: "compliance", label: "Certificates & Compliance", desc: "EIC, EICR, Gas Safe, MCS — auto-filled" },
  { id: "crm", label: "CRM & Reminders", desc: "Turn one-off jobs into recurring revenue" },
  { id: "parts", label: "Parts & Materials", desc: "AI parts recognition and supplier ordering" },
  { id: "regulations", label: "Regulation Assistant", desc: "BS 7671, Gas Safe, Building Regs on demand" },
];

const cardSets: Record<string, { cards: { title: string; desc: string; stat?: string; statLabel?: string; gradient: string }[] }> = {
  receptionist: {
    cards: [
      {
        title: "Answers calls when you can't",
        desc: "AI understands trade enquiries in natural language. Collects name, address, job details, urgency, and books provisional appointments from your live calendar.",
        stat: "< 60s",
        statLabel: "Response time",
        gradient: "from-brand-600 to-brand-700",
      },
      {
        title: "Every channel, one inbox",
        desc: "WhatsApp, SMS, Facebook, Instagram, website forms, and Checkatrade — all enquiries land in one place with AI auto-responses on each platform.",
        stat: "90%",
        statLabel: "Fewer missed leads",
        gradient: "from-brand-500 to-accent-teal",
      },
    ],
  },
  quoting: {
    cards: [
      {
        title: "Photo it. Voice-note it. Sent.",
        desc: "Take photos on-site, record a voice note describing the job. AI generates a fully itemised quote — labour, materials with live trade prices, compliance fees, VAT.",
        stat: "3x",
        statLabel: "Faster quoting",
        gradient: "from-accent-purple to-brand-600",
      },
      {
        title: "One-tap customer acceptance",
        desc: "Professional branded PDF with your logo and accreditations. Customer accepts digitally — no printing or signing. Good/better/best tiered options available.",
        stat: "48%",
        statLabel: "Higher conversion rate",
        gradient: "from-brand-600 to-brand-800",
      },
    ],
  },
  scheduling: {
    cards: [
      {
        title: "AI plans your day",
        desc: "Route-optimised daily schedule considering job locations, durations, traffic, parts collection stops, and customer time preferences. Recalculates on the fly.",
        stat: "45 min",
        statLabel: "Saved per day on travel",
        gradient: "from-accent-teal to-brand-600",
      },
      {
        title: "Never get stood up again",
        desc: "Automated booking confirmation, day-before reminder, 'engineer on the way' with live ETA, and arrival check-in. Cancellation backfill from your waiting list.",
        stat: "70%",
        statLabel: "Fewer no-access visits",
        gradient: "from-brand-500 to-brand-700",
      },
    ],
  },
  payments: {
    cards: [
      {
        title: "Invoice sent before you leave site",
        desc: "Job marked complete — invoice auto-generated from accepted quote plus any approved variations, minus deposits. Sent by email and SMS within minutes.",
        stat: "£0",
        statLabel: "Late payment stress",
        gradient: "from-accent-green to-brand-600",
      },
      {
        title: "AI chases so you don't have to",
        desc: "Day 1 thank you, day 3 gentle reminder, day 7 firmer, day 14 overdue notice, day 30 formal pre-action letter. Pauses if customer responds.",
        stat: "50%",
        statLabel: "Faster payment collection",
        gradient: "from-brand-600 to-accent-yellow",
      },
    ],
  },
  compliance: {
    cards: [
      {
        title: "Certificates pre-filled from job data",
        desc: "EIC, MEIWC, EICR, Gas Safety Record, Benchmark Checklist, MCS Certificate — all populated from your test results and job notes. BS 7671 18th Edition compliant.",
        stat: "0",
        statLabel: "Double data entry",
        gradient: "from-brand-700 to-brand-900",
      },
      {
        title: "Auto-upload to accreditation portals",
        desc: "NICEIC, Gas Safe Register, MCS, NAPIT, ELECSA, OFTEC, FGAS — certificates uploaded automatically. Part P notifications auto-submitted.",
        stat: "100%",
        statLabel: "Compliance rate",
        gradient: "from-brand-500 to-accent-purple",
      },
    ],
  },
  crm: {
    cards: [
      {
        title: "Every customer builds a profile",
        desc: "Name, contact, address, job history, payment history, property details, certificates. Notes and tags — 'difficult access', 'dog in garden', 'elderly — be patient'.",
        stat: "£8.2k",
        statLabel: "Extra revenue per year from reminders",
        gradient: "from-accent-yellow to-accent-red",
      },
      {
        title: "Automated service reminders",
        desc: "Annual boiler service, Gas Safe renewal, EICR due dates, smoke alarm checks. Customer gets a friendly message with one-tap booking.",
        stat: "32%",
        statLabel: "Of revenue from recurring services",
        gradient: "from-brand-500 to-brand-700",
      },
    ],
  },
  parts: {
    cards: [
      {
        title: "Photograph any part, AI identifies it",
        desc: "Snap a photo of any valve, breaker, fitting, or component. AI identifies manufacturer, model, part number. Shows compatible replacements if discontinued.",
        stat: "10s",
        statLabel: "Average identification time",
        gradient: "from-accent-teal to-accent-green",
      },
      {
        title: "Live supplier pricing & ordering",
        desc: "Real-time prices from Screwfix, Toolstation, CEF, Edmundson, Rexel, City Plumbing, Wolseley. Stock, nearest branch, and one-tap ordering.",
        stat: "15%",
        statLabel: "Average material cost savings",
        gradient: "from-brand-600 to-brand-800",
      },
    ],
  },
  regulations: {
    cards: [
      {
        title: "Ask in plain English, get the clause",
        desc: "BS 7671, Building Regs Parts L/F/P/S/G, Gas Safe Technical Bulletins, MCS standards, WRAS. Every answer cites the specific regulation and table reference.",
        stat: "1,200+",
        statLabel: "Regulation clauses indexed",
        gradient: "from-brand-800 to-brand-950",
      },
      {
        title: "Cable & pipe sizing calculators",
        desc: "Input load, distance, installation method, temperature, grouping. AI calculates correct cable size per BS 7671 Appendix 4. Pipe sizing for gas, water, CH.",
        stat: "100%",
        statLabel: "Calculation accuracy",
        gradient: "from-accent-purple to-brand-700",
      },
    ],
  },
};

export default function Features() {
  const [active, setActive] = useState("receptionist");
  const currentCards = cardSets[active]?.cards || cardSets.receptionist.cards;

  return (
    <section id="features" className="py-24">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
        {/* Header — Samsara style */}
        <div className="text-center max-w-3xl mx-auto mb-4">
          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-charcoal-900 leading-tight tracking-tight">
            Connect your leads, jobs, and payments
          </h2>
          <p className="mt-4 text-[17px] text-charcoal-500 leading-relaxed">
            Make faster, more informed decisions with a platform that connects
            your customers, schedule, and finances.
          </p>
        </div>

        {/* Tabs — Samsara style */}
        <div className="flex justify-center mb-14">
          <div className="inline-flex gap-1 bg-charcoal-100 rounded-full p-1">
            <button
              className={`px-5 py-2 text-sm font-medium rounded-full transition-all ${
                true ? "bg-white text-charcoal-900 shadow-sm" : "text-charcoal-500"
              }`}
            >
              Solutions
            </button>
            <button className="px-5 py-2 text-sm font-medium rounded-full text-charcoal-400 cursor-default">
              Industries
            </button>
          </div>
        </div>

        {/* Content — Left sidebar + Right cards (Samsara layout) */}
        <div className="grid lg:grid-cols-12 gap-0">
          {/* Left sidebar navigation */}
          <div className="lg:col-span-4 lg:pr-8">
            <div className="space-y-0.5">
              {sidebarItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActive(item.id)}
                  className={`w-full text-left px-4 py-3.5 rounded-xl transition-all group ${
                    active === item.id
                      ? "bg-brand-50 border-l-[3px] border-brand-500"
                      : "hover:bg-charcoal-50 border-l-[3px] border-transparent"
                  }`}
                >
                  <p
                    className={`text-[14px] font-semibold transition-colors ${
                      active === item.id ? "text-brand-600" : "text-charcoal-800 group-hover:text-charcoal-900"
                    }`}
                  >
                    {item.label}
                  </p>
                  <p
                    className={`text-[13px] mt-0.5 transition-colors ${
                      active === item.id ? "text-brand-500/70" : "text-charcoal-400"
                    }`}
                  >
                    {item.desc}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Right — Feature cards */}
          <div className="lg:col-span-8 grid sm:grid-cols-2 gap-5 mt-8 lg:mt-0">
            {currentCards.map((card) => (
              <div
                key={card.title}
                className={`relative bg-gradient-to-br ${card.gradient} rounded-2xl overflow-hidden group hover:shadow-xl transition-all`}
              >
                {/* Decorative elements */}
                <div className="absolute -top-12 -right-12 w-48 h-48 bg-white/[0.06] rounded-full" />
                <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-white/[0.04] rounded-full" />

                <div className="relative p-7 sm:p-8 flex flex-col h-full min-h-[320px]">
                  <h4 className="text-[17px] font-bold text-white leading-snug">
                    {card.title}
                  </h4>
                  <p className="text-white/60 text-[14px] leading-relaxed mt-3 flex-1">
                    {card.desc}
                  </p>

                  {card.stat && (
                    <div className="mt-6 pt-5 border-t border-white/15">
                      <p className="text-3xl font-bold text-white">
                        {card.stat}
                      </p>
                      <p className="text-[12px] text-white/40 mt-1 font-medium">
                        {card.statLabel}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
