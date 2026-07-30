/**
 * Marketing navigation — one declaration of the whole site structure, consumed by
 * both the top-bar mega-menu and the mega-footer so the two can never drift
 * (docs/marketing-site-v2.md §7 rows 1 and 15).
 *
 * The menu is grouped by OUTCOME, not by feature name: Win the work · Run the
 * job · Certify & comply · Get paid & grow. Every item under them is a real
 * surface in this codebase — the groups were populated from `src/lib/nav.ts` and
 * `src/app/dashboard/tools/page.tsx`, not invented.
 *
 * ── Routes that don't exist yet ───────────────────────────────────────────────
 * `UNBUILT_ROUTES` is the single flag. A link whose `href` is in that set is
 * NEVER rendered as-is, so the nav can't 404:
 *   • if the link carries a `fallback` (always a homepage anchor, which cannot
 *     404 — it just lands on `/`), the fallback is rendered instead;
 *   • otherwise the link is omitted entirely.
 * Shipping one of those pages = deleting one line from the set. Nothing else.
 */

import { APP_LOGIN_URL, APP_SIGNUP_URL } from "@/lib/links";

/**
 * Marketing routes that are planned but not built. Delete a line the moment the
 * page ships. (`/developers`, `/mcp` and `/agents` are additionally gated on the
 * API + MCP edge functions reaching prod — plan §"Gate on phase 2".)
 */
export const UNBUILT_ROUTES: ReadonlySet<string> = new Set([
  "/how-it-works",
  "/switch",
  "/certificates",
  "/developers",
  "/mcp",
  "/agents",
  "/llms.txt",
]);

/**
 * The homepage section ids the nav points at, so the homepage rebuild (plan
 * phase 1, ticket 4) and the nav agree on one set of anchors. Add the id to the
 * matching `<Section id=…>`; `Section` already carries `scroll-mt-24`.
 */
export const HOME_SECTION_IDS = [
  "standards", // §7 #3 — the standards strip
  "problem", // §7 #4
  "spark", // §7 #5 — SPARK
  "inbox", // §7 #5 — the front-desk card
  "quotes", // §7 #5 — the quotes-desk card
  "invoices", // §7 #5 — the accounts-desk card
  "certificates", // §7 #6
  "mobile", // §7 #7 — your day on the tools
  "network", // §7 #8
  "switch", // §7 #9
  "pricing", // §7 #10
  "beliefs", // §7 #11
  "reviews", // §7 #12
  "faq", // §7 #13
] as const;

export type MarketingLink = {
  label: string;
  /** The final destination. May be an unbuilt route — see `fallback`. */
  href: string;
  /** One line, mega-menu and footer-column only. Sentence case, ends in a period. */
  blurb?: string;
  /** Homepage anchor to use until `href` exists. Anchors never 404. */
  fallback?: string;
  /** Small marker beside the label, e.g. "Live demo". */
  tag?: string;
};

