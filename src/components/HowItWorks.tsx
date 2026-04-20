const steps = [
  {
    number: "01",
    title: "Lead comes in",
    description:
      "Phone, WhatsApp, website, Checkatrade — wherever it comes from, TradePals's AI answers instantly, collects all details, and books a provisional appointment.",
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
      </svg>
    ),
  },
  {
    number: "02",
    title: "Quote in minutes",
    description:
      "Take photos on-site, record a voice note. TradePals generates a branded, itemised quote with live material prices. Customer accepts with one tap.",
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
      </svg>
    ),
  },
  {
    number: "03",
    title: "Do the job",
    description:
      "Voice notes transcribed into job records. Photos timestamped and GPS-tagged. Checklists validated. Certificates pre-filled and ready to sign.",
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17l-5.384 3.065A2.242 2.242 0 013 16.255V8.745a2.242 2.242 0 013.036-1.98l5.384 3.065M15.75 5.25l-3.72 3.72m0 0l-3.72 3.72m3.72-3.72l3.72 3.72m-3.72-3.72l-3.72-3.72" />
      </svg>
    ),
  },
  {
    number: "04",
    title: "Get paid",
    description:
      "Job complete — invoice sent instantly. Customer pays by card, bank transfer, or Apple Pay. If they don't? TradePals chases for you.",
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="py-24 bg-charcoal-50">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <h2 className="text-3xl sm:text-4xl font-bold text-charcoal-900 tracking-tight">
            Four steps. Zero admin.
          </h2>
          <p className="mt-4 text-lg text-charcoal-500 leading-relaxed">
            From first contact to final payment &mdash; TradePals handles
            every stage.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step, i) => (
            <div key={i} className="relative">
              <div className="bg-white rounded-2xl p-6 border border-charcoal-200 hover:border-brand-200 hover:shadow-lg transition-all h-full">
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 bg-brand-500 text-white rounded-full flex items-center justify-center text-sm font-bold">
                    {step.number}
                  </div>
                  <div className="w-10 h-10 bg-brand-50 text-brand-600 rounded-lg flex items-center justify-center">
                    {step.icon}
                  </div>
                </div>
                <h3 className="text-lg font-bold text-charcoal-900 mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-charcoal-500 leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
