const tiers = [
  {
    name: "Solo",
    users: "1 user",
    price: "39",
    description: "Everything a sole trader needs.",
    features: [
      "AI Receptionist (calls + messages)",
      "AI Quote Generator",
      "Instant invoicing & payments",
      "Smart calendar & scheduling",
      "Voice job notes & photo docs",
      "Compliance certificates",
      "Customer CRM",
      "Business intelligence",
      "Regulation AI assistant",
    ],
    popular: false,
  },
  {
    name: "Team",
    users: "2-5 users",
    price: "29",
    priceNote: "per user",
    description: "For small firms with a team.",
    features: [
      "Everything in Solo, plus:",
      "Multi-engineer dispatch",
      "Team chat & coordination",
      "Skill-based job assignment",
      "Central dispatch dashboard",
      "Workload balancing",
      "Apprentice tools",
    ],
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
      "Landlord portal",
      "Customer self-service portal",
      "White-label branding",
      "Advanced analytics",
      "Fleet & asset management",
    ],
    popular: false,
  },
  {
    name: "Enterprise",
    users: "16+ users",
    price: "Custom",
    description: "Multi-branch and franchise ops.",
    features: [
      "Everything in Business, plus:",
      "Multi-branch management",
      "API access",
      "Custom integrations",
      "Dedicated account manager",
      "Priority support",
    ],
    popular: false,
  },
];

export default function Pricing() {
  return (
    <section id="pricing" className="py-24 bg-charcoal-50">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <h2 className="text-3xl sm:text-4xl font-bold text-charcoal-900 tracking-tight">
            Simple, transparent pricing
          </h2>
          <p className="mt-4 text-lg text-charcoal-500 leading-relaxed">
            Pays for itself in the first week. One missed lead or one hour saved
            on quoting covers the monthly cost. 14-day free trial, no card
            required.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`rounded-2xl p-6 flex flex-col transition-shadow hover:shadow-lg ${
                tier.popular
                  ? "bg-brand-800 text-white ring-2 ring-brand-500 shadow-xl relative"
                  : "bg-white border border-charcoal-200"
              }`}
            >
              {tier.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 bg-brand-500 text-white text-[11px] font-bold rounded-full uppercase tracking-wider">
                  Most Popular
                </div>
              )}

              <div className="mb-5">
                <h3
                  className={`text-lg font-bold ${
                    tier.popular ? "text-white" : "text-charcoal-900"
                  }`}
                >
                  {tier.name}
                </h3>
                <p
                  className={`text-sm mt-0.5 ${
                    tier.popular ? "text-white/60" : "text-charcoal-400"
                  }`}
                >
                  {tier.users}
                </p>
              </div>

              <div className="mb-5">
                {tier.price === "Custom" ? (
                  <div
                    className={`text-3xl font-bold ${
                      tier.popular ? "text-white" : "text-charcoal-900"
                    }`}
                  >
                    Custom
                  </div>
                ) : (
                  <div className="flex items-baseline gap-1">
                    <span
                      className={`text-4xl font-bold ${
                        tier.popular ? "text-white" : "text-charcoal-900"
                      }`}
                    >
                      &pound;{tier.price}
                    </span>
                    <span
                      className={`text-sm ${
                        tier.popular ? "text-white/60" : "text-charcoal-400"
                      }`}
                    >
                      /mo{tier.priceNote ? ` ${tier.priceNote}` : ""}
                    </span>
                  </div>
                )}
                <p
                  className={`text-sm mt-1.5 ${
                    tier.popular ? "text-white/60" : "text-charcoal-500"
                  }`}
                >
                  {tier.description}
                </p>
              </div>

              <ul className="space-y-2.5 mb-6 flex-1">
                {tier.features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <svg
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        tier.popular ? "text-brand-300" : "text-brand-500"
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
                        tier.popular ? "text-white/80" : "text-charcoal-600"
                      }`}
                    >
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>

              <a
                href="#waitlist"
                className={`block w-full text-center py-3 rounded-lg text-sm font-semibold transition-all hover:shadow-md ${
                  tier.popular
                    ? "bg-brand-500 text-white hover:bg-brand-400"
                    : "bg-brand-500 text-white hover:bg-brand-600"
                }`}
              >
                {tier.price === "Custom" ? "Contact us" : "Join waitlist"}
              </a>
            </div>
          ))}
        </div>

        {/* Annual discount note */}
        <p className="text-center text-sm text-charcoal-400 mt-8">
          Pay annually and get 2 months free. All plans include a 14-day free trial.
        </p>
      </div>
    </section>
  );
}
