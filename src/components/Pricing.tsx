"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { Container } from "./ui/Container";
import { Eyebrow } from "./ui/Eyebrow";

const plans = [
  {
    name: "Core",
    tagline: "Everything you need to quote, invoice and get paid.",
    monthly: "19.99",
    yearly: "199.99",
    features: [
      "AI voice and photo quoting",
      "Your own customer quote link",
      "Invoices with card and Apple Pay",
      "Flat 2.9% on payments, no monthly fee",
      "Accounting sync with FreeAgent, Xero and QuickBooks",
      "Lead passing on the Network",
    ],
    popular: false,
  },
  {
    name: "Grow",
    tagline: "For busy sparks who live in the app.",
    monthly: "39.99",
    yearly: "399.99",
    features: [
      "Everything in Core",
      "Unlimited quotes",
      "BS 7671 certificates (EICR, EIC, MEIWC)",
      "Live AI camera quoting",
      "Priority support",
    ],
    popular: true,
  },
];

export default function Pricing() {
  const [annual, setAnnual] = useState(false);

  return (
    <section id="pricing" className="bg-canvas py-24 sm:py-28">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>Pricing</Eyebrow>
          <h2 className="mt-5 font-display text-[clamp(2rem,4vw,2.9rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ink">
            Simple pricing. Free to try.
          </h2>
          <p className="mt-4 text-[18px] leading-relaxed text-muted">
            Start with a free trial. No card needed. You only pay the 2.9% when a
            customer pays you.
          </p>

          <div className="mt-8 inline-flex items-center gap-1 rounded-full border border-line bg-paper p-1">
            <button
              onClick={() => setAnnual(false)}
              className={cn(
                "rounded-full px-4 py-1.5 text-[14px] font-medium transition-colors",
                !annual ? "bg-ink text-white" : "text-muted hover:text-ink",
              )}
            >
              Monthly
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={cn(
                "rounded-full px-4 py-1.5 text-[14px] font-medium transition-colors",
                annual ? "bg-ink text-white" : "text-muted hover:text-ink",
              )}
            >
              Yearly
              <span className={cn("ml-1.5", annual ? "text-brand-300" : "text-brand-500")}>
                2 months free
              </span>
            </button>
          </div>
        </div>

        <div className="mx-auto mt-14 grid max-w-3xl gap-6 sm:grid-cols-2">
          {plans.map((p) => (
            <div
              key={p.name}
              className={cn(
                "relative flex flex-col rounded-card border bg-paper p-8",
                p.popular ? "border-ink shadow-lift" : "border-line",
              )}
            >
              {p.popular && (
                <span className="absolute -top-3 right-7 rounded-full bg-brand-500 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white">
                  Most popular
                </span>
              )}
              <h3 className="font-display text-[22px] font-bold tracking-tight text-ink">
                {p.name}
              </h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
                {p.tagline}
              </p>

              <div className="mt-6 flex items-baseline gap-1.5">
                <span className="font-display text-[44px] font-bold tracking-tight text-ink">
                  £{annual ? p.yearly : p.monthly}
                </span>
                <span className="text-[15px] text-muted">
                  /{annual ? "year" : "month"}
                </span>
              </div>

              <a
                href="#get-started"
                className={cn(
                  "mt-7 inline-flex h-12 items-center justify-center rounded-full text-[15px] font-medium transition-all duration-200 hover:-translate-y-0.5",
                  p.popular
                    ? "bg-brand-500 text-white shadow-soft hover:bg-brand-600"
                    : "border border-line bg-paper text-ink hover:bg-canvas",
                )}
              >
                Start free trial
              </a>

              <ul className="mt-8 space-y-3.5">
                {p.features.map((f) => (
                  <li
                    key={f}
                    className="flex items-start gap-3 text-[15px] leading-relaxed text-ink"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="mt-8 text-center text-[14px] text-faint">
          Billed through the App Store in GBP. Cancel anytime.
        </p>
      </Container>
    </section>
  );
}
