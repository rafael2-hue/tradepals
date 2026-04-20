export default function FinalCTA() {
  return (
    <section className="py-20 bg-gradient-to-r from-brand-600 via-brand-500 to-brand-600 relative overflow-hidden" id="waitlist">
      {/* Subtle decoration */}
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-white/5 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2" />
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-brand-700/30 rounded-full blur-[80px] translate-x-1/3 translate-y-1/3" />

      <div className="relative max-w-[700px] mx-auto px-5 sm:px-6 text-center">
        <h2 className="text-3xl sm:text-4xl lg:text-[40px] font-bold text-white leading-tight tracking-tight">
          Ready to get in touch?
        </h2>
        <p className="mt-4 text-[17px] text-white/60 leading-relaxed">
          We&rsquo;re here to help transform your trade business.
        </p>
        <div className="mt-8">
          <a
            href="#waitlist-form"
            className="inline-flex items-center px-8 py-4 bg-white text-brand-700 text-[15px] font-semibold rounded-lg hover:bg-brand-50 transition-all shadow-lg hover:shadow-xl"
          >
            Join the waitlist
          </a>
        </div>
      </div>
    </section>
  );
}
