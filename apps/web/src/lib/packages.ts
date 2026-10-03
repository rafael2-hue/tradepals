/**
 * The two packages (founder decision, 30 September 2026) — the ONE place their
 * names, prices, allowances and feature split live. The pricing page, the in-app
 * Plan page, the nav gating and the certificate cap all read from here (the
 * database trigger in 20260930120000_packages_billing.sql repeats Certify's 30).
 *
 *   Certify   £29/mo + VAT — Capture, every certificate type, calculators and site
 *                            tools, the document folder. 30 certificates a month.
 *                            One person.
 *   Business  £59/mo + VAT — everything: jobs, customers (CRM), schedule, quotes,
 *                            invoices with card payments, inbox, projects, team,
 *                            integrations. Unlimited certificates. Whole firm, no
 *                            seat fees.
 *
 * The 3.9% fee on invoices paid by card through the app stays on top (founder
 * decision, same date). This supersedes WEB-326's "no plans" rule.
 *
 * Storage: `electricians.subscription_tier` — the DB literals predate this and are
 * kept (free | starter | pro) so the mobile app and existing triggers keep working:
 *   starter = Certify · pro = Business · free = no package yet.
 *
 * Copy that argues from a price states it in words, so reread it if a price changes:
 * the switch page (the per-person comparison and £708 a year), the support page,
 * the footer blurb (SiteChrome) and the homepage metadata ("From £29 a month").
 * The Stripe prices themselves live in Stripe (docs/billing-setup.md).
 *
 * Enforcement is OFF until NEXT_PUBLIC_PACKAGES_ENFORCED=1 (see
 * apps/web/docs/billing-setup.md): until payments are set up, nobody can be locked
 * out of anything. With it off, every account keeps full access, as before.
 */
import type { SubscriptionTier } from "@/lib/access";

export type PackageId = "certify" | "business";

/** A part of the app a package does or doesn't include. */
export type Area =
  | "capture"
  | "certificates"
  | "tools"
  | "documents"
  | "inbox"
  | "schedule"
  | "jobs"
  | "projects"
  | "customers"
  | "quotes"
  | "invoices"
  | "money"
  | "reporting"
  | "team"
  | "ai"
  | "integrations"
  | "developers"
  | "referrals"
  | "templates"
  | "parts";

export type PackageDef = {
  id: PackageId;
  name: string;
  /** Monthly price in pounds, before VAT. */
  priceGbp: number;
  tier: Extract<SubscriptionTier, "starter" | "pro">;
  /** Certificates a month; null = unlimited. */
  certificatesPerMonth: number | null;
  /** One line for the card. */
  summary: string;
  /** Who it's for, in the customer's words. */
  forWho: string;
  /** What's in it, for the card and the Plan page. */
  includes: string[];
  areas: ReadonlySet<Area>;
};

const CERTIFY_AREAS: ReadonlySet<Area> = new Set<Area>(["capture", "certificates", "tools", "documents"]);
const ALL_AREAS: ReadonlySet<Area> = new Set<Area>([
  "capture",
  "certificates",
  "tools",
  "documents",
  "inbox",
  "schedule",
  "jobs",
  "projects",
  "customers",
  "quotes",
  "invoices",
  "money",
  "reporting",
  "team",
  "ai",
  "integrations",
  "developers",
  "referrals",
  "templates",
  "parts",
]);

export const PACKAGES: Record<PackageId, PackageDef> = {
  certify: {
    id: "certify",
    name: "Certify",
    priceGbp: 29,
    tier: "starter",
    certificatesPerMonth: 30,
    summary: "Capture and every certificate, for one electrician.",
    forWho: "For electricians who want the paperwork done on site.",
    includes: [
      "Capture: photos in, certificate filled",
      "30 certificates a month",
      "EICR, EIC, Minor Works, PAT, EV, solar, fire and emergency lighting",
      "Calculators, RAMS and site tools",
      "Document folder",
      "One user",
    ],
    areas: CERTIFY_AREAS,
  },
  business: {
    id: "business",
    name: "Business",
    priceGbp: 59,
    tier: "pro",
    certificatesPerMonth: null,
    summary: "The whole firm, from the first enquiry to getting paid.",
    forWho: "For firms that want to run every job in one place.",
    includes: [
      "Everything in Certify",
      "Unlimited certificates",
      "Jobs, customers (CRM) and projects",
      "Schedule for the whole team",
      "Quotes and invoices, with card payments",
      "Inbox, team members and accounting connections",
      "Your whole team, no seat fees",
    ],
    areas: ALL_AREAS,
  },
};

