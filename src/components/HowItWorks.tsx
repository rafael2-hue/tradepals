import { Mic, Sparkles, CreditCard, ShieldCheck } from "lucide-react";
import { Container } from "./ui/Container";
import { Eyebrow } from "./ui/Eyebrow";

const steps = [
  {
    n: "01",
    icon: Mic,
    title: "Speak the job",
    body: "On site, record a quick voice note or snap a few photos. Or send the customer your quote link and let them do it.",
  },
  {
    n: "02",
    icon: Sparkles,
    title: "Get a priced quote",
    body: "The AI turns it into a clear, branded quote in minutes. Your customer accepts it in one tap.",
  },
  {
    n: "03",
    icon: CreditCard,
    title: "Send it, get paid",
    body: "One tap sends the invoice. The customer pays by card or Apple Pay. The money lands in your account.",
  },
  {
    n: "04",
    icon: ShieldCheck,
    title: "Certify and close",
    body: "Fill the BS 7671 certificate by voice, sign it on site, and send it. The job is done.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-canvas py-24 sm:py-28">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-5 font-display text-[clamp(2rem,4vw,2.9rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ink">
            Four steps. No admin.
          </h2>
          <p className="mt-4 text-[18px] leading-relaxed text-muted">
            From the first voice note to a signed certificate, TradePals carries
            the whole job.
          </p>
        </div>

        <div className="mt-16 grid gap-5 lg:grid-cols-4">
          {steps.map(({ n, icon: Icon, title, body }) => (
            <div key={n} className="rounded-card border border-line bg-paper p-7">
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <span className="font-display text-[16px] font-bold tracking-[0.2em] text-line">
                  {n}
                </span>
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
