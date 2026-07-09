import { Container } from "./ui/Container";

const stats = [
  {
    value: "Minutes",
    label: "From a voice note to a quote your customer can accept.",
  },
  {
    value: "3.9%",
    label: "Flat fee on card payments. No monthly card machine charges.",
  },
  {
    value: "BS 7671",
    label: "Electrical certificates built in. Fill by voice, sign on site.",
  },
  {
    value: "£0",
    label: "Deposits held. Your money goes straight to your account.",
  },
];

export default function StatsBar() {
  return (
    <section className="bg-ink py-16 text-paper sm:py-20">
      <Container>
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {stats.map((s) => (
            <div key={s.value}>
              <div className="font-display text-3xl font-bold tracking-tight sm:text-[34px]">
                {s.value}
              </div>
              <div className="mt-2.5 text-[15px] leading-relaxed text-white/55">
                {s.label}
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
