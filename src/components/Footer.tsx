export default function Footer() {
  return (
    <footer className="bg-slate-900 py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center">
                <svg
                  className="w-5 h-5 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z"
                  />
                </svg>
              </div>
              <span className="text-xl font-bold text-white">TradePals</span>
            </div>
            <p className="text-slate-400 text-sm leading-relaxed">
              AI-powered business platform for UK electricians, plumbers, and
              HVAC engineers. Run your business from the tools.
            </p>
          </div>

          {/* Features */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wide mb-4">
              Features
            </h4>
            <ul className="space-y-2">
              {[
                "AI Receptionist",
                "AI Quoting",
                "Invoicing & Payments",
                "Smart Scheduling",
                "Compliance Certificates",
                "Regulation Assistant",
                "CRM & Reminders",
                "Business Intelligence",
              ].map((item) => (
                <li key={item}>
                  <a
                    href="#features"
                    className="text-slate-400 text-sm hover:text-white transition-colors"
                  >
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Trades */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wide mb-4">
              Built For
            </h4>
            <ul className="space-y-2">
              {[
                "Electricians",
                "Plumbers",
                "Gas Engineers",
                "HVAC Engineers",
                "Heating Engineers",
                "Solar Installers",
                "EV Charger Installers",
                "Multi-trade Firms",
              ].map((item) => (
                <li key={item}>
                  <span className="text-slate-400 text-sm">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wide mb-4">
              Company
            </h4>
            <ul className="space-y-2">
              {[
                { label: "Join Waitlist", href: "#waitlist" },
                { label: "Pricing", href: "#pricing" },
                { label: "FAQ", href: "#faq" },
              ].map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    className="text-slate-400 text-sm hover:text-white transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>

            <div className="mt-8">
              <h4 className="text-sm font-semibold text-white uppercase tracking-wide mb-4">
                Accreditation Partners
              </h4>
              <div className="flex flex-wrap gap-2">
                {["NICEIC", "Gas Safe", "MCS", "NAPIT", "OFTEC"].map(
                  (badge) => (
                    <span
                      key={badge}
                      className="inline-flex items-center px-2 py-1 bg-slate-800 text-slate-400 rounded text-xs font-medium"
                    >
                      {badge}
                    </span>
                  )
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-slate-500 text-sm">
            &copy; {new Date().getFullYear()} TradePals. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <a
              href="#"
              className="text-slate-500 text-sm hover:text-white transition-colors"
            >
              Privacy Policy
            </a>
            <a
              href="#"
              className="text-slate-500 text-sm hover:text-white transition-colors"
            >
              Terms of Service
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
