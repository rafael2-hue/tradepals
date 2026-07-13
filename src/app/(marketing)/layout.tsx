import { SiteTopBar, SiteFooter } from "@/components/marketing/SiteChrome";
import MarketingShell from "@/components/marketing/MarketingShell";

/**
 * The marketing surface (WEB-313/325) — the logged-out apex, isolated in this
 * route group so it stays extractable (docs/marketing-site.md). Route groups
 * don't affect URLs: the homepage below is still `/`.
 *
 * The surface is light-only by design (the one-pager mocks): `.force-light`
 * pins the semantic tokens so a dark-themed session navigating here from the
 * app still gets the light marketing pages.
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
