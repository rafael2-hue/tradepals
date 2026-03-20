import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, Button } from '../components/ui';
import {
  SubscriptionTier,
  TIER_CONFIG,
  SubscriptionStatus,
  updateSubscriptionTier,
} from '../lib/subscription';
import { useAuth } from '../contexts/AuthContext';

// Lazy-load IAP to handle Expo Go gracefully
let IAP: any = null;
try {
  IAP = require('expo-in-app-purchases');
} catch {
  console.log('[Paywall] expo-in-app-purchases not available');
}

type Props = {
  status: SubscriptionStatus;
  onDismiss: () => void;
  onUpgraded: () => void;
};

const tiers: { key: SubscriptionTier; highlight: boolean }[] = [
  { key: 'free', highlight: false },
  { key: 'starter', highlight: true },
  { key: 'pro', highlight: false },
];

export default function PaywallScreen({ status, onDismiss, onUpgraded }: Props) {
  const { user } = useAuth();
  const [purchasing, setPurchasing] = useState<string | null>(null);

  const handlePurchase = async (tier: SubscriptionTier) => {
    if (tier === 'free') return;
    if (!user?.id) return;

    const productId = TIER_CONFIG[tier].productId;
    if (!productId) return;

    if (!IAP) {
      // Development mode — simulate purchase
      Alert.alert(
        'Development Mode',
        `In production, this would start an Apple IAP purchase for ${TIER_CONFIG[tier].name} (${TIER_CONFIG[tier].priceLabel}).`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Simulate Purchase',
            onPress: async () => {
              setPurchasing(tier);
              const ok = await updateSubscriptionTier(user.id, tier);
              setPurchasing(null);
              if (ok) {
                Alert.alert('Upgraded!', `You're now on the ${TIER_CONFIG[tier].name} plan.`);
                onUpgraded();
              }
            },
          },
        ],
      );
      return;
    }

    // Real IAP flow
    try {
      setPurchasing(tier);

      // Connect to the App Store
      await IAP.connectAsync();

      // Get products
      const { results } = await IAP.getProductsAsync([productId]);
      if (!results || results.length === 0) {
        Alert.alert('Error', 'Product not found. Please try again later.');
        setPurchasing(null);
        return;
      }

      // Set up purchase listener
      IAP.setPurchaseListener(async ({ responseCode, results: purchases }: any) => {
        if (responseCode === IAP.IAPResponseCode.OK && purchases) {
          for (const purchase of purchases) {
            // Finish the transaction
            await IAP.finishTransactionAsync(purchase, false);
          }
          // Update tier in database
          await updateSubscriptionTier(user.id, tier);
          Alert.alert('Upgraded!', `You're now on the ${TIER_CONFIG[tier].name} plan.`);
          onUpgraded();
        } else if (responseCode === IAP.IAPResponseCode.USER_CANCELED) {
          // User cancelled — do nothing
        } else {
          Alert.alert('Error', 'Purchase failed. Please try again.');
        }
        setPurchasing(null);
      });

      // Start the purchase
      await IAP.purchaseItemAsync(productId);
    } catch (err: any) {
      console.error('IAP error:', err);
      Alert.alert('Error', err.message || 'Purchase failed.');
      setPurchasing(null);
    }
  };

  return (
    <ScreenContainer scroll={false} edges={['top']}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.limitCircle}>
            <Ionicons name="flash-outline" size={28} color={colors.accent} />
          </View>
          <Text style={styles.title}>Quote Limit Reached</Text>
          <Text style={styles.subtitle}>
            You've used {status.quotesUsed} of {status.quoteLimit === Infinity ? 'unlimited' : status.quoteLimit} quotes
            this month on the {TIER_CONFIG[status.tier].name} plan.
          </Text>
        </View>

        {/* Tier Cards */}
        <View style={styles.tiersContainer}>
          {tiers.map(({ key, highlight }) => {
            const config = TIER_CONFIG[key];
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
                <Text style={styles.tierPrice}>{config.priceLabel}</Text>
                <Text style={styles.tierQuotes}>
                  {config.quoteLimit === Infinity
                    ? 'Unlimited quotes'
                    : `${config.quoteLimit} quotes/month`}
                </Text>

                {isCurrent ? (
                  <View style={styles.currentBadge}>
                    <Text style={styles.currentBadgeText}>Current Plan</Text>
                  </View>
                ) : isUpgrade ? (
                  <Button
                    title={purchasing === key ? 'Processing...' : 'Upgrade'}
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
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xxxl,
  },
  limitCircle: {
    width: 64,
    height: 64,
    borderRadius: radii.pill,
    backgroundColor: colors.statusBg.warning,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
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
    borderColor: colors.accent,
    borderWidth: 2,
  },
  tierCardCurrent: {
    backgroundColor: colors.bg.input,
  },
  popularBadge: {
    position: 'absolute',
    top: -10,
    backgroundColor: colors.accent,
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
    ...typography.label,
    color: colors.accent,
  },
  tierQuotes: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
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
});
