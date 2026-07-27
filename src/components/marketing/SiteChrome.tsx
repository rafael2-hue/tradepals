import Link from "next/link";
import SiteThemeToggle from "@/components/marketing/SiteThemeToggle";

/**
 * Shared marketing chrome (the site-wide nav + footer, rendered by the
 * (marketing) layout). Built on the app design system (CLAUDE.md): onyx
 * `text-ink` / `bg-ink`, hairline `border-line`, one tight near-square radius,
 * blue reserved for money only. The nav is section 1 of the landing blueprint;
 * the footer is section 9 (logo + newsletter left · links / social / legal right).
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

        {/* Contact us CTA (right) */}
        <div className="ml-auto lg:ml-0">
          <Link
            href="/support"
            className="rounded-lg bg-ink px-4 py-2 text-[14px] font-semibold text-paper shadow-soft transition-opacity hover:opacity-90"
          >
            Contact us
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
        <div className="grid gap-10 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
          {/* Logo + newsletter + social (left) */}
          <div className="max-w-sm">
            <Link href="/" className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- 22px static asset */}
              <img src="/logo.png" alt="TradePals logo" className="h-[22px] w-[22px] rounded-md" />
              <span className="text-[16px] font-semibold tracking-tight text-ink">TradePals</span>
            </Link>
            <p className="mt-3 text-[14px] leading-relaxed text-muted">
              The workflow tool for electricians. Quote, certify and get paid from your pocket.
            </p>

            {/* Newsletter input (placeholder — routes to Support until a list is wired up) */}
            <form action="/support" className="mt-5">
              <label htmlFor="newsletter-email" className="text-[12px] font-medium text-faint">
                Get product updates
              </label>
              <div className="mt-1.5 flex max-w-xs items-center gap-2">
                <input
                  id="newsletter-email"
                  type="email"
                  name="email"
                  required
                  placeholder="you@company.co.uk"
                  aria-label="Email address"
                  className="h-9 w-full rounded-lg border border-line bg-paper px-3 text-[13px] text-ink outline-none transition-colors placeholder:text-faint focus:border-ink/40"
                />
                <button
                  type="submit"
                  className="h-9 shrink-0 rounded-lg bg-ink px-3.5 text-[13px] font-semibold text-paper transition-opacity hover:opacity-90"
                >
                  Subscribe
                </button>
              </div>
            </form>

            <div className="mt-6 flex items-center gap-2">
              <SocialLinks />
              <span className="ml-1">
                <SiteThemeToggle />
              </span>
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

/** Social icon links (placeholder hrefs — set the real profiles before launch). */
function SocialLinks() {
  const cls =
    "flex h-8 w-8 items-center justify-center rounded-md border border-line bg-paper text-muted shadow-button transition-colors hover:text-ink";
  return (
    <div className="flex items-center gap-2">
      <a href="#" aria-label="TradePals on X" className={cls}>
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden>
          <path d="M13.6 3h2.3l-5.02 5.73L17 17h-4.62l-3.2-4.2L5.5 17H3.2l5.37-6.13L3 3h4.73l2.9 3.84L13.6 3zm-.8 12.6h1.27L7.02 4.32H5.66l7.14 11.28z" />
        </svg>
      </a>
      <a href="#" aria-label="TradePals on Instagram" className={cls}>
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
          <rect x="3.5" y="3.5" width="13" height="13" rx="4" />
          <circle cx="10" cy="10" r="3.1" />
          <circle cx="14" cy="6" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      </a>
      <a href="#" aria-label="TradePals on LinkedIn" className={cls}>
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden>
          <path d="M4.98 3.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3zM3.6 8h2.8v8.5H3.6V8zm4.6 0h2.68v1.16h.04c.37-.7 1.28-1.44 2.64-1.44 2.82 0 3.34 1.86 3.34 4.28v4.5h-2.8v-3.99c0-.95-.02-2.17-1.32-2.17-1.32 0-1.52 1.03-1.52 2.1v4.06H8.2V8z" />
        </svg>
      </a>
    </div>
  );
}
