/**
 * Pricing: pay as you go (founder decision, 3 October 2026). This supersedes the
 * two packages (Certify / Business) of 30 September 2026 and restores WEB-326:
 * the software is free for every account, with no plans, tiers or certificate
 * limits. TradePals earns the card fee on invoices paid through the app
 * (lib/fees.ts), plus a one-off set-up fee when the founder signs someone up in
 * person (DOOR, /dashboard/door). Advertising is the planned next income line.
 *
 * The package plumbing below is kept as a no-op so the nav and access helpers
 * keep their shape: every account can use every area. The billing columns,
 * webhook and docs/billing-setup.md from the packages work stay in the repo,
 * unused.
 */
import type { SubscriptionTier } from "@/lib/access";

/** A part of the app. Every account has every area (pay as you go). */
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

/** In-person sign-ups: the one-off set-up fee taken on Square before the QR code. */
export const DOOR = { setupFeeGbp: 25 };

/** Always false: there are no packages to enforce. */
export function packagesEnforced(): boolean {
  return false;
}

/** Can this account use this part of the app? Always yes (pay as you go). */
export function canUseArea(_tier: SubscriptionTier | string | null | undefined, _area: Area): boolean {
  return true;
}
