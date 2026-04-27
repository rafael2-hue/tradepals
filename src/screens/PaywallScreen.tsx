import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, ScreenHeader, Button } from '../components/ui';
import {
  SubscriptionTier,
  BillingPeriod,
  TIER_CONFIG,
  SubscriptionStatus,
  updateSubscriptionTier,
} from '../lib/subscription';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

// Lazy-load IAP — deferred until first use to prevent native crash on startup
let IAP: any = null;
let iapLoaded = false;
function getIAP() {
  if (!iapLoaded) {
    iapLoaded = true;
    try {
      IAP = require('expo-in-app-purchases');
    } catch {
      console.log('[Paywall] expo-in-app-purchases not available');
      IAP = null;
    }
  }
  return IAP;
}

type Props = {
  status: SubscriptionStatus;
  onDismiss: () => void;
  onUpgraded: () => void;
};

// SPT-123 — feature distribution. Money path (quote, invoice, push) stays
// on Free so commission flows from every tier; Starter unlocks the active-
// electrician toolkit; Pro is for serious operators (compliance certs +
// analytics).
const TIER_FEATURES: Record<SubscriptionTier, string[]> = {
  free: [
    '5 AI quotes per month',
    'Manual quote builder',
    'Voice quoting',
    'Official quote PDFs',
    'Invoice & payment links',
    'Push notifications',
  ],
  starter: [
    '25 AI quotes per month',
    'Everything in Free',
    'AI Training (your pricing rules, services, area)',
    'Customer Messaging',
    'Customer portal link (your-name.tradepals.co)',
    'Live AI Quote Session (camera + voice)',
    'Job activity timeline',
    'Instant cashout (skip the nightly sweep)',
  ],
  pro: [
    'Unlimited AI quotes',
    'Everything in Starter',
    'EICR, EIC & MEIWC certificates (BS 7671)',
    'Voice fill + camera scan on certificates',
    'Analytics dashboard',
  ],
};

const tiers: { key: SubscriptionTier; highlight: boolean }[] = [
  { key: 'free', highlight: false },
  { key: 'starter', highlight: true },
  { key: 'pro', highlight: false },
];

