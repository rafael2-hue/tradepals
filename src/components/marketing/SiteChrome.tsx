import Link from "next/link";
import SiteThemeToggle from "@/components/marketing/SiteThemeToggle";
import MegaMenu, { MobileMenu } from "@/components/marketing/MegaMenu";
// ViewToggleSlot is intentionally NOT mounted in the top bar yet — it returns when
// the machine view ships (plan §8.1). Keeping an inert control in a one-line bar
// just costs width.
import { SECTION_SHELL } from "@/components/marketing/Section";
import {
  CTA,
  DEMO_LINK,
  DEVELOPER_LINKS,
  EDUCATOR_LINKS,
  LEARN_LINKS,
  PARTNER_LINKS,
  LEGAL_LINKS,
  NAV_GROUPS,
  RESOURCE_LINKS,
  resolveGroups,
  resolveLinks,
  type MarketingLink,
} from "@/components/marketing/nav-data";
import { APP_STORE_URL } from "@/lib/links";

/**
 * Shared marketing chrome — the site-wide top bar + mega-footer, rendered by the
 * (marketing) layout (docs/marketing-site-v2.md §7 rows 1 and 15).
 *
 * Both read their links from `nav-data.ts`, so the footer columns are the same
 * outcome groups as the nav and cannot drift from it. Buttons follow the app
 * hierarchy (CLAUDE.md #13): the primary CTA is an ONYX fill with `text-paper`
 * (never `text-white` — the token pair inverts in night mode, WEB-307), and blue
 * stays money-only, so there is no blue in the chrome at all.
 *
 * Both bars line their content up on `SECTION_SHELL`, the same gutter every
 * section uses.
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

        <div className="ml-2 hidden lg:block">
          <MegaMenu />
        </div>

        {/* Right cluster: Log in + the one CTA. `Contact us` was removed (it lives in
            the footer) and the view toggle is hidden until the machine view actually
            ships — an inert 140px control was crowding the bar for no benefit.
            `whitespace-nowrap` + `shrink-0` throughout: without them these collapse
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
            className="whitespace-nowrap rounded-xl bg-ink px-4 py-2 text-[13px] font-semibold text-paper transition-opacity hover:opacity-90"
          >
            {CTA.signup.label}
          </Link>

          {/* Mobile: the same mega-menu data in one panel. */}
          <div className="lg:hidden">
            <MobileMenu />
          </div>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const groups = resolveGroups(NAV_GROUPS);
  const developers = resolveLinks(DEVELOPER_LINKS);
  const company = resolveLinks([...RESOURCE_LINKS, DEMO_LINK]);

  return (
    <footer className="mt-auto bg-canvas">
      <div className={`${SECTION_SHELL} py-16`}>
        <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-5">
          {/* Brand */}
          <div className="max-w-xs">
            <Link href="/" className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- 22px static asset */}
              <img src="/logo.png" alt="TradePals logo" className="h-[22px] w-[22px] rounded-md" />
              <span className="text-[16px] font-semibold tracking-tight text-ink">TradePals</span>
            </Link>
            <p className="mt-3 text-[14px] leading-relaxed text-muted">
              Job management for UK electrical firms. Jobs, schedule, team, certificates, quotes and
              invoices, run from one job record.
            </p>
            <p className="mt-3 text-[14px] leading-relaxed text-muted">
              Free to use. 3.9% only when an invoice is paid through the app.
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

          {/* The same outcome columns as the nav */}
          {groups.map((g) => (
            <FooterCol key={g.key} title={g.title} links={g.links} />
          ))}

          {/* Second row — aligned under the outcome columns on desktop */}
          <div className="hidden lg:block" aria-hidden />
          <FooterCol title="Learn" links={LEARN_LINKS} />
          <FooterCol title="Educators" links={EDUCATOR_LINKS} />
          <FooterCol title="Partners" links={PARTNER_LINKS} />
          {developers.length > 0 ? <FooterCol title="Developers" links={developers} /> : null}
          <FooterCol title="Company" links={company} />
          <FooterCol title="Legal" links={LEGAL_LINKS} />
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-line pt-6 text-[13px] text-faint sm:flex-row sm:items-center sm:justify-between">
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
