const testimonials = [
  {
    quote:
      "I reckon I lose 2-3 jobs a week because I can't pick up the phone. If TradePals can handle that and actually book them in — that's a game changer for me.",
    name: "Dave M.",
    role: "Electrician, NICEIC Approved",
    location: "Birmingham",
    rating: 5,
  },
  {
    quote:
      "I spend every evening writing quotes. By the time I send them the next day, half the customers have gone with someone faster. Speed is everything in this game.",
    name: "Chris T.",
    role: "Gas Engineer, Gas Safe Registered",
    location: "Leeds",
    rating: 5,
  },
  {
    quote:
      "Chasing invoices is the worst part of the job. I'd pay good money for something that sends reminders automatically and takes card payments on the spot.",
    name: "Sarah K.",
    role: "Plumber & Heating Engineer",
    location: "Bristol",
    rating: 5,
  },
];

export default function Recognition() {
  return (
    <section className="py-24 bg-charcoal-50">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
        {/* Badge */}
        <div className="flex justify-center mb-6">
          <span className="inline-flex items-center px-3.5 py-1.5 bg-white text-charcoal-600 rounded-full text-[13px] font-medium border border-charcoal-200">
            What Tradespeople Are Saying
          </span>
        </div>

        {/* Header with visual */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-3xl sm:text-4xl font-bold text-charcoal-900 tracking-tight">
            Recognised as an
            <br />
            industry first
          </h2>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a
              href="#waitlist"
              className="inline-flex items-center px-5 py-2.5 bg-brand-500 text-white text-[14px] font-semibold rounded-lg hover:bg-brand-600 transition-colors"
            >
              Join the waitlist
            </a>
            <a
              href="#features"
              className="inline-flex items-center px-5 py-2.5 bg-white text-charcoal-700 text-[14px] font-semibold rounded-lg border border-charcoal-200 hover:bg-charcoal-50 transition-colors"
            >
              See how we compare
            </a>
          </div>
        </div>

        {/* Testimonial cards — row of 3 like Samsara */}
        <div className="grid md:grid-cols-3 gap-5">
          {testimonials.map((t) => (
            <div
              key={t.name}
              className="bg-white rounded-2xl p-6 border border-charcoal-200 hover:shadow-lg transition-shadow"
            >
              <p className="text-[14px] text-charcoal-700 leading-relaxed flex-1">
                &ldquo;{t.quote}&rdquo;
              </p>
              <div className="mt-6 pt-4 border-t border-charcoal-100">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center text-sm font-bold">
                    {t.name[0]}
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold text-charcoal-900">
                      {t.name}
                    </p>
                    <p className="text-[12px] text-charcoal-400">
                      {t.role} — {t.location}
                    </p>
                  </div>
                </div>
                <div className="flex gap-0.5 mt-3">
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <svg key={i} className="w-4 h-4 text-accent-yellow" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
