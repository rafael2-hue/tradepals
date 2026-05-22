import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Platform,
  Dimensions,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, Button } from '../components/ui';
import {
  SubscriptionTier,
  BillingPeriod,
  TIER_CONFIG,
  SubscriptionStatus,
  updateSubscriptionTier,
} from '../lib/subscription';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { usePostHog } from 'posthog-react-native';
import { trackSubscriptionUpgraded } from '../lib/analytics';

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

// SPT-123 / SPT-201 — feature distribution. Money path (quote,
// invoice, push) stays on Core so commission still flows from every
// tier; Connect unlocks the active-electrician toolkit; Grow is for
// serious operators (compliance certs + analytics).
//
// DB enum keys (free/starter/pro) preserved — display names are
// Core / Connect / Grow per TIER_CONFIG.name.
const TIER_FEATURES: Record<SubscriptionTier, string[]> = {
  free: [
    '50 AI quotes per month',
    'Manual quote builder',
    'Voice quoting',
    'Official quote PDFs',
    'Invoice & payment links',
    'Push notifications',
  ],
  starter: [
    '200 AI quotes per month',
    'Everything in Core',
    'AI Training (your pricing rules, services, area)',
    'Customer Messaging',
    'Customer portal link (your-name.tradepals.co)',
    'Live AI Quote Session (camera + voice)',
    'Job activity timeline',
    'Instant cashout (skip the nightly sweep)',
  ],
  pro: [
    'Unlimited AI quotes',
    'Everything in Connect',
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

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function PaywallScreen({ status, onDismiss, onUpgraded }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();
  const posthog = usePostHog();
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');
  const initialPage = Math.max(0, tiers.findIndex((t) => t.key === status.tier));
  const [currentPage, setCurrentPage] = useState(initialPage);
  const pagerRef = useRef<ScrollView>(null);

  // Land on the user's current tier on mount so they see "Current Plan"
  // immediately, then can swipe left/right to compare.
  useEffect(() => {
    if (initialPage > 0) {
      // requestAnimationFrame so the ScrollView has measured before we scroll.
      requestAnimationFrame(() => {
        pagerRef.current?.scrollTo({
          x: initialPage * SCREEN_WIDTH,
          animated: false,
        });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPagerScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const page = Math.round(x / SCREEN_WIDTH);
    if (page !== currentPage && page >= 0 && page < tiers.length) {
      setCurrentPage(page);
    }
  };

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
          `Would start Apple IAP for ${TIER_CONFIG[tier].name} (${billing.priceLabel}, billed ${periodLabel}).`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Simulate Purchase',
              onPress: async () => {
                setPurchasing(tier);
                const ok = await updateSubscriptionTier(user.id, tier);
                setPurchasing(null);
                if (ok) {
                  // SPT-295 — dev-mode simulated purchase also counts.
                  trackSubscriptionUpgraded(posthog, TIER_CONFIG[tier].name, billingPeriod);
                  Alert.alert('Upgraded!', `You're now on the ${TIER_CONFIG[tier].name} plan (${periodLabel}).`);
                  onUpgraded();
                }
              },
            },
          ],
        );
      } else {
        Alert.alert('Unavailable', 'In-app purchases unavailable on this device.');
      }
      return;
    }

    try {
      setPurchasing(tier);
      await iap.connectAsync();

      const { results } = await iap.getProductsAsync([productId]);
      if (!results || results.length === 0) {
        Alert.alert('Error', 'Product not found. Try again later.');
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
                Alert.alert('Error', 'Purchase verification failed. Contact support.');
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
          // SPT-295 — real IAP path. Fires once per successful purchase,
          // after the receipt has been server-validated.
          trackSubscriptionUpgraded(posthog, TIER_CONFIG[tier].name, billingPeriod);
          Alert.alert('Upgraded!', `You're now on the ${TIER_CONFIG[tier].name} plan.`);
          onUpgraded();
        } else if (responseCode === iap.IAPResponseCode.USER_CANCELED) {
          // User cancelled
        } else {
          Alert.alert('Error', 'Purchase failed. Try again.');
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
          'Would restore previous App Store purchases.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Simulate Restore (Connect)',
              onPress: async () => {
                setRestoring(true);
                const ok = await updateSubscriptionTier(user.id, 'starter');
                setRestoring(false);
                if (ok) {
                  Alert.alert('Restored!', 'Connect subscription restored.');
                  onUpgraded();
                }
              },
            },
          ],
        );
      } else {
        Alert.alert('Unavailable', 'In-app purchases unavailable on this device.');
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
                `${TIER_CONFIG[validation.tier as SubscriptionTier]?.name || validation.tier} subscription restored.`,
              );
              onUpgraded();
            } else {
              Alert.alert('No Subscription Found', 'No active subscription to restore.');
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
              Alert.alert('Restored!', `${TIER_CONFIG[restoredTier].name} subscription restored.`);
              onUpgraded();
            } else {
              Alert.alert('No Subscription Found', 'No active subscription to restore.');
            }
          }
        } else {
          Alert.alert('No Subscription Found', 'No active subscription to restore.');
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
    // SPT-253 — `edges={[]}` (not `['top']`) because PaywallScreen is
    // now presented as a pageSheet. The sheet's own chrome already sits
    // below the system status bar / notch, so adding the safe-area top
    // inset on TOP of that creates a ~50pt empty band above the sheet
    // header. Mirrors `EICRSectionHubScreen`'s `edges={isSheet ? [] : ['top']}`.
    <ScreenContainer scroll={false} padded={false} edges={[]}>
      {/* SPT-253 — sheet-style header: title on the left, small grey
          circular X on the right. Matches OfficialQuoteScreen /
          EICRSectionHubScreen / IntegrationsScreen sheets so every
          slide-up sheet across the app reads the same. */}
      <View style={styles.sheetHeader}>
        <Text style={styles.sheetTitle}>Choose Your Plan</Text>
        <TouchableOpacity
          onPress={onDismiss}
          hitSlop={10}
          style={styles.sheetClose}
          activeOpacity={0.7}
          accessibilityLabel="Close"
        >
          <Ionicons name="close" size={18} color={colors.text.secondary} />
        </TouchableOpacity>
      </View>

      {/* Subtitle */}
      <View style={styles.header}>
        <Text style={styles.subtitle}>
          {status.quotesUsed} of {status.quoteLimit === Infinity ? 'unlimited' : status.quoteLimit} quotes used
          this month on {TIER_CONFIG[status.tier].name}.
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

      {/* Horizontal pager — one tier per page */}
      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onPagerScroll}
        scrollEventThrottle={16}
        style={styles.pager}
      >
        {tiers.map(({ key, highlight }) => {
          const config = TIER_CONFIG[key];
          const billing = config[billingPeriod];
          const isCurrent = key === status.tier;
          const isUpgrade = key !== 'free' && key !== status.tier;

          return (
            <View key={key} style={styles.pagerPage}>
              <View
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
            </View>
          );
        })}
      </ScrollView>

      {/* Page indicator dots */}
      <View style={styles.dots}>
        {tiers.map((_, i) => (
          <View
            key={i}
            style={[styles.dot, i === currentPage && styles.dotActive]}
          />
        ))}
      </View>

      {/* Footer actions */}
      <TouchableOpacity style={styles.dismissButton} onPress={onDismiss}>
        <Text style={styles.dismissText}>Maybe Later</Text>
      </TouchableOpacity>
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
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  // SPT-253 — canonical sheet header treatment: title left-aligned in
  // typography.h3, small grey circular close X on the right. Matches
  // OfficialQuoteScreen / EICRSectionHubScreen / IntegrationsScreen.
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
    // SPT-253 — matches OfficialQuoteScreen / EICRSectionHubScreen
    // sheet headers exactly. spacing.lg (16pt) above the title is the
    // right amount of breathing room from the sheet's top edge once
    // the safe-area inset is removed (see edges={[]} on ScreenContainer).
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  sheetTitle: {
    ...typography.h3,
    color: colors.text.primary,
  },
  sheetClose: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    marginBottom: spacing.lg,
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
    marginBottom: spacing.lg,
  },
  // SPT-253 follow-up — soft shadow lifts the toggle off the screen
  // bg, which was a near-identical grey and made the pill blend in.
  toggleTrack: {
    flexDirection: 'row',
    backgroundColor: colors.bg.input,
    borderRadius: radii.pill,
    padding: 3,
    ...shadows.sm,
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
    backgroundColor: colors.bg.card,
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

  // Pager
  pager: {
    flex: 1,
  },
  pagerPage: {
    width: SCREEN_WIDTH,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.sm,
  },
  // SPT-253 follow-up — borderless tier card (SPT-229 alignment). The
  // "Most Popular" badge + the blue-checkmark feature list already
  // signal the recommended tier; the hairline border was redundant
  // visual noise in a one-card-per-page pager.
  tierCard: {
    flex: 1,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding + 4,
    alignItems: 'center',
    gap: spacing.xs,
    ...shadows.sm,
  },
  tierCardHighlight: {
    // SPT-253 follow-up — recommended tier gets a deeper shadow lift
    // instead of a coloured ring; reads as elevation, not a selection
    // border, matching how the app uses depth elsewhere.
    ...shadows.lg,
  },
  tierCardCurrent: {
    backgroundColor: colors.bg.input,
  },
  // SPT-253 follow-up — badge was `position: 'absolute', top: -10`,
  // straddling the card edge so the top half sat on grey screen bg and
  // the bottom half on white card. Reads as clipping. Now it's an
  // in-flow element at the top of the card content, fully on the white
  // card with proper breathing room.
  popularBadge: {
    backgroundColor: colors.payment,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    alignSelf: 'center',
    marginBottom: spacing.xs,
  },
  popularText: {
    ...typography.captionBold,
    color: colors.white,
    fontSize: 10,
  },
  // SPT-253 follow-up — visual hierarchy: tier name now reads as a
  // proper heading (h2), price as a hero number consistent with the
  // money-display weight used in JobDetail / QuoteReview (SF Pro
  // weight 500 @ 32pt, -1 letter spacing).
  tierName: {
    ...typography.h2,
    color: colors.text.primary,
    marginTop: spacing.sm,
  },
  // SPT-253 follow-up — dropped from 32 → 26. Still hero-weight (this
  // is the headline number of the card) but no longer overwhelming the
  // tier name + feature list around it.
  tierPrice: {
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    fontWeight: '500',
    color: colors.payment,
    marginTop: spacing.xs,
  },
  tierPerMonth: {
    fontSize: 13,
    fontWeight: '400',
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

  // Page dots
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border.light,
  },
  dotActive: {
    backgroundColor: colors.payment,
    width: 18,
  },

  // Dismiss
  dismissButton: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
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
