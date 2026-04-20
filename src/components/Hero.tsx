"use client";

import WaitlistForm from "./WaitlistForm";

export default function Hero() {
  return (
    <section className="relative pt-32 pb-20 sm:pt-40 sm:pb-28 overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-brand-50 via-white to-slate-50 -z-10" />
      <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-brand-100/30 to-transparent -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-brand-100 text-brand-700 rounded-full text-sm font-medium mb-8">
            <span className="w-2 h-2 bg-brand-500 rounded-full animate-pulse" />
            Built for UK Electricians, Plumbers &amp; HVAC Engineers
          </div>

          {/* Headline */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.1]">
            Your AI business partner.
            <br />
            <span className="text-brand-600">
              So you can stay on the tools.
            </span>
          </h1>

          {/* Subheadline */}
          <p className="mt-6 text-lg sm:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
            SitePilot answers your calls, sends quotes in minutes, chases
            invoices, and fills your calendar &mdash; while you&rsquo;re on a
            job. No more losing leads because you couldn&rsquo;t pick up the
            phone.
          </p>

          {/* Stats */}
          <div className="mt-10 flex flex-wrap justify-center gap-8 sm:gap-12">
            <div className="text-center">
              <div className="text-3xl sm:text-4xl font-bold text-slate-900">
                60s
              </div>
              <div className="text-sm text-slate-500 mt-1">
                Average response time
              </div>
            </div>
            <div className="text-center">
              <div className="text-3xl sm:text-4xl font-bold text-slate-900">
                3x
              </div>
              <div className="text-sm text-slate-500 mt-1">
                Faster quoting
              </div>
            </div>
            <div className="text-center">
              <div className="text-3xl sm:text-4xl font-bold text-slate-900">
                &pound;0
              </div>
              <div className="text-sm text-slate-500 mt-1">
                Missed lead cost
              </div>
            </div>
          </div>

          {/* Waitlist CTA */}
          <div className="mt-12" id="waitlist">
            <WaitlistForm />
          </div>

          {/* Social proof */}
          <p className="mt-6 text-sm text-slate-400">
            Join 2,000+ tradespeople on the waitlist. Launching soon.
          </p>
        </div>
      </div>
    </section>
  );
}
