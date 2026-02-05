const features = [
  {
    category: "Never Miss a Lead",
    tag: "AI Receptionist",
    title: "Your AI answers calls and messages — instantly",
    description:
      "When you can't pick up, SitePilot answers. It understands trade enquiries (\"my boiler's making a banging noise\"), collects all the details, books provisional appointments, and sends you a structured summary. Works across calls, SMS, WhatsApp, Facebook, Instagram, and your website.",
    points: [
      "Responds in under 60 seconds — before they call someone else",
      "Collects name, address, job description, urgency, and photos",
      "Books appointments from your live calendar",
      "Transfers urgent calls straight to you",
    ],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
      </svg>
    ),
  },
  {
    category: "Quote in Minutes, Not Hours",
    tag: "AI Quoting",
    title: "Photo it. Voice-note it. Quote sent.",
    description:
      "Take photos on-site. Record a quick voice note. SitePilot generates a fully itemised, professional quote — labour, materials with live trade prices, compliance fees, VAT — branded with your logo and accreditations. Customer accepts with one tap.",
    points: [
      "Itemised: labour, materials, waste, compliance, contingency, VAT",
      "Live trade prices from Screwfix, Toolstation, CEF, Wolseley, and more",
      "Professional branded PDF with your accreditations",
      "One-tap digital acceptance — no printing or signing",
      "Good / better / best tiered options",
    ],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
      </svg>
    ),
  },
  {
    category: "Get Paid Faster",
    tag: "Invoicing & Payments",
    title: "Job done. Invoice sent. Money in.",
    description:
      "Mark a job complete and the invoice generates automatically from the accepted quote — plus any variations, minus the deposit. Sent by email and SMS within minutes. Card payments, bank transfer, Apple Pay, Google Pay. The AI chases late payers so you don't have to.",
    points: [
      "Auto-generated from quote + approved variations",
      "Card, bank transfer, Apple Pay, Google Pay",
      "Deposit and staged payments for big jobs",
      "Automated payment chasing — polite to firm to formal",
      "Finance options for high-value installs (boilers, rewires, heat pumps)",
    ],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
      </svg>
    ),
  },
  {
    category: "Your Calendar, Sorted",
    tag: "Smart Scheduling",
    title: "AI plans your day. You just drive.",
    description:
      "Smart calendar that syncs with Google, Apple, and Outlook. AI optimises your daily route — factoring in job locations, durations, traffic, parts collection, and customer time preferences. Automated booking confirmations, reminders, and live ETAs reduce no-access visits.",
    points: [
      "Route-optimised daily schedule",
      "Real-time traffic and job overrun adjustments",
      "Automated customer reminders (booking, day-before, on-the-way)",
      "Cancellation backfill from your waiting list",
      "Multi-engineer dispatch for teams",
    ],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
      </svg>
    ),
  },
  {
    category: "On-Site, Sorted",
    tag: "Job Management",
    title: "Voice notes, photos, checklists — all automatic",
    description:
      "Tap to record voice memos — AI transcribes into structured job notes with correct trade terminology. Camera integration with timestamped, GPS-tagged photos. Auto-generated checklists per job type and regulation. Test result entry with instant validation.",
    points: [
      "Voice-to-text that knows CU, CH, Zs, and EICR",
      "Before / during / after photo sequences",
      "Regulation-compliant checklists per job type",
      "Test result entry with out-of-spec alerts",
      "Automatic time tracking — travel, on-site, and breaks",
    ],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17l-5.384 3.065A2.242 2.242 0 013 16.255V8.745a2.242 2.242 0 013.036-1.98l5.384 3.065M15.75 5.25l-3.72 3.72m0 0l-3.72 3.72m3.72-3.72l3.72 3.72m-3.72-3.72l-3.72-3.72" />
      </svg>
    ),
  },
  {
    category: "Certificates Done Right",
    tag: "Compliance",
    title: "EICRs, Gas Safe records, Part P — auto-filled",
    description:
      "Electrical certificates (EIC, MEIWC, EICR), Gas Safety Records, Benchmark forms, MCS certificates — all pre-populated from your job data and test results. BS 7671 compliant. Auto-uploads to NICEIC, Gas Safe, MCS, and NAPIT portals. Auto-submits Part P notifications.",
    points: [
      "Pre-populated from job data — no double entry",
      "BS 7671 18th Edition Amendment 2 compliant",
      "Digital signature and date stamping",
      "Auto-upload to accreditation body portals",
      "Auto-submit Part P and Building Control notifications",
      "Permanent searchable storage with customer access",
    ],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
      </svg>
    ),
  },
  {
    category: "Know Your Regulations",
    tag: "AI Technical Assistant",
    title: "BS 7671, Gas Safe, Building Regs — at your fingertips",
    description:
      "Ask in plain English while on-site. \"What's the minimum cable size for a 32A radial?\" — SitePilot cites the specific regulation, clause, and table. Covers BS 7671, Building Regs Parts L/F/P/S/G, Gas Safe Technical Bulletins, MCS standards, WRAS, and more.",
    points: [
      "Plain English answers with regulation references",
      "Cable and pipe sizing calculators",
      "Manufacturer installation requirements",
      "Regulation change alerts in plain English",
    ],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
      </svg>
    ),
  },
  {
    category: "Grow Your Business",
    tag: "CRM & Marketing",
    title: "Turn one-off jobs into recurring revenue",
    description:
      "Every customer builds a profile. SitePilot sends automated service reminders — annual boiler service, Gas Safe renewal, EICR due — with one-tap booking. AI generates social media content from your job photos. Review requests at the perfect time. Referral programme built in.",
    points: [
      "Customer and property database with full job history",
      "Automated service reminders (boiler, Gas Safe, EICR)",
      "AI-generated social media posts from job photos",
      "Smart review requests — Google, Checkatrade, Trustpilot",
      "Built-in referral programme",
      "Landlord portal with multi-property compliance dashboard",
    ],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
      </svg>
    ),
  },
  {
    category: "Know Your Numbers",
    tag: "Business Intelligence",
    title: "See what you're actually earning — per job, per hour",
    description:
      "Profit and loss per job. Cash flow dashboard with 30/60/90 day projections. Quote conversion analytics. Revenue forecasting. Tax-ready expense tracking. SitePilot tells you your real hourly rate — and where you're leaving money on the table.",
    points: [
      "Profit per job, per job type, per postcode area",
      "Cash flow dashboard with future projections",
      "Quote conversion rate with AI suggestions",
      "Tax-ready accounts — exports to Xero, QuickBooks, FreeAgent",
      "Anonymous benchmarking against other tradespeople",
    ],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
      </svg>
    ),
  },
];

