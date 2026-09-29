import { supabase } from './supabase';

/**
 * DEV UNLOCK FLAG — bypass all paywall gates locally (treat every user as
 * Grow with unlimited quotes + full feature access). For exercising paid
 * features without an active App Store subscription.
 *
 * SPT-267: belt-and-braces against shipping `true` to production. Even if
 * a dev forgets to flip DEV_OVERRIDE_PAYWALL back to `false`, the `__DEV__`
 * guard means TestFlight / App Store builds are physically incapable of
 * honoring it — React Native sets `__DEV__ === false` for any release
 * archive (Xcode > Configuration: Release).
 */
const DEV_OVERRIDE_PAYWALL = false; // flip to true only for local testing
export const DEV_UNLOCK_ALL = __DEV__ && DEV_OVERRIDE_PAYWALL;

// SPT-201 (pricing pivot 2026-05-06) — display names renamed to
// Core / Connect / Grow with new £15.99 / £39.99 / £69.99 price
// points (replaces Free / Starter @ £14.99 / Pro @ £29.99). The
// underlying DB literals stay 'free' | 'starter' | 'pro' so we
// don't need to migrate every existing electricians.subscription_tier
// row — the rename is purely a display-layer concern.
//   free    → 'Core'    (£15.99/mo)
//   starter → 'Connect' (£39.99/mo)
//   pro     → 'Grow'    (£69.99/mo)
// The free-trial / no-subscription state is now represented by
// `tier='free'` AND `quotesUsed === 0` until the user picks a paid
// plan; the floor is no longer 'truly free'.
export type SubscriptionTier = 'free' | 'starter' | 'pro';

export type BillingPeriod = 'monthly' | 'yearly';

export type Feature =
  | 'official_quotes'
  | 'invoicing'
  | 'push_notifications'
  | 'messaging'
  | 'ai_training'
  | 'customer_link'
  | 'live_quote_session'
  | 'activity_timeline'
  | 'instant_cashout'
  | 'certificates';

// SPT-123 — feature distribution across tiers.
//
// FREE — universal floor. Everything an electrician needs to actually
//   take a job and get paid (TradePals earns commission on every paid
//   invoice regardless of tier, so we never gate the money path).
//   Push is here because cold-launching every payment notification
//   behind a paywall kills engagement and hides our best growth signal.
//
// STARTER — the active small electrician. Pricing rules, branded link,
//   live AI session (Gemini Live is expensive — gate it), Stripe-style
//   timeline, and instant cashout (skip the nightly sweep).
//
// PRO — the serious / multi-job-a-day operator. UK compliance certs
//   and the analytics dashboard (SPT-126).
//
// SPT-57 — official_quotes + invoicing stay free so commission keeps
// flowing on free-tier paid invoices.
const FEATURE_MIN_TIER: Record<Feature, SubscriptionTier> = {
  // Free
  official_quotes: 'free',
  invoicing: 'free',
  push_notifications: 'free',
  // Starter
  messaging: 'starter',
  ai_training: 'starter',
  customer_link: 'starter',
  live_quote_session: 'starter',
  activity_timeline: 'starter',
  instant_cashout: 'starter',
  // Pro
  certificates: 'pro',
};

const TIER_RANK: Record<SubscriptionTier, number> = { free: 0, starter: 1, pro: 2 };

// SPT-201 — tier display names: free → Core, starter → Connect, pro → Grow.
const FEATURE_LABELS: Record<Feature, { name: string; tier: string }> = {
  official_quotes: { name: 'Official Quotes', tier: 'Core' },
  invoicing: { name: 'Invoicing & Payments', tier: 'Core' },
  push_notifications: { name: 'Push Notifications', tier: 'Core' },
  messaging: { name: 'Customer Messaging', tier: 'Connect' },
  ai_training: { name: 'AI Training', tier: 'Connect' },
  customer_link: { name: 'Customer Portal Link', tier: 'Connect' },
  live_quote_session: { name: 'Live AI Quote Session (camera + voice)', tier: 'Connect' },
  activity_timeline: { name: 'Job Activity Timeline', tier: 'Connect' },
  instant_cashout: { name: 'Instant Cashout', tier: 'Connect' },
  certificates: { name: 'Compliance Certificates (BS 7671)', tier: 'Grow' },
};

/** Check if a tier has access to a feature */
export function hasFeatureAccess(tier: SubscriptionTier, feature: Feature): boolean {
  if (DEV_UNLOCK_ALL) return true;
  return TIER_RANK[tier] >= TIER_RANK[FEATURE_MIN_TIER[feature]];
}

/** Get the upgrade prompt info for a locked feature */
export function getFeatureUpgradeInfo(feature: Feature): { name: string; requiredTier: string } {
  const info = FEATURE_LABELS[feature];
  return { name: info.name, requiredTier: info.tier };
}