export type NavGroup = {
  key: string;
  /** Outcome, not feature. A full sentence is not required on a menu label. */
  title: string;
  /** One line under the group title inside the panel. */
  summary: string;
  links: MarketingLink[];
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

/** Groups with nothing left to show are dropped whole. */
export function resolveGroups(groups: NavGroup[]): NavGroup[] {
  return groups
    .map((g) => ({ ...g, links: resolveLinks(g.links) }))
    .filter((g) => g.links.length > 0);
}

// ─────────────────────────────────────────────────────────────────────────────
// The outcome groups
// ─────────────────────────────────────────────────────────────────────────────

export const NAV_GROUPS: NavGroup[] = [
  {
    key: "win",
    title: "Win the work",
    summary: "An enquiry, priced and sent before you leave the drive.",
    links: [
      {
        label: "Email enquiries",
        href: "/#inbox",
        blurb: "An enquiry in the inbox becomes a job with the customer attached.",
      },
      {
        label: "Quotes by voice",
        href: "/#quotes",
        blurb: "Talk through the materials on site. The lines and the prices fill in.",
      },
      {
        label: "Customers",
        href: "/demo/customers",
        tag: "Live demo",
        blurb: "One record per customer, with the jobs, quotes and certificates on it.",
      },
      {
        label: "How it works",
        href: "/how-it-works",
        blurb: "An enquiry to a paid invoice, step by step.",
      },
    ],
  },
  {
    key: "run",
    title: "Run the job",
    summary: "The day, the team and the job record in one place.",
    links: [
      {
        label: "Jobs",
        href: "/demo/jobs",
        tag: "Live demo",
        blurb: "One record per job: status, photos, notes, documents and the money.",
      },
      {
        label: "Schedule",
        href: "/demo/schedule",
        tag: "Live demo",
        blurb: "Who is on what, today. Move a job and the engineer sees it.",
      },
      {
        label: "SPARK, your office assistant",
        href: "/#spark",
        blurb: "Around 70 actions across the app, and it shows you each one before it runs.",
      },
      {
        label: "On site, on the phone",
        href: "/#mobile",
        blurb: "Today's jobs, photos, notes and certificates from the van.",
      },
    ],
  },
  {
    key: "certify",
    title: "Certify & comply",
    summary: "Certify on site, not at the kitchen table.",
    links: [
      {
        label: "Certificates",
        href: "/certificates",
        fallback: "/#certificates",
        blurb: "Speak it, or photograph the board and the observations are drafted for you.",
      },
      {
        label: "Tests, calculators and packs",
        href: "/demo/tools",
        tag: "Live demo",
        blurb: "Test results, circuit schedules, RAMS, handover packs and nine calculators.",
      },
      {
        label: "The standards we build to",
        href: "/#standards",
        blurb: "BS 7671, BS 5839, BS 5266 and the IET code of practice for EV.",
      },
    ],
  },
  {
    key: "paid",
    title: "Get paid & grow",
    summary: "You only pay when you get paid.",
    links: [
      {
        label: "Invoices and card payments",
        href: "/#invoices",
        blurb: "Invoice from the quote. The customer taps the link and pays by card.",
      },
      {
        label: "What it costs",
        href: "/pricing",
        blurb: "Free to use. 3.9% only when an invoice is paid through the app.",
      },
      {
        label: "Pass a lead, take a cut",
        href: "/#network",
        blurb: "Send on work you can't take and earn a commission when the customer pays.",
      },
      {
        label: "Coming from Tradify or Commusoft",
        href: "/switch",
        fallback: "/#switch",
        blurb: "The same job management, plus what that generation of software can't do.",
      },
    ],
  },
];

/** The single flat links in the top bar, beside the mega-menu groups. */
/**
 * The top bar earns its slots. Keep this list SHORT — the bar is one line and every
 * entry competes with the CTA (founder call 2026-07-30: "not everything needs to be
 * on there"). `Developers` and `Contact us` were removed from the bar; both are in
 * the footer, which is where someone looking for them goes. Anything that is not a
 * primary buying question belongs in `RESOURCE_LINKS` or the footer, not here.
 */
export const TOP_LINKS: MarketingLink[] = [
  { label: "Training", href: "/training" },
  { label: "How it works", href: "/how-it-works" },
  { label: "Pricing", href: "/pricing" },
];

/** The "Resources" popover in the top bar, and the Company column in the footer. */
export const RESOURCE_LINKS: MarketingLink[] = [
  { label: "What's new", href: "/whats-new", blurb: "What shipped, and when." },
  { label: "Support", href: "/support", blurb: "Get help from a person." },
  { label: "Give feedback", href: "/feedback", blurb: "Tell us what's missing." },
];

/** The developer / machine surface. Every route here is phase 2. */
export const DEVELOPER_LINKS: MarketingLink[] = [
  { label: "REST API", href: "/developers" },
  { label: "MCP endpoint", href: "/mcp" },
  { label: "For AI agents", href: "/agents" },
  { label: "llms.txt", href: "/llms.txt" },
];

/** The "Learn" footer column — the training/funding surface (docs/copy/training.md). */
export const LEARN_LINKS: MarketingLink[] = [
  { label: "Electrician courses", href: "/training" },
  { label: "Funding explained", href: "/training/funding" },
  { label: "For colleges", href: "/colleges" },
];

export const LEGAL_LINKS: MarketingLink[] = [
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
];

/** The live demo — the strongest asset on the site, so it gets its own slot. */
export const DEMO_LINK: MarketingLink = { label: "Live demo", href: "/demo" };

export const CTA = {
  signup: { label: "Get started free", href: APP_SIGNUP_URL },
  login: { label: "Log in", href: APP_LOGIN_URL },
  contact: { label: "Contact us", href: "/support" },
} as const;
