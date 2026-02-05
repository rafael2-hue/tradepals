const stats = [
  { value: "113,871", label: "Active UK companies in electrical & plumbing installation" },
  { value: "£39/mo", label: "Starting price — pays for itself in week one" },
  { value: "60s", label: "AI response time to new enquiries" },
  { value: "0", label: "Evenings spent doing admin" },
];

export default function StatsBar() {
  return (
    <section className="py-12 bg-brand-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((stat, i) => (
            <div key={i} className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-white">
                {stat.value}
              </div>
              <div className="text-sm text-brand-300 mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
