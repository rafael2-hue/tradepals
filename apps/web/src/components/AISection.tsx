export default function AISection() {
  return (
    <section className="py-24 bg-charcoal-900 relative overflow-hidden">
      {/* Subtle background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[600px] bg-brand-500/5 rounded-full blur-[120px]" />

      <div className="relative max-w-[1200px] mx-auto px-5 sm:px-6">
        {/* Badge */}
        <div className="flex justify-start mb-6">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white/10 border border-white/10 rounded-full text-[13px] text-white/70 font-medium">
            AI-Powered Intelligence
          </span>
        </div>

        {/* Heading — left aligned like Samsara */}
        <div className="max-w-2xl mb-14">
          <h2 className="text-3xl sm:text-4xl lg:text-[40px] font-bold text-white leading-tight tracking-tight">
            Let the intelligence of thousands of tradespeople improve your
            business
          </h2>
          <p className="mt-5 text-[17px] text-white/50 leading-relaxed">
            TradePals learns from every quote, every job, and every payment. The
            AI gets smarter with every interaction &mdash; and so does your
            business.
          </p>
        </div>

        {/* Product UI mock — Samsara shows their Intelligence dashboard */}
        <div className="bg-charcoal-800 rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
          {/* Top bar */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center">
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                </svg>
              </div>
              <span className="text-white font-semibold text-[15px]">
                TradePals Intelligence
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-accent-green animate-pulse" />
              <span className="text-[12px] text-white/40">Live</span>
            </div>
          </div>

          {/* Dashboard content */}
          <div className="p-6 sm:p-8">
            <div className="grid sm:grid-cols-3 gap-4 mb-6">
              {[
                { label: "Avg quote value (your area)", value: "£2,840", change: "+12% vs last quarter" },
                { label: "Your conversion rate", value: "52%", change: "Above average (avg: 41%)" },
                { label: "Revenue forecast (next 30d)", value: "£14,200", change: "Based on booked + pipeline" },
              ].map((stat) => (
                <div key={stat.label} className="bg-white/5 rounded-xl p-4 border border-white/10">
                  <p className="text-[11px] text-white/40 font-medium uppercase tracking-wider">{stat.label}</p>
                  <p className="text-2xl font-bold text-white mt-2">{stat.value}</p>
                  <p className="text-[11px] text-accent-green mt-1">{stat.change}</p>
                </div>
              ))}
            </div>

            {/* Recent AI actions */}
            <div className="space-y-2">
              {[
                { time: "2 min ago", action: "AI Receptionist booked Mrs. Jenkins for Thursday 2pm — \"boiler making banging noise\"" },
                { time: "15 min ago", action: "Quote #247 sent to Mr. Ahmed — CU upgrade, £1,840 incl. Part P notification" },
                { time: "1 hr ago", action: "Payment received: £3,200 from Greenfield Properties — boiler replacement, Flat 4" },
              ].map((item) => (
                <div key={item.time} className="flex items-start gap-3 bg-white/[0.03] rounded-lg p-3 border border-white/5">
                  <span className="text-[11px] text-white/30 font-medium w-16 shrink-0 mt-0.5">{item.time}</span>
                  <p className="text-[13px] text-white/60">{item.action}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