// SPT-201 (pricing pivot) \u2014 Core / Connect / Grow at \u00A315.99 / \u00A339.99 /
// \u00A369.99 monthly. Internal enum keys (free/starter/pro) preserved to
// avoid a DB migration; new IAP product IDs are still TBD \u2014
// `productId` references stay on the legacy SKUs so existing IAPs
// keep working until App Store Connect has the new SKUs registered
// under the new prices, after which we'll swap them in a follow-up
// commit. Yearly prices follow the convention "10\u00D7 monthly" for a
// 2-month-free saving.
// SPT-298 — `quoteLimit` is also enforced server-side by a trigger in
// supabase/migrations/035_quote_cap_trigger.sql. Keep the values in
// lockstep; the trigger is the security boundary and wins if they drift.
export const TIER_CONFIG: Record<SubscriptionTier, {
  name: string;
  quoteLimit: number;
  monthly: { priceLabel: string; productId: string };
  yearly: { priceLabel: string; perMonthLabel: string; productId: string; saveLabel: string };
}> = {
  free: {
    name: 'Core',
    quoteLimit: 50,
    monthly: { priceLabel: '\u00A315.99/month', productId: 'com.quotepilot.core.monthly' },
    yearly: { priceLabel: '\u00A3159.99/year', perMonthLabel: '\u00A313.33/month', productId: 'com.quotepilot.core.yearly', saveLabel: 'Save \u00A332' },
  },
  starter: {
    name: 'Connect',
    quoteLimit: 200,
    monthly: { priceLabel: '\u00A339.99/month', productId: 'com.quotepilot.connect.monthly' },
    yearly: { priceLabel: '\u00A3399.99/year', perMonthLabel: '\u00A333.33/month', productId: 'com.quotepilot.connect.yearly', saveLabel: 'Save \u00A380' },
  },
  pro: {
    name: 'Grow',
    quoteLimit: Infinity,
    monthly: { priceLabel: '\u00A369.99/month', productId: 'com.quotepilot.grow.monthly' },
    yearly: { priceLabel: '\u00A3699.99/year', perMonthLabel: '\u00A358.33/month', productId: 'com.quotepilot.grow.yearly', saveLabel: 'Save \u00A3140' },
  },
};

export type SubscriptionStatus = {
  tier: SubscriptionTier;
  quotesUsed: number;
  quoteLimit: number;
  quotesRemaining: number;
  canCreateQuote: boolean;
  billingPeriodStart: string | null;
};

/**
 * Get the current subscription status for an electrician.
 */
export async function getSubscriptionStatus(
  electricianId: string,
): Promise<SubscriptionStatus> {
  if (DEV_UNLOCK_ALL) {
    return {
      tier: 'pro',
      quotesUsed: 0,
      quoteLimit: Infinity,
      quotesRemaining: Infinity,
      canCreateQuote: true,
      billingPeriodStart: null,
    };
  }

  const { data } = await supabase
    .from('electricians')
    .select('subscription_tier, quotes_used_this_period, billing_period_start')
    .eq('id', electricianId)
    .single();

  const tier = (data?.subscription_tier as SubscriptionTier) || 'free';
  const quotesUsed = data?.quotes_used_this_period || 0;
  const config = TIER_CONFIG[tier];

  // Check if billing period has rolled over (monthly)
  const billingStart = data?.billing_period_start;
  let effectiveQuotesUsed = quotesUsed;

  if (billingStart) {
    const start = new Date(billingStart);
    const now = new Date();
    const diffDays = (now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays >= 30) {
      // Period has rolled over — reset counter
      effectiveQuotesUsed = 0;
      await supabase
        .from('electricians')
        .update({
          quotes_used_this_period: 0,
          billing_period_start: now.toISOString(),
        })
        .eq('id', electricianId);
    }
  }

  const quotesRemaining = Math.max(0, config.quoteLimit - effectiveQuotesUsed);

  return {
    tier,
    quotesUsed: effectiveQuotesUsed,
    quoteLimit: config.quoteLimit,
    quotesRemaining,
    canCreateQuote: effectiveQuotesUsed < config.quoteLimit,
    billingPeriodStart: billingStart,
  };
}

/**
 * Increment the quote counter when an official quote is created.
 * Returns false if the limit has been reached.
 */
export async function incrementQuoteCount(
  electricianId: string,
): Promise<boolean> {
  if (DEV_UNLOCK_ALL) return true;

  const status = await getSubscriptionStatus(electricianId);

  if (!status.canCreateQuote) {
    return false;
  }

  const { error } = await supabase
    .from('electricians')
    .update({
      quotes_used_this_period: status.quotesUsed + 1,
      // Set billing period start if not set
      ...(status.billingPeriodStart
        ? {}
        : { billing_period_start: new Date().toISOString() }),
    })
    .eq('id', electricianId);

  if (error) {
    console.error('Failed to increment quote count:', error.message);
    return false;
  }

  return true;
}

/**
 * Update the subscription tier (called after IAP purchase confirmation).
 */
export async function updateSubscriptionTier(
  electricianId: string,
  tier: SubscriptionTier,
): Promise<boolean> {
  const { error } = await supabase
    .from('electricians')
    .update({
      subscription_tier: tier,
      // Reset counter on upgrade
      quotes_used_this_period: 0,
      billing_period_start: new Date().toISOString(),
    })
    .eq('id', electricianId);

  if (error) {
    console.error('Failed to update subscription tier:', error.message);
    return false;
  }

  return true;
}
