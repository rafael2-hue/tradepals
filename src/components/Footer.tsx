export default function Footer() {
  return (
    <footer className="bg-charcoal-950 pt-16 pb-10">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-10">
          {/* Brand */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <div className="flex items-center gap-2.5 mb-4">
              <svg
                className="w-8 h-8"
                viewBox="0 0 120 120"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect width="120" height="120" rx="26" fill="#0D0D0D" />
                <circle cx="50" cy="50" r="24" fill="#FFFFFF" />
                <circle cx="70" cy="70" r="24" fill="#FFFFFF" />
                <path d="M 73.71 46.29 A 24 24 0 0 1 46.29 73.71 A 24 24 0 0 1 73.71 46.29 Z" fill="#007AFF" />
              </svg>
              <span className="text-lg font-bold text-white tracking-tight">
                TradePals
              </span>
            </div>
            <p className="text-sm text-white/40 leading-relaxed max-w-xs">
              Voice-first AI and a referral network for UK electricians,
              plumbers and HVAC pros. Quote it, invoice it, certify it — or
              pass it on.
            </p>
          </div>

          {/* Products */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Product</h4>
            <ul className="space-y-2.5">
              {[
                "Voice AI Quoting",
                "Everyone Earns Network",
                "Voice-fill EICR / EIC / MEIWC",
                "Invoicing & Payments",
                "AI Receptionist",
                "Job Management",
                "Parts & Materials",
                "Certificates",
                "Smart Calendar",
              ].map((item) => (
                <li key={item}>
                  <a
                    href="#features"
                    className="text-sm text-white/40 hover:text-white transition-colors"
                  >
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Industries */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-4">
              Built For
            </h4>
            <ul className="space-y-2.5">
              {[
                "Electricians",
                "Plumbers",
                "Gas Engineers",
                "HVAC Engineers",
                "Solar Installers",
                "EV Charger Installers",
                "Multi-trade Firms",
                "Sole Traders",
              ].map((item) => (
                <li key={item}>
                  <span className="text-sm text-white/40">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Integrations */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-4">
              Integrations
            </h4>
            <ul className="space-y-2.5">
              {[
                "Xero",
                "QuickBooks",
                "FreeAgent",
                "Checkatrade",
                "MyBuilder",
                "Screwfix",
                "CEF",
                "Google Calendar",
                "WhatsApp",
              ].map((item) => (
                <li key={item}>
                  <span className="text-sm text-white/40">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Company</h4>
            <ul className="space-y-2.5">
              {[
                { label: "Join Waitlist", href: "#waitlist" },
                { label: "Pricing", href: "#pricing" },
                { label: "FAQ", href: "#faq" },
                { label: "Privacy Policy", href: "#" },
                { label: "Terms of Service", href: "#" },
              ].map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    className="text-sm text-white/40 hover:text-white transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>

            <div className="mt-8">
              <h4 className="text-sm font-semibold text-white mb-3">
                Accreditations
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {["NICEIC", "Gas Safe", "MCS", "NAPIT", "OFTEC"].map(
                  (badge) => (
                    <span
                      key={badge}
                      className="inline-flex items-center px-2 py-1 bg-white/5 border border-white/10 text-white/40 rounded text-[10px] font-medium"
                    >
                      {badge}
                    </span>
                  )
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-14 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-white/30 text-sm">
            &copy; {new Date().getFullYear()} TradePals. All rights reserved.
          </p>

          {/* Social icons */}
          <div className="flex items-center gap-4">
            {["X", "LinkedIn", "Instagram", "YouTube"].map((social) => (
              <a
                key={social}
                href="#"
                className="w-9 h-9 bg-white/5 border border-white/10 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-colors"
              >
                <span className="text-[10px] font-bold">{social[0]}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
