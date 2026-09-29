/**
 * Marketing navigation — one declaration of the whole site structure, consumed by
 * both the top bar and the footer so the two can never drift.
 *
 * ── Cut down on 18 August 2026 ───────────────────────────────────────────────
 * This file used to carry a four-group outcome mega-menu, a four-column
 * Solutions menu and nine footer columns, and ten of those links pointed at
 * `/#section` anchors on the homepage. The homepage is now four blocks, so those
 * anchors do not exist — and the nav went with them rather than being patched
 * around. What is left is a **flat list per surface**: four links in the bar,
 * four short columns in the footer.
 *
 * Two rules keep it that way:
 *
 * • **No homepage anchors.** Every destination here is a real page. The
 *   marketing gate (`npm run verify:marketing`) fails any `#fragment` that does
 *   not exist or holds under 120 characters of text, and the homepage no longer
 *   has a section long enough to be one. Link the page, not a fragment of it.
 * • **The bar earns its slots.** It is one line, and every entry competes with
 *   the CTA (founder call 2026-07-30: "not everything needs to be on there").
 *   Anything that is not a primary buying question belongs in the footer.
 *
 * ── Routes that don't exist yet ───────────────────────────────────────────────
 * `UNBUILT_ROUTES` is the single flag. A link whose `href` is in that set is
 * NEVER rendered as-is, so the nav can't 404: with a `fallback` the fallback is
 * rendered instead, otherwise the link is dropped and a column left empty by the
 * drop disappears whole. Shipping one of those pages = deleting one line from
 * the set. Nothing else.
 */

import { APP_LOGIN_URL, APP_SIGNUP_URL } from "@/lib/links";

/**
 * Marketing routes that are planned but not built. Delete a line the moment the
 * page ships. (`/developers`, `/mcp` and `/agents` are additionally gated on the
 * API + MCP edge functions reaching prod.)
 */
export const UNBUILT_ROUTES: ReadonlySet<string> = new Set([
  "/developers",
  "/mcp",
  "/agents",
  "/llms.txt",
]);

export type MarketingLink = {
  label: string;
  /** The final destination. May be an unbuilt route — see `fallback`. */
  href: string;
  /** One line, footer-column only. Sentence case, ends in a period. */
  blurb?: string;
  /** Where to go until `href` exists. Must itself be a real page. */
  fallback?: string;
  /** Small marker beside the label, e.g. "Live demo". */
  tag?: string;
};

/** Resolve one link against `UNBUILT_ROUTES`. `null` = don't render it. */
export function resolveLink(link: MarketingLink): MarketingLink | null {
  if (!UNBUILT_ROUTES.has(link.href)) return link;
  if (link.fallback && !UNBUILT_ROUTES.has(link.fallback)) {
    return { ...link, href: link.fallback };
  }
  return null;
}

export function resolveLinks(links: MarketingLink[]): MarketingLink[] {
  return links.map(resolveLink).filter((l): l is MarketingLink => l !== null);
}

/**
 * The top bar. Four links, and that is the ceiling — the fifth one costs the CTA
 * its breathing room at 1024px. The live demo is the strongest asset on the site,
 * so it keeps a slot of its own.
 */
export const TOP_LINKS: MarketingLink[] = [
  { label: "How it works", href: "/how-it-works" },
  { label: "Certificates", href: "/certificates" },
  { label: "Pricing", href: "/pricing" },
  { label: "Live demo", href: "/demo" },
];

/** Footer column 1 — the product surfaces. */
export const PRODUCT_LINKS: MarketingLink[] = [
  { label: "How it works", href: "/how-it-works" },
  { label: "Certificates", href: "/certificates" },
  { label: "Live demo", href: "/demo" },
  { label: "Pricing", href: "/pricing" },
  { label: "Coming from another system", href: "/switch" },
];

/** Footer column 2 — the training / funding surface and its audiences. */
export const LEARN_LINKS: MarketingLink[] = [
  { label: "Electrician courses", href: "/training" },
  { label: "Funding explained", href: "/training/funding" },
  { label: "Colleges and schools", href: "/colleges" },
  { label: "Training providers", href: "/partners/training-providers" },
  { label: "Partner with us", href: "/partners" },
];

/** Footer column 3 — company. The machine surfaces resolve away until built. */
export const COMPANY_LINKS: MarketingLink[] = [
  { label: "What's new", href: "/whats-new" },
  { label: "Support", href: "/support" },
  { label: "Give feedback", href: "/feedback" },
  { label: "REST API", href: "/developers" },
  { label: "For AI agents", href: "/agents" },
];

/** Footer column 4 — legal. */
export const LEGAL_LINKS: MarketingLink[] = [
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
];

export const CTA = {
  signup: { label: "Get started free", href: APP_SIGNUP_URL },
  login: { label: "Log in", href: APP_LOGIN_URL },
  contact: { label: "Contact us", href: "/support" },
} as const;
