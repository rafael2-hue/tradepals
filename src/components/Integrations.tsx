const integrationGroups = [
  {
    title: "Accounting",
    items: ["Xero", "QuickBooks", "FreeAgent", "Sage"],
  },
  {
    title: "Trade Platforms",
    items: [
      "Checkatrade",
      "MyBuilder",
      "Rated People",
      "Bark",
      "Trustatrader",
    ],
  },
  {
    title: "Suppliers",
    items: [
      "Screwfix",
      "Toolstation",
      "CEF",
      "Edmundson",
      "Rexel",
      "City Plumbing",
      "Wolseley",
      "Graham",
      "PTS",
      "Plumbase",
    ],
  },
  {
    title: "Accreditation Bodies",
    items: ["Gas Safe", "NICEIC", "NAPIT", "ELECSA", "MCS", "OFTEC", "FGAS"],
  },
  {
    title: "Calendars & Comms",
    items: [
      "Google Calendar",
      "Apple Calendar",
      "Outlook",
      "WhatsApp",
      "SMS",
    ],
  },
  {
    title: "Government & Funding",
    items: ["TrustMark", "Building Control", "Boiler Upgrade Scheme", "EV Chargepoint Grant"],
  },
];

export default function Integrations() {
  return (
    <section className="py-20 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="text-sm font-semibold text-brand-600 uppercase tracking-wide mb-3">
            Integrations
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">
            Plugs into everything you already use
          </h2>
          <p className="mt-4 text-lg text-slate-600">
            Accounting software, trade platforms, suppliers, accreditation bodies
            &mdash; SitePilot connects them all so you never double-enter data again.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {integrationGroups.map((group) => (
            <div
              key={group.title}
              className="bg-white rounded-xl p-6 border border-slate-200"
            >
              <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide mb-4">
                {group.title}
              </h3>
              <div className="flex flex-wrap gap-2">
                {group.items.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center px-3 py-1.5 bg-slate-100 text-slate-700 rounded-full text-sm font-medium"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