export default function PaywallScreen({ status, onDismiss, onUpgraded }: Props) {
  const { user } = useAuth();
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');

  const handlePurchase = async (tier: SubscriptionTier) => {
    if (tier === 'free') return;
    if (!user?.id) return;

    const billing = TIER_CONFIG[tier][billingPeriod];
    const productId = billing.productId;
    if (!productId) return;

    const iap = getIAP();
    if (!iap) {
      if (__DEV__) {
        const periodLabel = billingPeriod === 'monthly' ? 'monthly' : 'yearly';
        Alert.alert(
          'Development Mode',
          `In production, this would start an Apple IAP purchase for ${TIER_CONFIG[tier].name} (${billing.priceLabel}, billed ${periodLabel}).`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Simulate Purchase',
              onPress: async () => {
                setPurchasing(tier);
                const ok = await updateSubscriptionTier(user.id, tier);
                setPurchasing(null);
                if (ok) {
                  Alert.alert('Upgraded!', `You're now on the ${TIER_CONFIG[tier].name} plan (${periodLabel}).`);
                  onUpgraded();
                }
              },
            },
          ],
        );
      } else {
        Alert.alert('Unavailable', 'In-app purchases are not available on this device. Please try again later.');
      }
      return;
    }

    try {
      setPurchasing(tier);
      await iap.connectAsync();

      const { results } = await iap.getProductsAsync([productId]);
      if (!results || results.length === 0) {
        Alert.alert('Error', 'Product not found. Please try again later.');
        setPurchasing(null);
        return;
      }

      iap.setPurchaseListener(async ({ responseCode, results: purchases }: any) => {
        if (responseCode === iap.IAPResponseCode.OK && purchases) {
          for (const purchase of purchases) {
            // Validate receipt server-side before finishing
            try {
              const { data: validation, error: valError } = await supabase.functions.invoke(
                'validate-receipt',
                {
                  body: {
                    receipt_data: purchase.transactionReceipt,
                    electrician_id: user.id,
                  },
                },
              );

              if (valError || !validation?.valid) {
                // SPT-75 — surface the real server error instead of the
                // generic "non-2xx" wrapper.
                const { unwrapInvokeError } = require('../lib/invoke-errors');
                const detail = valError ? await unwrapInvokeError(valError) : JSON.stringify(validation);
                console.error('Receipt validation failed:', detail);
                // Still finish the transaction to avoid re-delivery
                await iap.finishTransactionAsync(purchase, false);
                Alert.alert('Error', 'Purchase verification failed. Please contact support.');
                setPurchasing(null);
                return;
              }
            } catch (valErr) {
              console.error('Receipt validation error:', valErr);
              // Fallback: update locally if server validation is unreachable
              await updateSubscriptionTier(user.id, tier);
            }

            await iap.finishTransactionAsync(purchase, false);
          }
          Alert.alert('Upgraded!', `You're now on the ${TIER_CONFIG[tier].name} plan.`);
          onUpgraded();
        } else if (responseCode === iap.IAPResponseCode.USER_CANCELED) {
          // User cancelled
        } else {
          Alert.alert('Error', 'Purchase failed. Please try again.');
        }
        setPurchasing(null);
      });

      await iap.purchaseItemAsync(productId);
    } catch (err: any) {
      console.error('IAP error:', err);
      Alert.alert('Error', err.message || 'Purchase failed.');
      setPurchasing(null);
    }
  };

  const handleRestore = async () => {
    if (!user?.id) return;

    const iap = getIAP();
    if (!iap) {
      if (__DEV__) {
        Alert.alert(
          'Development Mode',
          'In production, this would restore previous App Store purchases.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Simulate Restore (Starter)',
              onPress: async () => {
                setRestoring(true);
                const ok = await updateSubscriptionTier(user.id, 'starter');
                setRestoring(false);
                if (ok) {
                  Alert.alert('Restored!', 'Your Starter subscription has been restored.');
                  onUpgraded();
                }
              },
            },
          ],
        );
      } else {
        Alert.alert('Unavailable', 'In-app purchases are not available on this device.');
      }
      return;
    }

    try {
      setRestoring(true);
      await iap.connectAsync();

      // Collect all paid product IDs to check against
      const paidProductIds: { productId: string; tier: SubscriptionTier }[] = [];
      for (const tierKey of ['pro', 'starter'] as SubscriptionTier[]) {
        const cfg = TIER_CONFIG[tierKey];
        if (cfg.monthly.productId) {
          paidProductIds.push({ productId: cfg.monthly.productId, tier: tierKey });
        }
        if (cfg.yearly.productId) {
          paidProductIds.push({ productId: cfg.yearly.productId, tier: tierKey });
        }
      }

      iap.setPurchaseListener(async ({ responseCode, results: purchases }: any) => {
        if (responseCode === iap.IAPResponseCode.OK && purchases && purchases.length > 0) {
          // Validate the latest receipt server-side
          const latestPurchase = purchases[purchases.length - 1];
          try {
            const { data: validation } = await supabase.functions.invoke(
              'validate-receipt',
              {
                body: {
                  receipt_data: latestPurchase.transactionReceipt,
                  electrician_id: user.id,
                },
              },
            );

            if (validation?.valid && validation.tier !== 'free') {
              for (const purchase of purchases) {
                await iap.finishTransactionAsync(purchase, false);
              }
              Alert.alert(
                'Restored!',
                `Your ${TIER_CONFIG[validation.tier as SubscriptionTier]?.name || validation.tier} subscription has been restored.`,
              );
              onUpgraded();
            } else {
              Alert.alert('No Subscription Found', 'We could not find an active subscription to restore.');
            }
          } catch (valErr) {
            console.error('Restore validation error:', valErr);
            // Fallback to local logic
            let restoredTier: SubscriptionTier = 'free';
            for (const purchase of purchases) {
              await iap.finishTransactionAsync(purchase, false);
              const match = paidProductIds.find((p) => p.productId === purchase.productId);
              if (match) {
                if (match.tier === 'pro' || restoredTier === 'free') {
                  restoredTier = match.tier;
                }
              }
            }
            if (restoredTier !== 'free') {
              await updateSubscriptionTier(user.id, restoredTier);
              Alert.alert('Restored!', `Your ${TIER_CONFIG[restoredTier].name} subscription has been restored.`);
              onUpgraded();
            } else {
              Alert.alert('No Subscription Found', 'We could not find an active subscription to restore.');
            }
          }
        } else {
          Alert.alert('No Subscription Found', 'We could not find an active subscription to restore.');
        }
        setRestoring(false);
      });

      await iap.getPurchaseHistoryAsync();
    } catch (err: any) {
      console.error('Restore error:', err);
      Alert.alert('Error', err.message || 'Failed to restore purchases.');
      setRestoring(false);
    }
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader title="Choose Your Plan" onBack={onDismiss} />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.subtitle}>
            You've used {status.quotesUsed} of {status.quoteLimit === Infinity ? 'unlimited' : status.quoteLimit} quotes
            this month on the {TIER_CONFIG[status.tier].name} plan.
          </Text>
        </View>

        {/* Billing Period Toggle */}
        <View style={styles.toggleContainer}>
          <View style={styles.toggleTrack}>
            <TouchableOpacity
              style={[styles.toggleOption, billingPeriod === 'monthly' && styles.toggleOptionActive]}
              onPress={() => setBillingPeriod('monthly')}
              activeOpacity={0.7}
            >
              <Text style={[styles.toggleText, billingPeriod === 'monthly' && styles.toggleTextActive]}>
                Monthly
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleOption, billingPeriod === 'yearly' && styles.toggleOptionActive]}
              onPress={() => setBillingPeriod('yearly')}
              activeOpacity={0.7}
            >
              <Text style={[styles.toggleText, billingPeriod === 'yearly' && styles.toggleTextActive]}>
                Yearly
              </Text>
              <View style={styles.savePill}>
                <Text style={styles.savePillText}>Save 17%</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Tier Cards */}
        <View style={styles.tiersContainer}>
          {tiers.map(({ key, highlight }) => {
            const config = TIER_CONFIG[key];
            const billing = config[billingPeriod];
            const isCurrent = key === status.tier;
            const isUpgrade = key !== 'free' && key !== status.tier;

            return (
              <View
                key={key}
                style={[
                  styles.tierCard,
                  highlight && styles.tierCardHighlight,
                  isCurrent && styles.tierCardCurrent,
                ]}
              >
                {highlight && (
                  <View style={styles.popularBadge}>
                    <Text style={styles.popularText}>Most Popular</Text>
                  </View>
                )}

                <Text style={styles.tierName}>{config.name}</Text>
                <Text style={styles.tierPrice}>{billing.priceLabel}</Text>
                {billingPeriod === 'yearly' && key !== 'free' && (
                  <Text style={styles.tierPerMonth}>
                    {'perMonthLabel' in billing ? (billing as any).perMonthLabel : ''} billed yearly
                  </Text>
                )}
                {/* Feature list */}
                <View style={styles.featureList}>
                  {TIER_FEATURES[key].map((feature, fi) => (
                    <View key={fi} style={styles.featureRow}>
                      <Ionicons name="checkmark" size={16} color={highlight ? colors.payment : colors.status.success} />
                      <Text style={styles.featureText}>{feature}</Text>
                    </View>
                  ))}
                </View>

                {isCurrent ? (
                  <View style={styles.currentBadge}>
                    <Text style={styles.currentBadgeText}>Current Plan</Text>
                  </View>
                ) : isUpgrade ? (
                  <Button
                    title={purchasing === key ? 'Processing...' : 'Upgrade'}
                    variant="payment"
                    size="sm"
                    onPress={() => handlePurchase(key)}
                    disabled={!!purchasing}
                    loading={purchasing === key}
                  />
                ) : null}
              </View>
            );
          })}
        </View>

        {/* Dismiss */}
        <TouchableOpacity style={styles.dismissButton} onPress={onDismiss}>
          <Text style={styles.dismissText}>Maybe Later</Text>
        </TouchableOpacity>

        {/* Restore Purchases — required for App Store compliance */}
        <TouchableOpacity
          style={styles.restoreButton}
          onPress={handleRestore}
          disabled={restoring}
          activeOpacity={0.6}
        >
          <Text style={styles.restoreText}>
            {restoring ? 'Restoring...' : 'Restore Purchases'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
  },

  // Billing Toggle
  toggleContainer: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  toggleTrack: {
    flexDirection: 'row',
    backgroundColor: colors.bg.input,
    borderRadius: radii.pill,
    padding: 3,
  },
  toggleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    gap: spacing.xs,
  },
  toggleOptionActive: {
    backgroundColor: colors.white,
    ...shadows.button,
  },
  toggleText: {
    ...typography.label,
    color: colors.text.tertiary,
  },
  toggleTextActive: {
    color: colors.text.primary,
  },
  savePill: {
    backgroundColor: colors.payment,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  savePillText: {
    ...typography.captionBold,
    color: colors.white,
    fontSize: 10,
  },

  // Tiers
  tiersContainer: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  tierCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    borderWidth: 1,
    borderColor: colors.border.light,
    alignItems: 'center',
    gap: spacing.xs,
    ...shadows.sm,
  },
  tierCardHighlight: {
    borderColor: colors.payment,
    borderWidth: 2,
  },
  tierCardCurrent: {
    backgroundColor: colors.bg.input,
  },
  popularBadge: {
    position: 'absolute',
    top: -10,
    backgroundColor: colors.payment,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  popularText: {
    ...typography.captionBold,
    color: colors.white,
    fontSize: 10,
  },
  tierName: {
    ...typography.h3,
    color: colors.text.primary,
    marginTop: spacing.sm,
  },
  tierPrice: {
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
    color: colors.payment,
  },
  tierPerMonth: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    color: colors.text.tertiary,
    marginTop: -2,
  },
  featureList: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.sm,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  featureText: {
    ...typography.bodySm,
    color: colors.text.primary,
    flex: 1,
  },
  currentBadge: {
    backgroundColor: colors.bg.input,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
  },
  currentBadgeText: {
    ...typography.labelSm,
    color: colors.text.tertiary,
  },

  // Dismiss
  dismissButton: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  dismissText: {
    ...typography.label,
    color: colors.text.secondary,
  },

  // Restore Purchases
  restoreButton: {
    alignItems: 'center',
    paddingBottom: spacing.lg,
  },
  restoreText: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    textDecorationLine: 'underline',
  },
});
