const trades = [
  {
    name: "Electricians",
    features: [
      "EIC, MEIWC, and EICR certificate generation",
      "BS 7671 18th Edition regulation assistant",
      "Part P auto-notifications",
      "Cable sizing calculator (Appendix 4)",
      "Consumer unit upgrade quote templates",
      "Full rewire, EV charger, solar PV templates",
      "NICEIC / NAPIT / ELECSA portal upload",
      "Test result entry: Zs, Ze, Ipf, RCD trip times",
    ],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
      </svg>
    ),
    color: "brand",
  },
  {
    name: "Plumbers & Gas Engineers",
    features: [
      "Gas Safety Record (CP12) generation",
      "Benchmark Commissioning Checklist",
      "Gas Safe Register auto-upload",
      "Boiler replacement quote templates",
      "Flue gas readings: CO, CO2, O2, temperature",
      "Gas tightness test recording",
      "Unvented hot water certificates",
      "Pipe sizing calculator",
    ],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 18a3.75 3.75 0 00.495-7.467 5.99 5.99 0 00-1.925 3.546 5.974 5.974 0 01-2.133-1A3.75 3.75 0 0012 18z" />
      </svg>
    ),
    color: "orange",
  },
  {
    name: "HVAC & Renewables",
    features: [
      "Heat pump installation templates (MCS compliant)",
      "MCS Installation Certificate generation",
      "Solar PV system commissioning",
      "FGAS leak check logging",
      "Boiler Upgrade Scheme eligibility checker",
      "EPC data input for heat pump installs",
      "Refrigerant pressure recording",
      "Flow/return temperature logging",
    ],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
      </svg>
    ),
    color: "green",
  },
];

const colorMap: Record<string, { bg: string; text: string; border: string }> = {
  brand: { bg: "bg-brand-100", text: "text-brand-600", border: "border-brand-200" },
  orange: { bg: "bg-orange-100", text: "text-orange-600", border: "border-orange-200" },
  green: { bg: "bg-green-100", text: "text-green-600", border: "border-green-200" },
};

export default function TradeSpecific() {
  return (
    <section className="py-20 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="text-sm font-semibold text-brand-600 uppercase tracking-wide mb-3">
            Trade-Specific
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">
            Built for your trade, not a generic business app
          </h2>
          <p className="mt-4 text-lg text-slate-600">
            TradePals speaks your language. It knows BS 7671, Gas Safe regs, MCS
            standards, and the difference between a CU and a CH.
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {trades.map((trade) => {
            const colors = colorMap[trade.color];
            return (
              <div
                key={trade.name}
                className={`bg-white rounded-2xl p-8 border ${colors.border}`}
              >
                <div
                  className={`w-12 h-12 ${colors.bg} ${colors.text} rounded-xl flex items-center justify-center mb-6`}
                >
                  {trade.icon}
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-4">
                  {trade.name}
                </h3>
                <ul className="space-y-3">
                  {trade.features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <svg
                        className={`w-4 h-4 mt-0.5 shrink-0 ${colors.text}`}
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2.5}
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4.5 12.75l6 6 9-13.5"
                        />
                      </svg>
                      <span className="text-sm text-slate-600">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
