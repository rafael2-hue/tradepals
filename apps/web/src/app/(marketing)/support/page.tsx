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
          {/* Packages since 30 September 2026 (lib/packages.ts). */}
          <h2 className="mb-3 text-[18px] font-semibold text-ink">What TradePals costs.</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              Two monthly packages: Certify at £29 plus VAT (Capture, every certificate type, 30 certificates a
              month, one user) and Business at £59 plus VAT (everything, unlimited certificates, the whole team).
            </li>
            <li>You choose, change or cancel your package in the app under Settings, Plan &amp; payments.</li>
            <li>
              When a customer pays an invoice by card through the app, we take 3.9% of it. You see the fee and
              your net figure on the invoice before you send it.
            </li>
            <li>
              If the customer pays you in cash or by bank transfer, you mark the invoice paid and
              there is no fee.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-[18px] font-semibold text-ink">Here is how the main parts work.</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <strong className="font-semibold text-ink">Quotes:</strong> describe the work out loud
              on site and the quote comes back as labour and material lines you can edit, then send
              it to the customer by email.
            </li>
            <li>
              <strong className="font-semibold text-ink">Invoices:</strong> the invoice follows the
              quote, and the customer gets a link to pay by card.
            </li>
            <li>
              <strong className="font-semibold text-ink">Certificates:</strong> fill an EICR on site
              by voice or from a photo of the board, review every line, then sign it off and
              download the PDF before you leave.
            </li>
            <li>
              <strong className="font-semibold text-ink">The network:</strong> pass on a job you
              cannot take, set your cut when you pass it, and earn it when the customer pays.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-[18px] font-semibold text-ink">You manage your account inside the app.</h2>
          <p>
            You can update your business details, payment setup and accounting connections from
            Settings inside the app. To delete your account and associated data, go to Settings,
            then Delete Account.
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
