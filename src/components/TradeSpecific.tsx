import { ShieldCheck, Mic, ScanLine, PenLine } from "lucide-react";
import { Container } from "./ui/Container";
import { Eyebrow } from "./ui/Eyebrow";

const points = [
  {
    icon: ShieldCheck,
    title: "EICR, EIC and MEIWC",
    body: "The certificates you actually issue, to BS 7671, ready the moment a job is done.",
  },
  {
    icon: Mic,
    title: "Fill it by voice",
    body: "Read out your readings and notes. They drop into the right fields on the form.",
  },
  {
    icon: ScanLine,
    title: "Scan old paperwork",
    body: "Point your camera at an existing certificate and pull the details straight in.",
  },
  {
    icon: PenLine,
    title: "Sign and send on site",
    body: "Sign on your phone and send the PDF before you pack up the van.",
  },
];

export default function TradeSpecific() {
  return (
    <section className="bg-canvas py-24 sm:py-28">
      <Container>
        <div className="grid items-center gap-14 lg:grid-cols-2 lg:gap-16">
          <div>
            <Eyebrow>Built for electricians</Eyebrow>
            <h2 className="mt-5 font-display text-[clamp(2rem,4vw,2.9rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ink">
              Made for electrical work
            </h2>
            <p className="mt-4 text-[18px] leading-relaxed text-muted">
              TradePals knows the certificates and the language. Quoting,
              invoicing and getting paid then work for any trade.
            </p>
            <div className="mt-9 grid gap-7 sm:grid-cols-2">
              {points.map(({ icon: Icon, title, body }) => (
                <div key={title}>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-paper text-brand-600 ring-1 ring-line">
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                  </div>
                  <h3 className="mt-4 font-display text-[17px] font-semibold text-ink">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
                    {body}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mx-auto w-full max-w-[360px]">
            <div className="rounded-[40px] border border-ink/10 bg-ink p-2.5 shadow-lift">
              <div className="overflow-hidden rounded-[30px] bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/screenshots/live-session.png"
                  alt="The live camera session in TradePals"
                  className="block w-full"
                />
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
