import Link from "next/link";
import DemoFullScreenButton from "@/components/marketing/DemoFullScreenButton";
import SiteThemeToggle from "@/components/marketing/SiteThemeToggle";
import { APP_LOGIN_URL, APP_SIGNUP_URL } from "@/lib/links";

/**
 * WEB-325 — shared chrome for the one-pager marketing site (mocks 01 + 06-11
 * in docs/site-mockup/one-pager): the topbar wordmark/tagline/CTAs and the
 * single-row footer with the pill nav. Distinct from the old WEB-315 homepage
 * chrome (MarketingNav / MarketingFooter), which stays in the tree unused.
 */

export function SiteTopBar() {
  return (
    <header className="flex h-[58px] flex-none items-center gap-3.5 px-6 lg:px-7">
      <Link href="/" className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- 22px static asset, no optimisation needed */}
        <img src="/logo.png" alt="TradePals logo" className="h-[22px] w-[22px] rounded-md" />
        <span className="text-[15px] font-semibold tracking-tight text-ink">TradePals</span>
      </Link>
      <p className="hidden border-l border-line pl-3.5 text-[13px] font-medium text-muted lg:block">
        The workflow tool for electricians
      </p>
      <div className="ml-auto flex items-center gap-[18px]">
        <DemoFullScreenButton />
        <Link href={APP_LOGIN_URL} className="hidden text-[13px] font-medium text-muted hover:text-ink lg:block">
          Log in
        </Link>
        <Link
          href={APP_SIGNUP_URL}
          className="rounded-[9px] bg-ink px-[15px] py-2 text-[13px] font-semibold text-paper"
        >
          <span className="lg:hidden">Get started</span>
          <span className="hidden lg:inline">Get started free</span>
        </Link>
      </div>
    </header>
  );
}

const PILL =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-paper px-[13px] py-[5.5px] text-xs font-medium text-muted shadow-button hover:text-ink";

export function SiteFooter() {
  return (
    <footer className="flex flex-none flex-col items-center gap-2.5 px-6 py-3.5 text-xs font-medium text-faint lg:h-[50px] lg:flex-row lg:gap-2 lg:px-7 lg:py-0">
      {/* Desktop-only left line (mock 01) */}
      <p className="hidden items-center gap-2 lg:flex">
        <span className="font-medium text-muted">Built to BS 7671 (18th Edition)</span>
        <span className="text-line">·</span>
        <span className="font-medium text-muted">Payments by Stripe</span>
        <span className="text-line">·</span>
        UK-built
      </p>
      <nav className="flex flex-wrap items-center justify-center gap-2 lg:ml-auto">
        <SiteThemeToggle />
        <Link href="/about" className={PILL}>
          About us
        </Link>
        <Link href="/whats-new" className={PILL}>
          <span className="h-1.5 w-1.5 rounded-full bg-green-600" />
          What&apos;s new
        </Link>
        <Link href="/pricing" className={PILL}>
          Pricing
        </Link>
        <Link href="/support" className={PILL}>
          Support
        </Link>
        <span className="hidden items-center whitespace-nowrap pl-2.5 lg:flex">
          <Link href="/privacy" className="hover:text-muted">
            Privacy
          </Link>
          <span className="px-1 text-line">·</span>
          <Link href="/terms" className="hover:text-muted">
            Terms
          </Link>
        </span>
      </nav>
      {/* Mobile-only wrapped bottom line (mock 06) */}
      <p className="flex items-center gap-2 lg:hidden">
        <span className="font-medium text-muted">Built to BS 7671</span>
        <span className="text-line">·</span>
        <span className="font-medium text-muted">Payments by Stripe</span>
        <span className="text-line">·</span>
        <Link href="/privacy" className="hover:text-muted">
          Privacy
        </Link>
        <span className="text-line">·</span>
        <Link href="/terms" className="hover:text-muted">
          Terms
        </Link>
      </p>
    </footer>
  );
}
