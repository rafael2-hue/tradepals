import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  Share,
  Linking,
  TouchableOpacity,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { ScreenContainer, ScreenHeader, SectionHeader, SettingsGroup, SettingsRow, IconButton } from '../components/ui';
import { getSubscriptionStatus, TIER_CONFIG, SubscriptionStatus, hasFeatureAccess, getFeatureUpgradeInfo, Feature } from '../lib/subscription';
import { fetchEarnedTodayPence } from '../lib/payouts';
import { fontFamilies } from '../constants/typography';
import { formatGBP } from '../lib/utils';

export default function SettingsScreen({ navigation }: { navigation: any }) {
  const { electrician, signOut, user } = useAuth();
  const [notifications, setNotifications] = useState(true);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [earnedTodayPence, setEarnedTodayPence] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (user?.id) {
        getSubscriptionStatus(user.id).then(setSubStatus);
        fetchEarnedTodayPence(user.id).then(setEarnedTodayPence);
      }
    }, [user?.id]),
  );

  const tier = subStatus?.tier ?? 'free';

  const requireFeature = (feature: Feature): boolean => {
    if (hasFeatureAccess(tier, feature)) return true;
    const info = getFeatureUpgradeInfo(feature);
    Alert.alert(
      `${info.requiredTier} Plan Required`,
      `${info.name} is available on the ${info.requiredTier} plan and above. Upgrade to unlock this feature.`,
      [
        { text: 'Maybe Later', style: 'cancel' },
        { text: 'View Plans', onPress: () => navigation.navigate('Subscription') },
      ],
    );
    return false;
  };

  return (
    <ScreenContainer
      edges={['top']}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Back button + title — Settings is now pushed from the tab root
          via the profile avatar, so it needs a way back. */}
      <View style={styles.titleRow}>
        <IconButton onPress={() => navigation.goBack()} accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={22} color={colors.text.primary} />
        </IconButton>
        <Text style={styles.pageTitle}>Settings</Text>
        <View style={styles.titleRowSpacer} />
      </View>

      {/* SPT-128 — Profile card now leads with today's earnings instead of
          the share link. The slug stays accessible via the Your Quote Code
          row in the Your Link section below — no functionality lost, just
          replaced the prominent surface with something that earns the
          electrician's eye every time they open Settings. */}
      <TouchableOpacity
        style={styles.profileCard}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('Payouts')}
      >
        <View style={styles.profileInfo}>
          <Text style={styles.profileBusiness}>
            {electrician?.business_name ?? 'My Business'}
          </Text>
          <Text style={styles.profileContact}>
            {electrician?.contact_name ?? 'Not set'}
          </Text>
        </View>
        <View style={styles.earnedTodayBlock}>
          <Text style={styles.earnedTodayLabel}>EARNED TODAY</Text>
          <Text style={styles.earnedTodayValue}>
            {formatGBP(earnedTodayPence / 100)}
          </Text>
        </View>
      </TouchableOpacity>

      {/* Subscription Card */}
      {subStatus && (
        <TouchableOpacity
          style={styles.subCard}
          activeOpacity={0.7}
          onPress={() => navigation.navigate('Subscription')}
        >
          <View style={styles.subCardLeft}>
            <View style={styles.subPlanRow}>
              <Text style={styles.subPlanName}>{TIER_CONFIG[subStatus.tier].name} Plan</Text>
              {subStatus.tier === 'free' && (
                <View style={styles.upgradePill}>
                  <Text style={styles.upgradePillText}>Upgrade</Text>
                </View>
              )}
            </View>
            <Text style={styles.subQuotesUsed}>
              {subStatus.quoteLimit === Infinity
                ? `${subStatus.quotesUsed} quotes used`
                : `${subStatus.quotesUsed} / ${subStatus.quoteLimit} quotes used`}
            </Text>
            {subStatus.tier === 'free' && (
              <View style={styles.subProgressTrack}>
                <View
                  style={[
                    styles.subProgressFill,
                    { width: `${Math.min(100, (subStatus.quotesUsed / subStatus.quoteLimit) * 100)}%` },
                  ]}
                />
              </View>
            )}
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
        </TouchableOpacity>
      )}

      {/* AI Section */}
      <SectionHeader
        title="AI"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Train Your AI"
          icon={<Ionicons name="sparkles" size={18} color={colors.payment} />}
          onPress={() => { if (requireFeature('ai_training')) navigation.navigate('TrainAI'); }}
        />
        <SettingsRow
          label="Test Your AI"
          icon={<Ionicons name="sparkles" size={18} color={colors.payment} />}
          separator={false}
          onPress={async () => {
            const camResult = await Camera.requestCameraPermissionsAsync();
            if (!camResult.granted) {
              Alert.alert(
                'Camera Required',
                'Camera access is needed for the AI session.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Open Settings', onPress: () => Linking.openSettings() },
                ],
              );
              return;
            }
            const micResult = await Audio.requestPermissionsAsync();
            if (!micResult.granted) {
              Alert.alert(
                'Microphone Required',
                'Microphone access is needed for the AI session.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Open Settings', onPress: () => Linking.openSettings() },
                ],
              );
              return;
            }
            navigation.navigate('TestLiveSession', { testMode: true });
          }}
        />
      </SettingsGroup>
      <Text style={styles.footnote}>
        Set pricing, services, and custom instructions. Test how your AI performs before sharing with customers.
      </Text>

      {/* Your Link Section */}
      <SectionHeader
        title="YOUR LINK"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Your Quote Code"
          value={electrician?.slug ?? undefined}
          separator={false}
          onPress={() => {
            if (electrician?.slug) {
              Alert.alert('Quote Code', electrician.slug, [
                {
                  text: 'Copy Code',
                  onPress: () => {
                    Clipboard.setStringAsync(electrician.slug!);
                    Alert.alert('Copied!', 'Quote code copied to clipboard.');
                  },
                },
                {
                  text: 'Share Link',
                  onPress: () => {
                    if (!requireFeature('customer_link')) return;
                    Share.share({
                      message: `Get a free instant quote for your electrical work: https://TradePals.co/${electrician.slug}`,
                      url: `https://TradePals.co/${electrician.slug}`,
                    });
                  },
                },
                { text: 'Cancel', style: 'cancel' },
              ]);
            }
          }}
        />
      </SettingsGroup>
      <Text style={styles.footnote}>
        Share this link with customers so they can get an instant AI quote.
      </Text>

      {/* Account Section — now includes Sign Out */}
      <SectionHeader
        title="ACCOUNT"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Your Details"
          onPress={() => navigation.navigate('EditDetails')}
        />
        <SettingsRow
          label="Bank details"
          value={
            electrician?.stripe_charges_enabled && electrician?.stripe_payouts_enabled
              ? `\u2022\u2022${electrician.bank_last4 ?? ''}`
              : electrician?.stripe_account_id
                ? 'Pending verification'
                : 'Not set up'
          }
          onPress={() => navigation.navigate('BankDetails')}
        />
        <SettingsRow
          label="Payouts"
          icon={<Ionicons name="cash-outline" size={18} color={colors.payment} />}
          onPress={() => navigation.navigate('Payouts')}
        />
        <SettingsRow
          label="Earnings"
          icon={<Ionicons name="receipt-outline" size={18} color={colors.payment} />}
          onPress={() => navigation.navigate('Earnings')}
        />
        <SettingsRow
          label="Analytics"
          icon={<Ionicons name="bar-chart-outline" size={18} color={colors.payment} />}
          onPress={() => {
            if (!requireFeature('analytics_dashboard')) return;
            navigation.navigate('Analytics');
          }}
        />
        {/* SPT-70 — Referral Earnings is now its own primary tab; the
            Settings row was removed to avoid a duplicate entry point.
            Support moved into Settings as a sub-row in its place. */}
        <SettingsRow
          label="Support"
          icon={<Ionicons name="help-buoy-outline" size={18} color={colors.payment} />}
          onPress={() => navigation.navigate('Support')}
        />
        <SettingsRow
          label="Saved Addresses"
          onPress={() => {
            Alert.alert('Coming Soon', 'Saved addresses will be available in a future update.');
          }}
        />
        <SettingsRow
          label="Sign Out"
          destructive
          onPress={() => Alert.alert('Sign Out', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign Out', style: 'destructive', onPress: signOut },
          ])}
          showChevron={false}
        />
        <SettingsRow
          label={deleting ? 'Deleting...' : 'Delete Account'}
          destructive
          onPress={() => {
            Alert.alert(
              'Delete Account?',
              'This will permanently delete your account, all your jobs, quotes, AI training data, certificates, and cannot be undone.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete Everything',
                  style: 'destructive',
                  onPress: async () => {
                    if (!user?.id) return;
                    setDeleting(true);
                    try {
                      // Get the user's email for verification — the edge
                      // function checks that the email matches the user_id
                      // to prevent unauthorized deletion via guessed UUIDs.
                      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
                      const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
                      const res = await fetch(`${supabaseUrl}/functions/v1/delete-account`, {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          'apikey': anonKey,
                          'Authorization': `Bearer ${anonKey}`,
                        },
                        body: JSON.stringify({
                          user_id: user.id,
                          confirm_email: user.email,
                        }),
                      });
                      const data = await res.json();
                      if (!res.ok || data.error) {
                        Alert.alert('Error', `Delete failed: ${data.error || res.status}`);
                        setDeleting(false);
                        return;
                      }
                      await signOut();
                    } catch (e: any) {
                      Alert.alert('Error', `Delete failed: ${e?.message || 'Unknown error'}`);
                      setDeleting(false);
                    }
                  },
                },
              ],
            );
          }}
          showChevron={false}
          separator={false}
        />
      </SettingsGroup>

      {/* Notifications Section */}
      <SectionHeader
        title="NOTIFICATIONS"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Push Notifications"
          switchValue={notifications}
          onSwitchChange={() => setNotifications(!notifications)}
          showChevron={false}
          separator={false}
        />
      </SettingsGroup>
      <Text style={styles.footnote}>
        Get notified when your quote is ready.
      </Text>

      {/* About Section */}
      <SectionHeader
        title="ABOUT"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow label="Terms of Service" onPress={() => Linking.openURL('https://TradePals.co/terms')} />
        <SettingsRow label="Privacy Policy" onPress={() => Linking.openURL('https://TradePals.co/privacy')} />
        <SettingsRow label="Version" value="1.0.0" separator={false} />
      </SettingsGroup>

      <View style={{ height: 120 }} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
    marginBottom: spacing.lg,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -spacing.sm,
  },
  titleRowSpacer: {
    width: 40,
  },
  pageTitle: {
    ...typography.h1,
    color: colors.text.primary,
    flex: 1,
    textAlign: 'center',
  },

  /* Profile Card — matches lead page card aesthetic (shadows.sm) */
  profileCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  profileInfo: {
    flex: 1,
    marginRight: spacing.md,
  },
  profileBusiness: {
    ...typography.h3,
    color: colors.text.primary,
  },
  profileContact: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  earnedTodayBlock: {
    alignItems: 'flex-end',
  },
  earnedTodayLabel: {
    ...typography.overline,
    fontSize: 10,
    color: colors.text.tertiary,
    letterSpacing: 1,
  },
  earnedTodayValue: {
    color: colors.text.primary,
    fontFamily: fontFamilies.medium,
    fontSize: 24,
    letterSpacing: -0.5,
    marginTop: spacing.xs,
  },

  /* Subscription Card */
  subCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border.light,
    marginTop: spacing.lg,
    ...shadows.sm,
  },
  subCardLeft: {
    flex: 1,
    marginRight: spacing.md,
  },
  subPlanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  subPlanName: {
    ...typography.label,
    color: colors.text.primary,
    fontSize: 16,
  },
  upgradePill: {
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  upgradePillText: {
    ...typography.captionBold,
    color: colors.white,
    fontSize: 10,
  },
  subQuotesUsed: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  subProgressTrack: {
    height: 4,
    backgroundColor: colors.bg.input,
    borderRadius: 2,
    marginTop: spacing.sm,
    overflow: 'hidden',
  },
  subProgressFill: {
    height: 4,
    backgroundColor: colors.accent,
    borderRadius: 2,
  },

  /* Footnote */
  footnote: {
    ...typography.caption,
    color: colors.text.tertiary,
    paddingTop: spacing.sm,
    lineHeight: 19,
  },

  /* Footer */
  footer: {
    alignItems: 'center',
    paddingTop: spacing.xxxl,
  },
  footerBusiness: {
    ...typography.labelSm,
    color: colors.text.secondary,
  },
  footerPowered: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.xs,
  },
});
