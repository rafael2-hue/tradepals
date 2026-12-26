/**
 * Areas of the app. There is one plan with everything in it (lib/subscription.ts), so
 * every account can use every area. This is kept as a no-op so the nav and access
 * helpers keep their shape. DOOR is the one-off set-up fee when the founder signs
 * someone up in person (/dashboard/door).
 */
import type { SubscriptionTier } from "@/lib/access";

/** A part of the app. Every account has every area. */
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
