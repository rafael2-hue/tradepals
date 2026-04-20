"use client";

export default function Hero() {
  return (
    <section className="relative min-h-[700px] lg:min-h-[720px] flex items-center overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-br from-charcoal-950 via-charcoal-900 to-charcoal-800" />
      <div className="absolute inset-0 bg-gradient-to-l from-brand-500/10 via-transparent to-transparent" />

      <div className="relative max-w-[1200px] mx-auto px-5 sm:px-6 py-16 lg:py-20 w-full">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-8 items-center">
          {/* Left — Text */}
          <div>
            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold text-white leading-[1.08] tracking-tight">
              Talk to your phone.
              <br />
              Run your business.
            </h1>
            <p className="mt-5 text-[17px] text-white/60 leading-relaxed max-w-lg">
              Voice-first AI for UK electricians, plumbers and HVAC pros.
              Quote it, invoice it, certify it &mdash; or pass it on and earn
              10% when someone else does the job. <strong className="text-white/80">Everyone earns.</strong>
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <a
                href="#waitlist"
                className="inline-flex items-center justify-center px-7 py-3.5 bg-brand-500 text-white text-[15px] font-semibold rounded-lg hover:bg-brand-600 transition-all shadow-lg hover:shadow-xl"
              >
                Join the waitlist
              </a>
              <a
                href="#features"
                className="inline-flex items-center justify-center px-7 py-3.5 bg-white/10 text-white text-[15px] font-semibold rounded-lg border border-white/20 hover:bg-white/15 transition-all"
              >
                See how it works
              </a>
            </div>
          </div>

          {/* Right — Layered product mockups */}
          <div className="relative hidden lg:block h-[540px]">
            {/* ---- PHONE MOCKUP (front, right) ---- */}
            <div className="absolute right-0 top-4 w-[260px] z-20">
              <div className="bg-charcoal-900 rounded-[2rem] p-2 shadow-2xl border border-white/10">
                <div className="bg-charcoal-800 rounded-[1.6rem] overflow-hidden">
                  {/* Phone status bar */}
                  <div className="flex items-center justify-between px-5 py-2 bg-charcoal-900">
                    <span className="text-[10px] text-white/50 font-medium">9:41</span>
                    <div className="w-16 h-4 bg-charcoal-700 rounded-full" />
                    <div className="flex gap-1">
                      <div className="w-3.5 h-2 bg-white/30 rounded-sm" />
                      <div className="w-3.5 h-2 bg-white/30 rounded-sm" />
                    </div>
                  </div>

                  {/* App header */}
                  <div className="px-4 pt-3 pb-2 bg-brand-600">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[9px] text-white/60">Good morning,</p>
                        <p className="text-[13px] text-white font-bold">Dave</p>
                      </div>
                      <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                        <span className="text-[10px] text-white font-bold">DM</span>
                      </div>
                    </div>
                  </div>

                  {/* Today's schedule */}
                  <div className="px-3 py-3 space-y-2">
                    <p className="text-[10px] text-white/40 font-semibold uppercase tracking-wider px-1">Today&apos;s Jobs</p>
                    {[
                      { time: "8:30", title: "CU Upgrade", addr: "14 Oak Lane", status: "In Progress", color: "bg-accent-green" },
                      { time: "11:00", title: "Boiler Service", addr: "22 Park Road", status: "Next", color: "bg-brand-400" },
                      { time: "14:00", title: "EICR", addr: "Flat 3, Crown House", status: "Scheduled", color: "bg-charcoal-500" },
                    ].map((job) => (
                      <div key={job.title} className="bg-white/5 rounded-xl p-2.5 border border-white/5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-white/30 font-mono w-8">{job.time}</span>
                            <div>
                              <p className="text-[11px] text-white/80 font-semibold">{job.title}</p>
                              <p className="text-[9px] text-white/30">{job.addr}</p>
                            </div>
                          </div>
                          <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full ${job.color}/20 text-white/60`}>
                            {job.status}
                          </span>
                        </div>
                      </div>
                    ))}

                    {/* AI notification */}
                    <div className="bg-brand-500/10 border border-brand-400/20 rounded-xl p-2.5 mt-1">
                      <div className="flex items-start gap-2">
                        <div className="w-5 h-5 bg-brand-500 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                          <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                          </svg>
                        </div>
                        <div>
                          <p className="text-[9px] text-brand-300 font-bold">New Lead Captured</p>
                          <p className="text-[8px] text-white/40 mt-0.5 leading-relaxed">
                            &ldquo;Boiler making banging noise&rdquo; &mdash; Mrs Jenkins, 22 Oak Road
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ---- DESKTOP MOCKUP (behind, left) ---- */}
            <div className="absolute left-0 top-0 w-[420px] z-10">
              <div className="bg-white rounded-xl shadow-2xl overflow-hidden border border-charcoal-200/50">
                {/* Browser chrome */}
                <div className="flex items-center gap-1.5 px-3 py-2 bg-charcoal-100 border-b border-charcoal-200">
                  <div className="w-2.5 h-2.5 rounded-full bg-charcoal-300" />
                  <div className="w-2.5 h-2.5 rounded-full bg-charcoal-300" />
                  <div className="w-2.5 h-2.5 rounded-full bg-charcoal-300" />
                  <div className="ml-3 flex-1 h-5 bg-white rounded-md border border-charcoal-200 flex items-center px-2">
                    <span className="text-[8px] text-charcoal-400">app.TradePals.co/quotes/247</span>
                  </div>
                </div>

                {/* Quote preview */}
                <div className="p-5 bg-white">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <div className="w-6 h-6 bg-brand-500 rounded flex items-center justify-center">
                          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                          </svg>
                        </div>
                        <span className="text-[11px] font-bold text-charcoal-900">QUOTE #247</span>
                      </div>
                      <p className="text-[9px] text-charcoal-400">Consumer Unit Upgrade</p>
                      <p className="text-[9px] text-charcoal-400">Mr. Ahmed — 14 Park Lane, B15</p>
                    </div>
                    <span className="px-2 py-0.5 bg-accent-yellow/10 text-accent-yellow text-[8px] font-bold rounded-full">
                      Pending
                    </span>
                  </div>

                  {/* Line items */}
                  <div className="border border-charcoal-100 rounded-lg overflow-hidden text-[9px]">
                    <div className="grid grid-cols-12 gap-0 bg-charcoal-50 px-3 py-1.5 font-semibold text-charcoal-500 uppercase tracking-wider">
                      <span className="col-span-6">Item</span>
                      <span className="col-span-2 text-right">Qty</span>
                      <span className="col-span-2 text-right">Rate</span>
                      <span className="col-span-2 text-right">Total</span>
                    </div>
                    {[
                      { item: "Hager 18-way CU (VML918)", qty: "1", rate: "£185", total: "£185" },
                      { item: "Hager RCBO 32A Type B", qty: "12", rate: "£18", total: "£216" },
                      { item: "Labour — CU changeover", qty: "6 hrs", rate: "£55", total: "£330" },
                      { item: "Part P notification", qty: "1", rate: "£45", total: "£45" },
                      { item: "Waste disposal", qty: "1", rate: "£25", total: "£25" },
                    ].map((row) => (
                      <div key={row.item} className="grid grid-cols-12 gap-0 px-3 py-1.5 border-t border-charcoal-50 text-charcoal-600">
                        <span className="col-span-6">{row.item}</span>
                        <span className="col-span-2 text-right text-charcoal-400">{row.qty}</span>
                        <span className="col-span-2 text-right">{row.rate}</span>
                        <span className="col-span-2 text-right font-semibold">{row.total}</span>
                      </div>
                    ))}
                    <div className="grid grid-cols-12 gap-0 px-3 py-2 border-t border-charcoal-200 bg-charcoal-50">
                      <span className="col-span-10 text-right font-bold text-charcoal-900">Subtotal</span>
                      <span className="col-span-2 text-right font-bold text-charcoal-900">£801</span>
                    </div>
                    <div className="grid grid-cols-12 gap-0 px-3 py-1.5 bg-charcoal-50">
                      <span className="col-span-10 text-right text-charcoal-500">VAT (20%)</span>
                      <span className="col-span-2 text-right text-charcoal-500">£160</span>
                    </div>
                    <div className="grid grid-cols-12 gap-0 px-3 py-2 bg-brand-50 border-t border-brand-100">
                      <span className="col-span-10 text-right font-bold text-brand-700 text-[10px]">TOTAL</span>
                      <span className="col-span-2 text-right font-bold text-brand-700 text-[10px]">£961</span>
                    </div>
                  </div>

                  {/* Accept button */}
                  <div className="mt-3 flex items-center gap-2">
                    <div className="flex-1 h-8 bg-brand-500 rounded-lg flex items-center justify-center">
                      <span className="text-[10px] text-white font-bold">Accept Quote</span>
                    </div>
                    <div className="h-8 px-3 bg-charcoal-100 rounded-lg flex items-center justify-center border border-charcoal-200">
                      <span className="text-[10px] text-charcoal-500 font-medium">Ask a Question</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ---- FLOATING NOTIFICATION (top-left) ---- */}
            <div className="absolute left-[80px] -top-2 z-30">
              <div className="bg-white rounded-xl shadow-xl p-3 border border-charcoal-100 w-[200px]">
                <div className="flex items-start gap-2">
                  <div className="w-7 h-7 bg-accent-green/10 rounded-lg flex items-center justify-center shrink-0">
                    <svg className="w-3.5 h-3.5 text-accent-green" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-charcoal-900">Payment received</p>
                    <p className="text-[9px] text-charcoal-400 mt-0.5">£3,200 from Greenfield Properties</p>
                    <p className="text-[8px] text-accent-green font-semibold mt-1">Just now</p>
                  </div>
                </div>
              </div>
            </div>

            {/* ---- FLOATING CHAT (bottom-left) ---- */}
            <div className="absolute left-[20px] bottom-4 z-30">
              <div className="bg-white rounded-xl shadow-xl p-3 border border-charcoal-100 w-[220px]">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-5 h-5 bg-brand-500 rounded-full flex items-center justify-center">
                    <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                    </svg>
                  </div>
                  <span className="text-[10px] font-bold text-charcoal-900">AI Receptionist</span>
                </div>
                <div className="space-y-1.5">
                  <div className="bg-charcoal-50 rounded-lg p-2 max-w-[85%]">
                    <p className="text-[9px] text-charcoal-600">Hi! What can I help with?</p>
                  </div>
                  <div className="bg-brand-50 rounded-lg p-2 max-w-[85%] ml-auto">
                    <p className="text-[9px] text-brand-700">My boiler&apos;s making a banging noise</p>
                  </div>
                  <div className="bg-charcoal-50 rounded-lg p-2 max-w-[85%]">
                    <p className="text-[9px] text-charcoal-600">I can book an engineer. What&apos;s your postcode?</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom fade */}
      <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent" />
    </section>
  );
}
