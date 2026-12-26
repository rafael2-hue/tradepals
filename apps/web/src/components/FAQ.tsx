"use client";

import { FEE_LABEL } from "@/lib/fees";
import { PLAN } from "@/lib/subscription";
import { useState } from "react";
import { ChevronDown } from "@/lib/icons";
import { cn } from "@/lib/cn";
import { Container } from "./ui/Container";
import { Eyebrow } from "./ui/Eyebrow";

const faqs = [
  {
    q: "Who is TradePals for?",
    a: "UK electricians, from sole traders to small firms. If you spend your days on the tools and your evenings on admin, it is built for you.",
  },
  {
    q: "How does the quoting work?",
    a: "Record a voice note or take a few photos on site. The AI writes a clear, priced, branded quote in minutes. You check it and send it, and your customer accepts in one tap.",
  },
  {
    q: "Can my customers quote themselves?",
    a: "Yes. Share your own quote link. The customer describes the job, and a ready-made quote lands in your app for you to review and send.",
  },
  {
    q: "Which certificates can it do?",
    a: "Electrical certificates to BS 7671: EICR, EIC and MEIWC. Fill them by voice, scan an old certificate to pull details in, then sign and send on site.",
  },
  {
    q: "How do payments work?",
    a: `Send an invoice in a tap. Customers pay by card or Apple Pay through Stripe. Card payments carry ${FEE_LABEL}, to cover what Stripe charges, and the money lands straight in your bank account.`,
  },
  {
    q: "What does TradePals cost?",
    a: `${PLAN.price} a month for your whole firm, after a ${PLAN.trialDays}-day free trial. Cancel any time.`,
  },
  {
    q: "Is my data safe?",
    a: "Yes. Your data is encrypted and handled under UK GDPR. You can export or delete your account from inside the app at any time.",
  },
  {
    q: "Do I need to be VAT registered?",
    a: "No. TradePals works whether you are VAT registered or not, and applies VAT correctly when you are.",
  },
];

export default function FAQ() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="bg-paper py-24 sm:py-28">
      <Container className="max-w-3xl">
        <div className="text-center">
          <Eyebrow>FAQ</Eyebrow>
          <h2 className="mt-5 font-display text-[clamp(2rem,4vw,2.9rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ink">
            Common questions
          </h2>
        </div>

        <div className="mt-14 space-y-3">
          {faqs.map((faq, i) => {
            const isOpen = open === i;
            return (
              <div
                key={faq.q}
                className={cn(
                  "rounded-2xl border bg-paper transition-colors",
                  isOpen ? "border-ink/15" : "border-line",
                )}
              >
                <button
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                >
                  <span className="font-display text-[17px] font-semibold text-ink">
                    {faq.q}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-5 w-5 shrink-0 text-faint transition-transform duration-300",
                      isOpen && "rotate-180",
                    )}
                  />
                </button>
                <div
                  className={cn(
                    "grid transition-all duration-300 ease-out",
                    isOpen
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0",
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="px-6 pb-5 text-[15px] leading-relaxed text-muted">
                      {faq.a}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
