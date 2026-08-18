import Link from "next/link";
import SiteThemeToggle from "@/components/marketing/SiteThemeToggle";
import { TopNavLinks, MobileNav } from "@/components/marketing/SiteNav";
import { SECTION_SHELL } from "@/components/marketing/Section";
import {
  CTA,
  COMPANY_LINKS,
  LEARN_LINKS,
  LEGAL_LINKS,
  PRODUCT_LINKS,
  resolveLinks,
  type MarketingLink,
} from "@/components/marketing/nav-data";
import { APP_STORE_URL } from "@/lib/links";

/**
 * Shared marketing chrome — the site-wide top bar + footer, rendered by the
 * (marketing) layout.
 *
 * Both read their links from `nav-data.ts`, so they cannot drift from each other.
 * Buttons follow the app hierarchy (CLAUDE.md #13): the primary CTA is an ONYX
 * fill with `text-paper` (never `text-white` — the token pair inverts in night
 * mode, WEB-307), and blue stays money-only, so there is no blue in the chrome
 * at all. Both bars line their content up on `SECTION_SHELL`, the same gutter
 * every section uses.
 *
 * Cut down with the homepage on 18 August 2026: the mega-menu became four flat
 * links (see SiteNav) and the footer's nine columns became four. Every page the
 * site has is still reachable from here — that is the constraint the trimming
 * had to respect, and the reason /partners/training-providers and
 * /training/funding still hold slots.
 */

export function SiteTopBar() {
  return (
    <header className="sticky top-0 z-50 bg-canvas/85 backdrop-blur">
      <div className={`${SECTION_SHELL} flex h-[64px] items-center gap-3`}>
        <Link href="/" className="flex shrink-0 items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- 22px static asset */}
          <img src="/logo.png" alt="TradePals logo" className="h-[22px] w-[22px] rounded-md" />
          <span className="text-[16px] font-semibold tracking-tight text-ink">TradePals</span>
        </Link>

        <TopNavLinks />

        {/* `whitespace-nowrap` + `shrink-0` throughout: without them these collapse
            to "Log / in" and "Get / started / free". */}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Link
            href={CTA.login.href}
            className="hidden whitespace-nowrap px-2.5 text-[13px] font-medium text-muted transition-colors hover:text-ink sm:block"
          >
            {CTA.login.label}
          </Link>
          <Link
            href={CTA.signup.href}
            className="whitespace-nowrap rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-paper transition-opacity hover:opacity-90"
          >
            {CTA.signup.label}
          </Link>

          <MobileNav />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  // Company carries the two machine surfaces, which resolve away until they ship.
  const company = resolveLinks(COMPANY_LINKS);

  return (
    <footer className="mt-auto border-t border-line bg-canvas">
      <div className={`${SECTION_SHELL} py-14`}>
        <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-5">
          {/* Brand */}
          <div className="max-w-xs lg:col-span-1">
            <Link href="/" className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- 22px static asset */}
              <img src="/logo.png" alt="TradePals logo" className="h-[22px] w-[22px] rounded-md" />
              <span className="text-[16px] font-semibold tracking-tight text-ink">TradePals</span>
            </Link>
            <p className="mt-3 text-[14px] leading-relaxed text-muted">
              Job management for UK electrical firms. Free to use. 3.9% only when an invoice is
              paid through the app.
            </p>
            <a
              href={APP_STORE_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-4 inline-block text-[14px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
            >
              Get the iOS app
            </a>
          </div>

          <FooterCol title="Product" links={PRODUCT_LINKS} />
          <FooterCol title="Learn" links={LEARN_LINKS} />
          <FooterCol title="Company" links={company} />
          <FooterCol title="Legal" links={LEGAL_LINKS} />
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-line pt-6 text-[13px] text-faint sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 TradePals. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <p className="font-medium text-muted">
              Built to BS 7671 (18th Edition) · Payments by Stripe · UK-built
            </p>
            <SiteThemeToggle />
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: MarketingLink[] }) {
  if (links.length === 0) return null;

  return (
    <div>
      <p className="text-[12.5px] font-medium text-faint">{title}</p>
      <ul className="mt-3 space-y-2.5">
        {links.map((l) => (
          <li key={l.href + l.label}>
            <Link
              href={l.href}
              className="text-[14px] font-medium text-muted transition-colors hover:text-ink"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