export default function Features() {
  return (
    <section id="features" className="py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="text-sm font-semibold text-brand-600 uppercase tracking-wide mb-3">
            Everything you need
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">
            One app to run your entire business
          </h2>
          <p className="mt-4 text-lg text-slate-600">
            From the first phone call to the final payment &mdash; SitePilot handles
            the business so you can handle the job.
          </p>
        </div>

        <div className="space-y-24">
          {features.map((feature, i) => (
            <div
              key={i}
              className={`flex flex-col ${
                i % 2 === 0 ? "lg:flex-row" : "lg:flex-row-reverse"
              } gap-12 lg:gap-16 items-center`}
            >
              {/* Content */}
              <div className="flex-1">
                <div className="inline-flex items-center px-3 py-1 bg-brand-100 text-brand-700 rounded-full text-xs font-semibold uppercase tracking-wide mb-4">
                  {feature.tag}
                </div>
                <h3 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-4">
                  {feature.title}
                </h3>
                <p className="text-slate-600 leading-relaxed mb-6">
                  {feature.description}
                </p>
                <ul className="space-y-3">
                  {feature.points.map((point, j) => (
                    <li key={j} className="flex items-start gap-3">
                      <svg
                        className="w-5 h-5 text-brand-600 mt-0.5 shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2}
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4.5 12.75l6 6 9-13.5"
                        />
                      </svg>
                      <span className="text-slate-700 text-sm">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Visual placeholder */}
              <div className="flex-1 w-full">
                <div className="bg-gradient-to-br from-slate-100 to-slate-200 rounded-2xl aspect-[4/3] flex items-center justify-center border border-slate-200">
                  <div className="text-center p-8">
                    <div className="w-16 h-16 bg-brand-100 text-brand-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                      {feature.icon}
                    </div>
                    <p className="text-slate-500 text-sm font-medium">
                      {feature.category}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
