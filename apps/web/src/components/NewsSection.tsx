const articles = [
  {
    badge: "Report",
    badgeColor: "bg-brand-100 text-brand-600",
    title: "Why UK tradespeople lose £5,000+ per year in missed leads",
    desc: "Research shows the average electrician or plumber misses 2-3 calls per day while on-site. Here's what that costs.",
    cta: "Read the report",
    size: "large",
  },
  {
    badge: "Guide",
    badgeColor: "bg-accent-teal/10 text-accent-teal",
    title: "The complete guide to AI quoting for trades",
    desc: "How photo + voice AI generates professional quotes in minutes.",
    cta: "Read the guide",
    size: "small",
  },
  {
    badge: "Blog",
    badgeColor: "bg-accent-purple/10 text-accent-purple",
    title: "5 features every trade business app needs in 2026",
    desc: "From AI receptionist to automated certificates — what to look for.",
    cta: "Read the blog",
    size: "small",
  },
  {
    badge: "Report",
    badgeColor: "bg-brand-100 text-brand-600",
    title: "TradePals AI reduces admin time by 12 hours per week",
    desc: "Early testing data from electricians and plumbers across the UK.",
    cta: "See the data",
    size: "small",
  },
];

export default function NewsSection() {
  const large = articles[0];
  const small = articles.slice(1);

  return (
    <section className="py-24">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
        {/* Badge */}
        <div className="flex justify-start mb-6">
          <span className="inline-flex items-center px-3.5 py-1.5 bg-charcoal-100 text-charcoal-600 rounded-full text-[13px] font-medium">
            Resources
          </span>
        </div>

        {/* Header */}
        <h2 className="text-3xl sm:text-4xl font-bold text-charcoal-900 tracking-tight mb-12">
          Keep up with our latest
          <br />
          news and updates
        </h2>

        {/* Grid — Samsara layout: large card left, smaller cards right */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Large card */}
          <div className="bg-charcoal-50 rounded-2xl border border-charcoal-200 overflow-hidden hover:shadow-lg transition-shadow group">
            {/* Image placeholder */}
            <div className="aspect-[16/10] bg-gradient-to-br from-brand-100 to-brand-200 flex items-center justify-center">
              <div className="text-center p-8">
                <div className="w-14 h-14 bg-brand-500/20 rounded-xl flex items-center justify-center mx-auto mb-3">
                  <svg className="w-7 h-7 text-brand-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                  </svg>
                </div>
                <p className="text-sm text-brand-600 font-medium">Featured Report</p>
              </div>
            </div>
            <div className="p-6">
              <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold ${large.badgeColor}`}>
                {large.badge}
              </span>
              <h3 className="text-lg font-bold text-charcoal-900 mt-3 group-hover:text-brand-600 transition-colors">
                {large.title}
              </h3>
              <p className="text-[14px] text-charcoal-500 mt-2 leading-relaxed">
                {large.desc}
              </p>
              <a href="#" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-brand-500 mt-4 hover:text-brand-600 transition-colors">
                {large.cta}
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </a>
            </div>
          </div>

          {/* Small cards stack */}
          <div className="space-y-5">
            {small.map((article) => (
              <div
                key={article.title}
                className="bg-white rounded-2xl border border-charcoal-200 p-5 hover:shadow-lg transition-shadow group flex gap-5"
              >
                {/* Mini image placeholder */}
                <div className="w-24 h-24 bg-charcoal-100 rounded-xl shrink-0 flex items-center justify-center">
                  <svg className="w-6 h-6 text-charcoal-300" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125.504 1.125 1.125V18a2.25 2.25 0 01-2.25 2.25M16.5 7.5V18a2.25 2.25 0 002.25 2.25M16.5 7.5V4.875c0-.621-.504-1.125-1.125-1.125H4.125C3.504 3.75 3 4.254 3 4.875V18a2.25 2.25 0 002.25 2.25h13.5M6 7.5h3v3H6v-3z" />
                  </svg>
                </div>
                <div>
                  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${article.badgeColor}`}>
                    {article.badge}
                  </span>
                  <h3 className="text-[15px] font-bold text-charcoal-900 mt-2 group-hover:text-brand-600 transition-colors leading-snug">
                    {article.title}
                  </h3>
                  <a href="#" className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-500 mt-2 hover:text-brand-600 transition-colors">
                    {article.cta}
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                    </svg>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
