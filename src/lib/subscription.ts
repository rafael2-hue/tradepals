import { supabase } from './supabase';

export type SubscriptionTier = 'free' | 'starter' | 'pro';

export const TIER_CONFIG: Record<SubscriptionTier, {
  name: string;
  quoteLimit: number;
  priceLabel: string;
  productId: string;
}> = {
  free: {
    name: 'Free',
    quoteLimit: 5,
    priceLabel: 'Free',
    productId: '',
  },
  starter: {
    name: 'Starter',
    quoteLimit: 25,
    priceLabel: '\u00A314.99/month per staff',
    productId: 'com.quotepilot.starter.monthly',
  },
  pro: {
    name: 'Pro',
    quoteLimit: Infinity,
    priceLabel: '\u00A329.99/month per staff',
    productId: 'com.quotepilot.pro.monthly',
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
