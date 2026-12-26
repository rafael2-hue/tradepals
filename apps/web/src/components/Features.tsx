import { FEE_LABEL } from "@/lib/fees";
import {
  Send,
  CreditCard,
  ShieldCheck,
  Users,
  RefreshCw,
  SlidersHorizontal,
  Check,
} from "@/lib/icons";
import { Container } from "./ui/Container";
import { Eyebrow } from "./ui/Eyebrow";

const showcase = [
  "Voice, photos, or a live camera session",
  "A branded, itemised quote in minutes",
  "Your customer accepts in one tap",
];

const features = [
  {
    icon: Send,
    title: "Your own quote link",
    body: "Share one link. Customers describe the job themselves, and a ready-made quote drops straight into your app.",
  },
  {
    icon: CreditCard,
    title: "Invoices and payments",
    body: `Send an invoice in a tap. Customers pay by card or Apple Pay. ${FEE_LABEL} on card payments, to cover what Stripe charges.`,
  },
  {
    icon: ShieldCheck,
    title: "Certificates built in",
    body: "EICR, EIC and MEIWC to BS 7671. Fill them by voice, sign on site, and send the PDF before you leave.",
  },
  {
    icon: Users,
    title: "Pass on the jobs you cannot take",
    body: "Too far or too busy? Hand the lead to a trusted mate through the Network and take a cut when it lands.",
  },
  {
    icon: RefreshCw,
    title: "Synced with your books",
    body: "Connect FreeAgent, Xero or QuickBooks. Your invoices flow straight through, so nothing gets re-typed.",
  },
  {
    icon: SlidersHorizontal,
    title: "Trained on your prices",
    body: "Set your rates and services once. Every quote comes out priced the way you would price it yourself.",
  },
];

export default function Features() {
  return (
    <section id="features" className="bg-paper py-24 sm:py-28">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>What it does</Eyebrow>
          <h2 className="mt-5 font-display text-[clamp(2rem,4vw,2.9rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ink">
            The whole job, in one app
          </h2>
          <p className="mt-4 text-[18px] leading-relaxed text-muted">
            Quote, invoice, certify and get paid. No forms to fill, no second
            app to open.
          </p>
        </div>

        {/* Showcase */}
        <div className="mt-16 grid items-center gap-12 rounded-card border border-line bg-canvas p-8 sm:p-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-[12px] font-semibold uppercase tracking-wider text-brand-600">
              AI quoting
            </span>
            <h3 className="mt-4 font-display text-[clamp(1.6rem,3vw,2.1rem)] font-bold tracking-tight text-ink">
              Quoting that does itself
            </h3>
            <p className="mt-4 text-[16px] leading-relaxed text-muted">
              Talk through the job or take a few photos. The AI writes a clear,
              priced quote with your branding. You check it and send.
            </p>
            <ul className="mt-7 space-y-3">
              {showcase.map((p) => (
                <li key={p} className="flex items-center gap-3 text-[15px] font-medium text-ink">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-500 text-white">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="mx-auto w-full max-w-[320px]">
            <div className="rounded-[40px] border border-ink/10 bg-ink p-2.5 shadow-lift">
              <div className="overflow-hidden rounded-[30px] bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/screenshots/manual-quote.png"
                  alt="Building a quote in the TradePals app"
                  className="block w-full"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Grid */}
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="group rounded-card border border-line bg-paper p-7 transition-all duration-300 hover:-translate-y-1 hover:border-ink/10 hover:shadow-soft"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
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
