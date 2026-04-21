import { supabase } from './supabase';

/**
 * DEV UNLOCK FLAG — when true, all paywall gates are bypassed and every user
 * is treated as Pro tier with unlimited quotes and full feature access.
 *
 * Used for internal testing builds (e.g. Build 28) so we can exercise every
 * paid feature without needing an actual App Store subscription.
 *
 * IMPORTANT: Set back to false before shipping production builds.
 */
export const DEV_UNLOCK_ALL = true;

export type SubscriptionTier = 'free' | 'starter' | 'pro';

export type BillingPeriod = 'monthly' | 'yearly';

export type Feature =
  | 'official_quotes'
  | 'invoicing'
  | 'messaging'
  | 'ai_training'
  | 'certificates'
  | 'customer_link'
  | 'push_notifications';

// SPT-57 — official_quotes + invoicing are now available on the free tier
// so TradePals can still collect commission on invoice payments from users
// who stay within their 5-quote monthly cap. The per-month quote limit
// (see TIER_CONFIG.free.quoteLimit) still applies — free users can create
// up to 5 official quotes / invoices a month before the paywall fires.
const FEATURE_MIN_TIER: Record<Feature, SubscriptionTier> = {
  official_quotes: 'free',
  invoicing: 'free',
  messaging: 'starter',
  ai_training: 'starter',
  certificates: 'pro',
  customer_link: 'pro',
  push_notifications: 'pro',
};

const TIER_RANK: Record<SubscriptionTier, number> = { free: 0, starter: 1, pro: 2 };

const FEATURE_LABELS: Record<Feature, { name: string; tier: string }> = {
  official_quotes: { name: 'Official Quotes', tier: 'Free' },
  invoicing: { name: 'Invoicing & Payments', tier: 'Free' },
  messaging: { name: 'Customer Messaging', tier: 'Starter' },
  ai_training: { name: 'AI Training', tier: 'Starter' },
  certificates: { name: 'Compliance Certificates (BS 7671)', tier: 'Pro' },
  customer_link: { name: 'Customer Portal Link', tier: 'Pro' },
  push_notifications: { name: 'Push Notifications', tier: 'Pro' },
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

export const TIER_CONFIG: Record<SubscriptionTier, {
  name: string;
  quoteLimit: number;
  monthly: { priceLabel: string; productId: string };
  yearly: { priceLabel: string; perMonthLabel: string; productId: string; saveLabel: string };
}> = {
  free: {
    name: 'Free',
    quoteLimit: 5,
    monthly: { priceLabel: 'Free', productId: '' },
    yearly: { priceLabel: 'Free', perMonthLabel: 'Free', productId: '', saveLabel: '' },
  },
  starter: {
    name: 'Starter',
    quoteLimit: 25,
    monthly: { priceLabel: '\u00A314.99/month', productId: 'com.quotepilot.starter.monthly' },
    yearly: { priceLabel: '\u00A3149.99/year', perMonthLabel: '\u00A312.50/month', productId: 'com.quotepilot.starter.yearly', saveLabel: 'Save \u00A330' },
  },
  pro: {
    name: 'Pro',
    quoteLimit: Infinity,
    monthly: { priceLabel: '\u00A329.99/month', productId: 'com.quotepilot.pro.monthly' },
    yearly: { priceLabel: '\u00A3299.99/year', perMonthLabel: '\u00A325.00/month', productId: 'com.quotepilot.pro.yearly', saveLabel: 'Save \u00A360' },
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
