import { SiteTopBar, SiteFooter } from "@/components/marketing/SiteChrome";
import MarketingShell from "@/components/marketing/MarketingShell";

/**
 * The marketing surface (WEB-313/325) — the logged-out apex, isolated in this
 * route group so it stays extractable (docs/marketing-site.md). Route groups
 * don't affect URLs: the homepage below is still `/`.
 *
 * The surface defaults to light (docs/marketing-site-v2.md §5) via
 * `MarketingShell`, which scopes the semantic tokens with `.marketing-light` /
 * `.marketing-dark` + `.marketing-surface`. That is deliberately NOT
 * `.force-light`, which is the print-artifact island for invoices, certificates
 * and PDFs and must stay untouched.
 */
export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MarketingShell>
      <SiteTopBar />
      {children}
      <SiteFooter />
    </MarketingShell>
  );
}
