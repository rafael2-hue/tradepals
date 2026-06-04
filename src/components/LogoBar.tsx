const logos = [
  { name: "NICEIC", width: "w-20" },
  { name: "Gas Safe", width: "w-20" },
  { name: "Checkatrade", width: "w-24" },
  { name: "MCS", width: "w-14" },
  { name: "NAPIT", width: "w-16" },
  { name: "TrustMark", width: "w-20" },
];

export default function LogoBar() {
  return (
    <section className="py-12 border-b border-charcoal-100">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-5">
          {logos.map((logo) => (
            <div
              key={logo.name}
              className={`flex items-center justify-center ${logo.width} h-10`}
            >
              <span className="text-[15px] font-bold text-charcoal-300 tracking-wide">
                {logo.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
