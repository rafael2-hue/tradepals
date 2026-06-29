/**
 * Access control for the Business Control Center (WEB-32).
 *
 * Isomorphic mirror of the phone app's gating so the web honours the exact same
 * rules — no parallel model:
 *   • subscription tiers + features  → `src/lib/subscription.ts`
 *   • account roles + capabilities   → `src/contexts/AuthContext.tsx` + `src/lib/staff.ts`
 *
 * Keep these in lockstep with the app. The server-side RLS is the real security
 * boundary; this layer decides what to *show* (tabs, actions) on top of it.
 */

// ── Subscription tiers (DB literals: free | starter | pro) ──────────────────
export type SubscriptionTier = "free" | "starter" | "pro";

export const TIER_RANK: Record<SubscriptionTier, number> = {
  free: 0,
  starter: 1,
  pro: 2,
};

/** Display names: free → Free, starter → Core, pro → Grow (SPT-365). */
export const TIER_LABEL: Record<SubscriptionTier, string> = {
  free: "Free",
  starter: "Core",
  pro: "Grow",
};

export type Feature =
  | "official_quotes"
  | "invoicing"
  | "push_notifications"
  | "ai_training"
  | "customer_link"
  | "live_quote_session"
  | "activity_timeline"
  | "instant_cashout"
  | "certificates";

const FEATURE_MIN_TIER: Record<Feature, SubscriptionTier> = {
  official_quotes: "free",
  invoicing: "free",
  push_notifications: "free",
  ai_training: "starter",
  customer_link: "starter",
  live_quote_session: "starter",
  activity_timeline: "starter",
  instant_cashout: "starter",
  certificates: "pro",
};

export function hasFeatureAccess(tier: SubscriptionTier, feature: Feature): boolean {
  return TIER_RANK[tier] >= TIER_RANK[FEATURE_MIN_TIER[feature]];
}

// ── Account roles + capabilities ────────────────────────────────────────────
export type AccountRole = "owner" | "admin" | "employee";

/** Per-employee capability grants. Owner/admin implicitly have all of these. */
export type StaffCapability =
  | "view_financials"
  | "view_payouts"
  | "pass_leads"
  | "train_ai"
  | "invoice_branding"
  | "bank_details"
  | "accounting"
  | "cert_templates";

/** Owners and admins are dispatchers; employees are not (mirror AuthContext.isAdmin). */
export function isAdminRole(role: AccountRole): boolean {
  return role === "owner" || role === "admin";
}

/** Capability check — owner/admin always true; employees only where granted. */
export function canCapability(
  role: AccountRole,
  permissions: Record<string, boolean> | null | undefined,
  capability: StaffCapability,
): boolean {
  return isAdminRole(role) || permissions?.[capability] === true;
}

// ── Serializable auth context passed from server → client ───────────────────
export type AuthCtx = {
  userId: string;
  email: string;
  businessName: string;
  contactName: string;
  logoUrl: string | null;
  avatarUrl: string | null; // WEB-177 — personal profile photo (distinct from the company logo)
  role: AccountRole;
  permissions: Record<string, boolean> | null;
  tier: SubscriptionTier;
};

/** Derived helpers built once from an AuthCtx — used by both server and client. */
export function deriveAccess(ctx: AuthCtx) {
  return {
    isAdmin: isAdminRole(ctx.role),
    can: (capability: StaffCapability) =>
      canCapability(ctx.role, ctx.permissions, capability),
    hasFeature: (feature: Feature) => hasFeatureAccess(ctx.tier, feature),
  };
}
