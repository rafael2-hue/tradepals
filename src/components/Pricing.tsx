const tiers = [
  {
    name: "Solo",
    users: "1 user",
    price: "39",
    description: "Everything you need as a sole trader.",
    features: [
      "AI Receptionist (calls + messages)",
      "AI Quote Generator",
      "Instant invoicing & payments",
      "Smart calendar & scheduling",
      "Voice job notes & photo docs",
      "Compliance certificates",
      "Customer CRM",
      "Business intelligence dashboard",
      "Regulation AI assistant",
      "Parts recognition & ordering",
    ],
    cta: "Join Waitlist",
    popular: false,
  },
  {
    name: "Team",
    users: "2-5 users",
    price: "29",
    priceNote: "per user",
    description: "For small firms with a team of engineers.",
    features: [
      "Everything in Solo, plus:",
      "Multi-engineer dispatch",
      "Team chat & coordination",
      "Skill-based job assignment",
      "Central dispatch dashboard",
      "Workload balancing",
      "Apprentice & trainee tools",
    ],
    cta: "Join Waitlist",
    popular: true,
  },
  {
    name: "Business",
    users: "6-15 users",
    price: "24",
    priceNote: "per user",
    description: "For growing firms with office staff.",
    features: [
      "Everything in Team, plus:",
      "Landlord & property manager portal",
      "Customer self-service portal",
      "White-label branding",
      "Advanced analytics & forecasting",
      "Fleet & asset management",
      "Google Ads automation",
    ],
    cta: "Join Waitlist",
    popular: false,
  },
  {
    name: "Enterprise",
    users: "16+ users",
    price: "Custom",
    description: "Multi-branch operations and franchises.",
    features: [
      "Everything in Business, plus:",
      "Multi-branch management",
      "API access",
      "Custom integrations",
      "Dedicated account manager",
      "Priority support",
      "Custom training & onboarding",
    ],
    cta: "Contact Us",
    popular: false,
  },
];

export default function Pricing() {
  return (
    <section id="pricing" className="py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="text-sm font-semibold text-brand-600 uppercase tracking-wide mb-3">
            Pricing
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">
            Pays for itself in the first week
          </h2>
          <p className="mt-4 text-lg text-slate-600">
            One missed lead or one hour saved on quoting covers the monthly
            cost. 14-day free trial, no card required. Pay annually and get 2
            months free.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`rounded-2xl p-6 flex flex-col ${
                tier.popular
                  ? "bg-brand-600 text-white ring-2 ring-brand-600 shadow-xl relative"
                  : "bg-white border border-slate-200"
              }`}
            >
              {tier.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-accent-400 text-slate-900 text-xs font-bold rounded-full uppercase">
                  Most Popular
                </div>
              )}

              <div className="mb-6">
                <h3
                  className={`text-lg font-bold ${
                    tier.popular ? "text-white" : "text-slate-900"
                  }`}
                >
                  {tier.name}
                </h3>
                <p
                  className={`text-sm mt-1 ${
                    tier.popular ? "text-brand-200" : "text-slate-500"
                  }`}
                >
                  {tier.users}
                </p>
              </div>

              <div className="mb-6">
                {tier.price === "Custom" ? (
                  <div
                    className={`text-3xl font-bold ${
                      tier.popular ? "text-white" : "text-slate-900"
                    }`}
                  >
                    Custom
                  </div>
                ) : (
                  <div className="flex items-baseline gap-1">
                    <span
                      className={`text-4xl font-bold ${
                        tier.popular ? "text-white" : "text-slate-900"
                      }`}
                    >
                      &pound;{tier.price}
                    </span>
                    <span
                      className={`text-sm ${
                        tier.popular ? "text-brand-200" : "text-slate-500"
                      }`}
                    >
                      /month{tier.priceNote ? ` ${tier.priceNote}` : ""}
                    </span>
                  </div>
                )}
                <p
                  className={`text-sm mt-2 ${
                    tier.popular ? "text-brand-200" : "text-slate-500"
                  }`}
                >
                  {tier.description}
                </p>
              </div>

              <ul className="space-y-3 mb-8 flex-1">
                {tier.features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <svg
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        tier.popular ? "text-brand-200" : "text-brand-600"
                      }`}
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
                    <span
                      className={`text-sm ${
                        tier.popular ? "text-brand-100" : "text-slate-600"
                      }`}
                    >
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>

              <a
                href="#waitlist"
                className={`block w-full text-center py-3 rounded-lg text-sm font-semibold transition-colors ${
                  tier.popular
                    ? "bg-white text-brand-600 hover:bg-brand-50"
                    : "bg-brand-600 text-white hover:bg-brand-700"
                }`}
              >
                {tier.cta}
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
