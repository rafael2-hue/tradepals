import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The TradePals subscription (founder, 26 December 2026): one plan, a trial, then a hard
 * paywall. Pure and shared by the proxy, server code and client components. Who gets in is
 * decided in ONE place, the database's account_has_access() (mobile migration
 * 20261226120000_subscription_paywall.sql); this only reads the answer.
 *
 *   • proxy.ts sends a locked account from the dashboard to /subscribe
 *   • lib/billing.ts refuses new certificates in the server actions
 *   • SubscriptionBanner shows a failed payment while the grace period runs
 */
export type Subscription = {
  /** The master switch (billing_settings.paywall_on). Off = everyone has full access. */
  paywallOn: boolean;
  hasAccess: boolean;
  /** Stripe's status (trialing, active, past_due, canceled…), or null if never subscribed. */
  status: string | null;
  /** Free access given by hand. */
  free: boolean;
  trialEndsAt: string | null;
  periodEndsAt: string | null;
  cancelsAtPeriodEnd: boolean;
  /** After a failed payment: when the account locks. */
  graceEndsAt: string | null;
  /** There is a Stripe subscription to manage in the portal. */
  hasBilling: boolean;
};

const OPEN: Subscription = {
  paywallOn: false,
  hasAccess: true,
  status: null,
  free: false,
  trialEndsAt: null,
  periodEndsAt: null,
  cancelsAtPeriodEnd: false,
  graceEndsAt: null,
  hasBilling: false,
};

/**
 * The signed-in account's subscription. If it can't be read (the migration isn't applied
 * yet, or a blip) the account stays open: a fault of ours must never lock out a customer
 * who has paid.
 */
export async function readSubscription(supabase: SupabaseClient): Promise<Subscription> {
  const { data, error } = await supabase.rpc("my_subscription");
  if (error || !data) {
    // PGRST202: no such function, i.e. before the migration. Expected, so not logged.
    if (error && error.code !== "PGRST202") console.error("[subscription] read failed:", error.message);
    return OPEN;
  }
  const d = data as Record<string, unknown>;
  const text = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : null);
  return {
    paywallOn: d.paywall_on === true,
    hasAccess: d.has_access !== false,
    status: text("status"),
    free: d.free === true,
    trialEndsAt: text("trial_ends_at"),
    periodEndsAt: text("period_ends_at"),
    cancelsAtPeriodEnd: d.cancels_at_period_end === true,
    graceEndsAt: text("grace_ends_at"),
    hasBilling: d.has_billing === true,
  };
}

/** The plan as the website describes it. Checkout reads the real price from Stripe. */
export const PLAN = { price: "£19", trialDays: 14 };

/** Where a locked account is sent. */
export const SUBSCRIBE_PATH = "/subscribe";

/**
 * Dashboard pages a locked account can still open: Settings, so they can fix a card, see
 * past invoices, change their password or delete their account.
 */
export function openWhenLocked(pathname: string): boolean {
  return pathname === "/dashboard/settings" || pathname.startsWith("/dashboard/settings/");
}

/** "9 January 2027", in UK time. */
export function billingDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
}

/** "£19", or "£19.50" when there are pennies. */
export function priceLabel(pence: number): string {
  return `£${pence % 100 === 0 ? pence / 100 : (pence / 100).toFixed(2)}`;
}
