import { FEE_LABEL } from "@/lib/fees";
import { PLAN } from "@/lib/subscription";
import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = {
  title: "Support | TradePals",
  description:
    "Get help with TradePals. Contact our support team, or learn how to quote, invoice and certify.",
};

/**
 * Support — moved into the `(marketing)` route group 2026-07-30. Route groups do not
 * affect URLs, so this is still `/support`; it now inherits `SiteTopBar` + `SiteFooter`
 * like every other public page.
 *
 * Why it moved: the verification gate (`scripts/verify-marketing.mjs`) found this page
 * rendering with NO site header at any width — you could reach it and then had no way
 * back except a hand-rolled "← Back to home" link. It was also the last page painting
 * raw Tailwind greys (`text-gray-600`, `bg-gray-50`) and brand-blue links, both of
 * which break CLAUDE.md rules #14 (tokens only) and #2 (blue is money-only).
 * Everything below now uses semantic tokens, so it follows the theme toggle.
 */
export default function Support() {
  const email = COMPANY.contactEmail;

  return (
    <main className="mx-auto max-w-[700px] flex-1 px-5 py-16 sm:px-6 sm:py-24">
      <h1 className="text-[32px] font-bold tracking-tight text-ink sm:text-[40px]">Support</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        Need a hand? A person reads every email.
      </p>

      {/* Primary contact — kept prominent so it is the first thing reviewers and users see. */}
      <div className="mt-10 rounded-2xl border border-line bg-paper p-6 sm:p-8">
        {/* Every H2 on this site is a full sentence ending in a period
            (docs/marketing-site-v2.md §4). These five were bare labels — "Contact us",
            "Pricing", "Getting started" — which read as a different site from every
            other page. */}
        <h2 className="text-[18px] font-semibold text-ink">Email us and a person will reply.</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          Email our team and we will get back to you, usually within one business day.
        </p>
        <a
          href={`mailto:${email}`}
          className="mt-4 inline-flex items-center justify-center rounded-xl bg-ink px-6 py-3 text-[15px] font-medium text-paper transition-opacity hover:opacity-90"
        >
          {email}
        </a>
      </div>

      <div className="mt-12 space-y-8 text-[15px] leading-relaxed text-muted">
        <section>
          <h2 className="mb-3 text-[18px] font-semibold text-ink">What TradePals costs.</h2>
          <p>
            TradePals is {PLAN.price} a month for the whole firm, after a {PLAN.trialDays}-day free trial. Invoices paid
            by card through the app carry {FEE_LABEL} to cover what Stripe charges, shown before you send. Cash and
            bank transfer carry none. Change your card or cancel any time in Settings, under Payments.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-[18px] font-semibold text-ink">Here is how the main parts work.</h2>
          <p>
            Say the job and the quote comes back as lines you can edit and send, and the invoice follows it with a
            link to pay by card. Certificates fill on site by voice or from a photo, and you review and sign before
            you leave.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-[18px] font-semibold text-ink">You manage your account inside the app.</h2>
          <p>
            Business details, payment setup and accounting connections are all in Settings. To delete
            your account and its data, go to Settings, then Delete Account.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-[18px] font-semibold text-ink">Privacy and terms live here.</h2>
          <p>
            Read our{" "}
            <Link
              href="/privacy"
              className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink"
            >
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link
              href="/terms"
              className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink"
            >
              Terms of Use
            </Link>
            . For any privacy request, email{" "}
            <a
              href={`mailto:${email}`}
              className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink"
            >
              {email}
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
