import Link from "next/link";
import SiteThemeToggle from "@/components/marketing/SiteThemeToggle";
import { APP_SIGNUP_URL } from "@/lib/links";

/**
 * Shared marketing chrome (the site-wide nav + footer, rendered by the
 * (marketing) layout). Built on the app design system (CLAUDE.md): onyx
 * `text-ink` / `bg-ink`, hairline `border-line`, one tight near-square radius,
 * blue reserved for money only. The nav is section 1 of the landing blueprint;
 * the footer is section 9.
 */

const NAV_LINKS = [
  { label: "Features", href: "/#features" },
  { label: "Why us", href: "/#why" },
  { label: "Reviews", href: "/#reviews" },
  { label: "FAQ", href: "/#faq" },
  { label: "Pricing", href: "/pricing" },
];

export function SiteTopBar() {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-paper/80 backdrop-blur">
      <div className="mx-auto flex h-[60px] w-full max-w-6xl items-center gap-4 px-6 sm:px-10">
        {/* Logo (left) */}
        <Link href="/" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- 22px static asset */}
          <img src="/logo.png" alt="TradePals logo" className="h-[22px] w-[22px] rounded-md" />
          <span className="text-[16px] font-semibold tracking-tight text-ink">TradePals</span>
        </Link>

        {/* Links (center) */}
        <nav className="mx-auto hidden items-center gap-8 lg:flex">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              className="text-[14px] font-medium text-muted transition-colors hover:text-ink"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        {/* Contact us / Get started (right) */}
        <div className="ml-auto flex items-center gap-4 lg:ml-0">
          <Link
            href="/support"
            className="hidden text-[14px] font-medium text-muted transition-colors hover:text-ink sm:block"
          >
            Contact us
          </Link>
          <Link
            href={APP_SIGNUP_URL}
            className="rounded-lg bg-ink px-4 py-2 text-[14px] font-semibold text-paper shadow-soft transition-opacity hover:opacity-90"
          >
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}

const FOOTER_COLS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/#features" },
      { label: "Pricing", href: "/pricing" },
      { label: "What's new", href: "/whats-new" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About us", href: "/about" },
      { label: "Support", href: "/support" },
      { label: "Contact us", href: "/support" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-canvas">
      <div className="mx-auto w-full max-w-6xl px-6 py-14 sm:px-10">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          {/* Logo + tagline (left) */}
          <div className="max-w-xs">
            <Link href="/" className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- 22px static asset */}
              <img src="/logo.png" alt="TradePals logo" className="h-[22px] w-[22px] rounded-md" />
              <span className="text-[16px] font-semibold tracking-tight text-ink">TradePals</span>
            </Link>
            <p className="mt-3 text-[14px] leading-relaxed text-muted">
              The workflow tool for electricians. Quote, certify and get paid from your pocket.
            </p>
            <div className="mt-5">
              <SiteThemeToggle />
            </div>
          </div>

          {/* Link columns (right) */}
          {FOOTER_COLS.map((col) => (
            <div key={col.title}>
              <p className="text-[12px] font-semibold uppercase tracking-wide text-faint">{col.title}</p>
              <ul className="mt-3 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label + l.href}>
                    <Link href={l.href} className="text-[14px] font-medium text-muted transition-colors hover:text-ink">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Legal / credits row */}
        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-line pt-6 text-[13px] text-faint sm:flex-row">
          <p>© 2026 TradePals. All rights reserved.</p>
          <p className="font-medium text-muted">Built to BS 7671 (18th Edition) · Payments by Stripe · UK-built</p>
        </div>
      </div>
    </footer>
  );
}
