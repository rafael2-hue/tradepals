import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { visibleNav } from "@/lib/nav";
import type { AuthCtx, SubscriptionTier, AccountRole } from "@/lib/access";

/**
 * Server-side `useAuth` equivalent for the control center (WEB-32).
 *
 * Loads the signed-in electrician's profile (role + permissions + tier) under
 * their own session, so RLS resolves `auth.uid()` to them exactly as on mobile.
 * Read-only — account bootstrap (profile create + claim_staff_invite) happens at
 * the sign-in entry points in `auth/actions.ts`, never during a render.
 */
export type AuthState =
  | { user: null; ctx: null; needsProfile: false }
  | { user: { id: string; email: string }; ctx: null; needsProfile: true }
  | { user: { id: string; email: string }; ctx: AuthCtx; needsProfile: false };

export async function getAuthContext(): Promise<AuthState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { user: null, ctx: null, needsProfile: false };

  const { data: e } = await supabase
    .from("electricians")
    .select(
      "id, business_name, contact_name, email, logo_url, avatar_url, account_role, permissions, subscription_tier, account_owner_id",
    )
    .eq("id", user.id)
    .maybeSingle();

  const slim = { id: user.id, email: user.email ?? "" };
  if (!e) return { user: slim, ctx: null, needsProfile: true };

  const ctx: AuthCtx = {
    userId: e.id,
    email: e.email ?? user.email ?? "",
    businessName: e.business_name ?? "Your business",
    contactName: e.contact_name ?? "",
    logoUrl: e.logo_url ?? null,
    avatarUrl: (e.avatar_url as string | null) ?? null, // WEB-177: personal avatar (migration 085 applied)
    role: (e.account_role as AccountRole) ?? "owner",
    permissions: (e.permissions as Record<string, boolean> | null) ?? null,
    tier: (e.subscription_tier as SubscriptionTier) ?? "free",
  };

  // Door sign-ups (migration 20261003120000). Read on their own so the app keeps
  // working if the migration isn't applied yet — a missing column just means "no".
  const { data: door, error: doorError } = await supabase
    .from("electricians")
    .select("needs_details, founding_until, billing_status")
    .eq("id", user.id)
    .maybeSingle();
  if (!doorError && door) {
    const d = door as { needs_details?: boolean | null; founding_until?: string | null; billing_status?: string | null };
    ctx.needsDetails = !!d.needs_details;
    ctx.foundingUntil = d.founding_until ?? null;
    ctx.founding = d.billing_status === "founding";
    // The free founding period has ended: no package until they pay.
    if (d.billing_status === "founding" && d.founding_until && new Date(d.founding_until) < new Date()) {
      ctx.tier = "free";
    }
  }

  // The package belongs to the ACCOUNT: staff inherit the owner's. RLS won't let a
  // member read the owner's row, so the packages migration adds a SECURITY DEFINER
  // lookup (account_subscription_tier). Asked even while packages aren't enforced, so
  // an admin's Plan & payments shows the package the account already pays for. If
  // the function isn't there yet, the member's own row stands.
  const owner = (e as { account_owner_id?: string | null }).account_owner_id;
  if (owner && owner !== e.id) {
    const { data: accountTier, error } = await supabase.rpc("account_subscription_tier");
    if (!error && typeof accountTier === "string") ctx.tier = accountTier as SubscriptionTier;
  }

  return { user: slim, ctx, needsProfile: false };
}

/**
 * Route-level gate for a gated tab. Enforces the same role/capability visibility as
 * the sidebar so a hidden tab can't be reached by typing its URL — redirects
 * to /login (no session) or /dashboard (not entitled).
 */
export async function requireTabAccess(href: string): Promise<void> {
  const { ctx } = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!visibleNav(ctx).some((n) => n.href === href)) redirect("/dashboard");
}
