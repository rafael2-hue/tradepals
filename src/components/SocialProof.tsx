const testimonials = [
  {
    quote:
      "I reckon I lose 2-3 jobs a week because I can't answer the phone. If something could handle that for me and actually book them in — that's a game changer.",
    name: "Dave M.",
    role: "Electrician, NICEIC Approved — Birmingham",
  },
  {
    quote:
      "I spend every evening writing quotes. By the time I send them the next day, half the customers have already gone with someone faster. Speed is everything.",
    name: "Chris T.",
    role: "Gas Engineer, Gas Safe Registered — Leeds",
  },
  {
    quote:
      "Chasing invoices is the worst part of the job. I'd pay good money for something that sends reminders automatically and takes card payments on the spot.",
    name: "Sarah K.",
    role: "Plumber & Heating Engineer — Bristol",
  },
];

const logos = [
  "NICEIC",
  "Gas Safe",
  "MCS",
  "NAPIT",
  "OFTEC",
  "ELECSA",
  "FGAS",
  "TrustMark",
];

export default function SocialProof() {
  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Accreditation logos */}
        <div className="text-center mb-16">
          <p className="text-sm text-slate-500 mb-6">
            Built to work with every major trade accreditation body
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            {logos.map((logo) => (
              <div
                key={logo}
                className="flex items-center justify-center px-6 py-3 bg-slate-100 rounded-lg"
              >
                <span className="text-sm font-semibold text-slate-500">
                  {logo}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Testimonials */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">
            What tradespeople are saying
          </h2>
          <p className="mt-4 text-lg text-slate-600">
            We spoke to hundreds of electricians, plumbers, and heating
            engineers. Here&rsquo;s what they told us.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {testimonials.map((t, i) => (
            <div
              key={i}
              className="bg-slate-50 rounded-xl p-6 border border-slate-200"
            >
              <svg
                className="w-8 h-8 text-brand-300 mb-4"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
              </svg>
              <p className="text-slate-700 leading-relaxed mb-6">
                &ldquo;{t.quote}&rdquo;
              </p>
              <div>
                <p className="font-semibold text-slate-900 text-sm">
                  {t.name}
                </p>
                <p className="text-slate-500 text-xs">{t.role}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
