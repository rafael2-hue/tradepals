import { Clock, Wallet, FileText, Hourglass, Layers, LineChart } from "lucide-react";
import { Container } from "./ui/Container";
import { Eyebrow } from "./ui/Eyebrow";

const problems = [
  {
    icon: Clock,
    title: "Quoting eats your evenings",
    body: "You get home, then spend two hours writing quotes for free. Half of them never convert.",
  },
  {
    icon: Wallet,
    title: "Chasing payments is grim",
    body: "The job is done. The money is not. Weeks later you are still sending awkward texts.",
  },
  {
    icon: FileText,
    title: "Certificates pile up",
    body: "EICRs and BS 7671 forms at the kitchen table, when you should be off the clock.",
  },
  {
    icon: Hourglass,
    title: "Leads go cold",
    body: "You cannot quote on the spot, so the customer goes with whoever replies first.",
  },
  {
    icon: Layers,
    title: "Everything lives in three apps",
    body: "A notes app, a PDF tool, your bank. None of them talk to each other.",
  },
  {
    icon: LineChart,
    title: "Busy, but are you up?",
    body: "After materials and fuel, you have no clear view of what you actually made.",
  },
];

export default function ProblemSection() {
  return (
    <section className="bg-paper py-24 sm:py-28">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>The daily grind</Eyebrow>
          <h2 className="mt-5 font-display text-[clamp(2rem,4vw,2.9rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ink">
            Running a trade is hard enough
          </h2>
          <p className="mt-4 text-[18px] leading-relaxed text-muted">
            You are brilliant on the tools. It is the paperwork that eats your
            time and burns you out.
          </p>
        </div>

        <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {problems.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="group rounded-card border border-line bg-paper p-7 transition-all duration-300 hover:-translate-y-1 hover:border-ink/10 hover:shadow-soft"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-canvas text-ink ring-1 ring-line">
                <Icon className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <h3 className="mt-5 font-display text-[19px] font-semibold tracking-tight text-ink">
                {title}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">
                {body}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