export const PACKAGE_ORDER: PackageId[] = ["certify", "business"];

/**
 * Door sign-ups (founder plan, 3 October 2026): £25 set-up taken in person on
 * Square, Capture (Certify) free for `freeMonths`, then the founding price for
 * life. The free period is set in the database (redeem_signup_pass, 3 months) —
 * keep the two in step. Founding prices are paid through their own Stripe Payment
 * Links (NEXT_PUBLIC_STRIPE_LINK_FOUNDING_*).
 */
export const DOOR = {
  setupFeeGbp: 25,
  freeMonths: 3,
  foundingPriceGbp: { certify: 15, business: 29 } as Record<PackageId, number>,
};

/** Certificates an account without a package can create to try it (enforced mode only). */
export const TRIAL_CERTIFICATES = 3;

/** True once payments are set up and the founder has switched the rules on. */
export function packagesEnforced(): boolean {
  return process.env.NEXT_PUBLIC_PACKAGES_ENFORCED === "1";
}

export function packageForTier(tier: SubscriptionTier | string | null | undefined): PackageDef | null {
  if (tier === "starter") return PACKAGES.certify;
  if (tier === "pro") return PACKAGES.business;
  return null;
}

/**
 * Can this account use this part of the app? Always yes while enforcement is off.
 * Without a package (enforced), an account gets the Certify areas to try Capture —
 * the certificate count is what limits the trial (TRIAL_CERTIFICATES).
 */
export function canUseArea(tier: SubscriptionTier | string | null | undefined, area: Area): boolean {
  if (!packagesEnforced()) return true;
  const pkg = packageForTier(tier);
  return (pkg?.areas ?? CERTIFY_AREAS).has(area);
}

/** Which package unlocks an area — for "Available on Business" hints. */
export function packageForArea(area: Area): PackageDef {
  return CERTIFY_AREAS.has(area) ? PACKAGES.certify : PACKAGES.business;
}

/**
 * Stripe Payment Link for a package, set up in the Stripe dashboard and passed in
 * through env (docs/billing-setup.md). `client_reference_id` carries the account id
 * through checkout so the billing webhook can apply the package automatically;
 * `prefilled_email` saves typing. Returns null until the link is configured.
 */
export function paymentLinkFor(
  id: PackageId,
  account?: { userId: string; email?: string },
  opts?: { founding?: boolean },
): string | null {
  const base = opts?.founding
    ? id === "certify"
      ? process.env.NEXT_PUBLIC_STRIPE_LINK_FOUNDING_CERTIFY
      : process.env.NEXT_PUBLIC_STRIPE_LINK_FOUNDING_BUSINESS
    : id === "certify"
      ? process.env.NEXT_PUBLIC_STRIPE_LINK_CERTIFY
      : process.env.NEXT_PUBLIC_STRIPE_LINK_BUSINESS;
  if (!base) return null;
  if (!account) return base;
  const params = new URLSearchParams({ client_reference_id: account.userId });
  if (account.email) params.set("prefilled_email", account.email);
  return `${base}${base.includes("?") ? "&" : "?"}${params.toString()}`;
}

/** Stripe's customer portal login link (Stripe dashboard → Settings → Billing). */
export function billingPortalUrl(): string | null {
  return process.env.NEXT_PUBLIC_STRIPE_BILLING_PORTAL_URL || null;
}

/** The first day of this month, UTC, as an ISO string — the certificate count window. */
export function monthStartIso(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}
