import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "@/lib/icons";
import { APP_SIGNUP_URL } from "@/lib/links";

export const metadata: Metadata = {
  title: "Pricing | TradePals",
  description:
    "TradePals is free. Every tool, every certificate, your whole team. We take 3.9% when an invoice is paid through the app. That's the whole price list.",
};

/**
 * Pricing (WEB-325, mock 09) — a single split card: the free "whole tool"
 * panel left, the solid-blue pay-as-you-go fee panel right. Blue is the
 * money colour and this page is the one marketing surface that uses it.
 */
const FEATURES = [
  "Quotes, typed or by voice",
  "Invoices with card payment",
  "EICR, EIC & Minor Works",
  "PAT, fire alarm, emergency lighting & EV certs",
  "Test results & 9 calculators",
  "RAMS packs",
  "Jobs, schedule & customers",
  "SPARK, the office assistant",
  "Your whole team, roles included",
  "Phone app + web app",
];

export default function PricingPage() {
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-[1040px] px-6 pb-[70px] pt-[38px]">
        <p className="pb-2.5 text-[12.5px] font-semibold text-faint">Pricing</p>
        <h1 className="pb-2.5 text-[31px] font-bold tracking-tight text-ink">
          You only pay when you get paid.
        </h1>
        <p className="max-w-[740px] text-[15px] leading-relaxed text-muted">
          TradePals is free. Every tool, every certificate, your whole team. We take 3.9% when
          an invoice is paid through the app. That&apos;s the whole price list.
        </p>

        <div className="mt-[30px] flex flex-col overflow-hidden rounded-[16px] border border-line shadow-[0_10px_30px_rgba(13,13,13,0.05)] lg:flex-row">
          {/* The free whole-tool panel */}
          <div className="flex flex-[4] flex-col p-6">
            <p className="text-[14.5px] font-semibold text-ink">The whole tool</p>
            <p className="pb-3.5 pt-1 text-[12.5px] text-muted">
              Everything included, for everyone on the firm
            </p>
            <p className="pt-2 text-[46px] font-bold leading-none tracking-[-1.2px] text-ink">
              £0
            </p>
            <p className="pt-1.5 text-[13.5px] font-medium leading-normal text-muted">
              per month. No subscription, no seats, no tiers.
            </p>
            <ul className="grid gap-x-[22px] pb-[22px] pt-3.5 sm:grid-cols-2">
              {FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2 py-[4.5px] text-[13px] text-ink">
                  <Check className="mt-0.5 h-3.5 w-3.5 flex-none text-green-600" />
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href={APP_SIGNUP_URL}
              className="mt-auto self-start rounded-[10px] border border-line px-7 py-2.5 text-[13px] font-semibold text-ink shadow-button"
            >
              Get started free
            </Link>
          </div>

          {/* The pay-as-you-go fee panel — money blue */}
          <div className="flex min-w-0 flex-1 flex-col bg-brand-500 px-[18px] py-[22px] text-white">
            <p className="pb-4 text-[11.5px] font-semibold text-white/80">Pay as you go</p>
            <p className="text-[38px] font-bold leading-none tracking-[-1px]">3.9%</p>
            <p className="pb-3.5 pt-1 text-[13px] font-medium text-white/90">per paid invoice</p>
            <p className="pb-4 text-xs leading-[1.58] text-white/80">
              *Taken automatically when your customer pays by card, before the money is released
              to your bank. Full details on the Support page.
            </p>
            <Link
              href={APP_SIGNUP_URL}
              className="mt-auto rounded-[9px] bg-white px-1.5 py-2.5 text-center text-[13px] font-semibold text-brand-500"
            >
              Start invoicing
            </Link>
          </div>
        </div>

        <div className="flex flex-col gap-3 px-1 pt-[26px] text-[13px] text-muted sm:flex-row sm:gap-[26px]">
          <span>
            <span className="font-semibold text-ink">Quiet month?</span> Pay nothing.
          </span>
          <span>
            <span className="font-semibold text-ink">Paid by bank transfer or cash?</span> No
            fee.
          </span>
          <span>
            <span className="font-semibold text-ink">Payments by Stripe.</span> Money released
            straight to your bank.
          </span>
        </div>
      </div>
    </main>
  );
}
