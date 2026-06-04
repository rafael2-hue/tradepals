const topStats = [
  { stat: "8X", label: "Average ROI in year one from recovered leads, faster payments, and time saved", sublabel: "" },
  { stat: "4.9/5", label: "Target satisfaction rating from early testers and design partners", sublabel: "" },
  { stat: "113K", label: "Active UK companies in electrical and plumbing installation (SIC 43210 + 43220)", sublabel: "" },
  { stat: "#1", label: "The most complete AI platform built specifically for UK trades", sublabel: "" },
];

const bottomStats = [
  { name: "Solo Electricians", stat: "90%", label: "Reduction in missed leads" },
  { name: "Small Plumbing Firms", stat: "£8.2K", label: "Extra annual revenue from service reminders" },
  { name: "Gas Engineers", stat: "12 hrs", label: "Admin time saved per week" },
  { name: "HVAC Installers", stat: "50%", label: "Faster payment collection" },
  { name: "Multi-trade Firms", stat: "3x", label: "Faster quoting speed" },
  { name: "Solar & EV Installers", stat: "100%", label: "MCS compliance — zero missed uploads" },
];

export default function CustomerResults() {
  return (
    <section className="py-24">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
        {/* Badge */}
        <div className="flex justify-center mb-6">
          <span className="inline-flex items-center px-3.5 py-1.5 bg-charcoal-100 text-charcoal-600 rounded-full text-[13px] font-medium">
            Proven Results
          </span>
        </div>

        {/* Headline — centered, bold, like Samsara */}
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-charcoal-900 tracking-tight">
            Proven value. Real results.
          </h2>
        </div>

        {/* Top stats row — 4 large stats like Samsara */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
          {topStats.map((item) => (
            <div key={item.stat} className="text-center">
              <p className="text-4xl sm:text-5xl font-bold text-charcoal-900 tracking-tight">
                {item.stat}
              </p>
              <p className="text-[13px] text-charcoal-500 mt-2 leading-relaxed">
                {item.label}
              </p>
            </div>
          ))}
        </div>

        {/* Divider */}
        <div className="border-t border-charcoal-200 mb-16" />

        {/* Bottom stats grid — company names + stats like Samsara */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
          {bottomStats.map((item) => (
            <div key={item.name}>
              <p className="text-[13px] font-bold text-charcoal-400 uppercase tracking-wider mb-3">
                {item.name}
              </p>
              <p className="text-4xl font-bold text-charcoal-900 tracking-tight">
                {item.stat}
              </p>
              <p className="text-[14px] text-charcoal-500 mt-1">
                {item.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
