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
        Need a hand? We are here to help you get the most out of TradePals.
      </p>

      {/* Primary contact — kept prominent so it is the first thing reviewers and users see. */}
      <div className="mt-10 rounded-2xl border border-line bg-paper p-6 sm:p-8">
        <h2 className="text-[18px] font-semibold text-ink">Contact us</h2>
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
          {/* WEB-326: PAYG pivot — no subscription plans, nothing to manage or cancel. */}
          <h2 className="mb-3 text-[18px] font-semibold text-ink">Pricing</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>TradePals is free to use. There are no subscription plans and nothing to cancel.</li>
            <li>
              You pay a small fee only when a customer pays an invoice through the app — it is shown
              on your invoices and payouts.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-[18px] font-semibold text-ink">Getting started</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <strong className="font-semibold text-ink">Quotes:</strong> share your quote link and
              customers describe the job themselves. Every lead lands in your app, priced and ready.
            </li>
            <li>
              <strong className="font-semibold text-ink">Invoices:</strong> create an invoice in
              seconds and take card payment on the spot.
            </li>
            <li>
              <strong className="font-semibold text-ink">Certificates:</strong> complete an EICR on
              site and export a compliant report before you leave.
            </li>
            <li>
              <strong className="font-semibold text-ink">Pass and Earn:</strong> pass on a job you
              cannot take and earn a commission when the customer pays.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-[18px] font-semibold text-ink">Manage your account</h2>
          <p>
            You can update your business details, payment setup and accounting connections from
            Settings inside the app. To delete your account and associated data, go to Settings,
            then Delete Account.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-[18px] font-semibold text-ink">Privacy and terms</h2>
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
