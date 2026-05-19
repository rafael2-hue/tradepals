import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  Share,
  Linking,
  TouchableOpacity,
  ScrollView,
  ActionSheetIOS,
  Platform,
  Image,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { ScreenContainer, ScreenHeader, SectionHeader, SettingsGroup, SettingsRow, ConnectionLogo, HelpWalkthrough } from '../components/ui';
import type { HelpSlide } from '../components/ui';
import { getSubscriptionStatus, TIER_CONFIG, SubscriptionStatus, hasFeatureAccess, getFeatureUpgradeInfo, Feature } from '../lib/subscription';
import { fetchEarnedTodayPence } from '../lib/payouts';
import { useTheme, ThemePreference } from '../contexts/ThemeContext';
import { fontFamilies } from '../constants/typography';
import { formatGBP } from '../lib/utils';
import {
  getIntegration,
  IntegrationRow,
} from '../lib/integrations';

// SPT-242 - Integrations live in their own slide-up sheet
// (IntegrationsScreen). Settings only owns the summary label on the
// row that opens the sheet. Counts the providers that are currently
// in a healthy 'connected' state.
function describeIntegrationsSummary(
  freeagent: IntegrationRow | null,
  xero: IntegrationRow | null,
  qbo: IntegrationRow | null,
): string {
  const rows = [freeagent, xero, qbo];
  const connected = rows.filter((r) => r?.status === 'connected').length;
  if (connected === 0) return 'Not connected';
  if (connected === rows.length) return 'All connected';
  return `${connected} connected`;
}

// SPT-242 - confirmDisconnect moved into IntegrationsScreen alongside
// the connect/disconnect handlers. Settings no longer owns the
// integration lifecycle.

// SPT-219 — single canonical walkthrough deck. Migrated from
// NewQuoteScreen so the per-screen help buttons could be retired.
const WALKTHROUGH_SLIDES: HelpSlide[] = [
  {
    icon: 'options',
    title: 'Choose an Option',
    subtitle: 'Send an Estimate, write each line yourself, or run a live camera session — pick whichever is fastest.',
  },
  {
    icon: 'flash',
    title: 'AI Generates the Quote',
    subtitle: 'AI uses your pricing rules to generate a detailed quote in seconds.',
  },
  {
    icon: 'send',
    title: 'Send to Your Customer',
    subtitle: 'Review, tweak if needed, then share to collect payment.',
  },
];

export default function SettingsScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { electrician, signOut, user } = useAuth();
  const { preference: themePreference, setPreference: setThemePreference } = useTheme();
  const [notifications, setNotifications] = useState(true);
  // SPT-219 — single canonical entry point for the walkthrough now
  // that the per-screen help buttons are gone.
  const [showWalkthrough, setShowWalkthrough] = useState(false);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [earnedTodayPence, setEarnedTodayPence] = useState(0);
  // SPT-242 - Integration rows kept here only to drive the summary
  // label on the Integrations Settings row. Connect/disconnect handlers
  // + busy-state + per-row OAuth-error copy live in IntegrationsScreen.
  const [freeagent, setFreeagent] = useState<IntegrationRow | null>(null);
  const [xero, setXero] = useState<IntegrationRow | null>(null);
  const [qbo, setQbo] = useState<IntegrationRow | null>(null);

  const refreshIntegrations = useCallback(async () => {
    if (!user?.id) return;
    const [fa, xr, qb] = await Promise.all([
      getIntegration(user.id, 'freeagent'),
      getIntegration(user.id, 'xero'),
      getIntegration(user.id, 'quickbooks'),
    ]);
    setFreeagent(fa);
    setXero(xr);
    setQbo(qb);
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      if (user?.id) {
        getSubscriptionStatus(user.id).then(setSubStatus);
        fetchEarnedTodayPence(user.id).then(setEarnedTodayPence);
        refreshIntegrations();
      }
    }, [user?.id, refreshIntegrations]),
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
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader title="Settings" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >

      {/* SPT-128 — Profile card now leads with today's earnings instead of
          the share link. The slug stays accessible via the Your Quote Code
          row in the Your Link section below — no functionality lost, just
          replaced the prominent surface with something that earns the
          electrician's eye every time they open Settings. */}
      {/* SPT-284 — enlarged, heavily-blurred logo_url as a subtle hue
          background. Wrapped in a clip view (separate from the outer
          card shadow) so the rounded corners mask the blurred image
          cleanly on both iOS + Android. An opaque colors.bg.card
          overlay sits on top of the blur to keep text fully readable. */}
      <TouchableOpacity
        style={styles.profileCard}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('Payouts')}
      >
        {electrician?.logo_url ? (
          <View style={styles.profileCardBgClip} pointerEvents="none">
            <Image
              source={{ uri: electrician.logo_url }}
              style={styles.profileCardBg}
              blurRadius={40}
              resizeMode="cover"
            />
            <View style={styles.profileCardOverlay} />
          </View>
        ) : null}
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
          <Text style={styles.earnedTodaySubLabel}>After TradePals fees</Text>
        </View>
      </TouchableOpacity>

      {/* SPT-285 — Consolidated from 10 fragmented sections to 4 groups
          ordered by mental model + usage frequency. MONEY first (highest
          frequency), HELP & ACCOUNT last. Sign Out moved out of the old
          ACCOUNT group to the end of HELP & ACCOUNT so it's findable on
          autopilot. Delete Account stays in its own standalone group at
          the very bottom (SPT-142 — never adjacent to Sign Out). */}

      {/* MONEY — bank, payouts, accounting integrations, subscription,
          analytics. Analytics row will be removed by SPT-279. */}
      <SectionHeader
        title="MONEY"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Bank details"
          icon={<Ionicons name="business" size={18} color={colors.text.secondary} />}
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
          icon={<Ionicons name="cash" size={18} color={colors.text.secondary} />}
          onPress={() => navigation.navigate('Payouts')}
        />
        <SettingsRow
          label="Accounting"
          subtitle="Push to your books"
          icon={<Ionicons name="book" size={18} color={colors.text.secondary} />}
          value={describeIntegrationsSummary(freeagent, xero, qbo)}
          onPress={() => navigation.navigate('Integrations')}
        />
        <SettingsRow
          label="Subscription"
          icon={<Ionicons name="card" size={18} color={colors.text.secondary} />}
          value={subStatus ? TIER_CONFIG[subStatus.tier].name : undefined}
          onPress={() => navigation.navigate('Subscription')}
        />
        <SettingsRow
          label="Analytics"
          icon={<Ionicons name="bar-chart" size={18} color={colors.text.secondary} />}
          onPress={() => {
            if (!requireFeature('analytics_dashboard')) return;
            navigation.navigate('Analytics');
          }}
          separator={false}
        />
      </SettingsGroup>
      {subStatus && (
        <Text style={styles.footnote}>
          {subStatus.quoteLimit === Infinity
            ? `${subStatus.quotesUsed} quotes used this month.`
            : `${subStatus.quotesUsed} of ${subStatus.quoteLimit} quotes used this month.`}
        </Text>
      )}

      {/* BUSINESS — your trader profile + the things customers see. */}
      <SectionHeader
        title="BUSINESS"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Your Details"
          icon={<Ionicons name="person" size={18} color={colors.text.secondary} />}
          onPress={() => navigation.navigate('EditDetails')}
        />
        <SettingsRow
          label="Your Quote Code"
          icon={<Ionicons name="link" size={18} color={colors.text.secondary} />}
          value={electrician?.slug ?? undefined}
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
        <SettingsRow
          label="Invoice branding"
          icon={<Ionicons name="color-palette" size={18} color={colors.text.secondary} />}
          onPress={() => navigation.navigate('InvoiceBranding')}
        />
        <SettingsRow
          label="Train Your AI"
          icon={<Ionicons name="sparkles" size={18} color={colors.text.secondary} />}
          onPress={() => { if (requireFeature('ai_training')) navigation.navigate('TrainAI'); }}
          separator={false}
        />
      </SettingsGroup>

      {/* APP — how the app behaves on this device. */}
      <SectionHeader
        title="APP"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Push Notifications"
          icon={<Ionicons name="notifications" size={18} color={colors.text.secondary} />}
          switchValue={notifications}
          onSwitchChange={() => setNotifications(!notifications)}
          showChevron={false}
        />
        {(['light', 'dark', 'system'] as ThemePreference[]).map((opt, i, arr) => {
          const label = opt === 'light' ? 'Light' : opt === 'dark' ? 'Dark' : 'System';
          const iconName: 'sunny' | 'moon' | 'phone-portrait' =
            opt === 'light' ? 'sunny' : opt === 'dark' ? 'moon' : 'phone-portrait';
          const isSelected = themePreference === opt;
          return (
            <SettingsRow
              key={opt}
              label={label}
              icon={<Ionicons name={iconName} size={18} color={colors.text.secondary} />}
              rightContent={
                isSelected ? (
                  <Ionicons name="checkmark" size={18} color={colors.payment} />
                ) : undefined
              }
              showChevron={false}
              separator={i !== arr.length - 1}
              onPress={() => setThemePreference(opt)}
            />
          );
        })}
      </SettingsGroup>

      {/* HELP & ACCOUNT — reference rows + session controls.
          Sign Out sits at the very bottom of this group (above the
          standalone Delete Account group below) so it's findable
          without scanning. */}
      <SectionHeader
        title="HELP & ACCOUNT"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Support"
          icon={<Ionicons name="help-buoy" size={18} color={colors.text.secondary} />}
          onPress={() => navigation.navigate('Support')}
        />
        {/* SPT-219 — Walkthrough's canonical entry; per-screen header
            help buttons were retired in favour of this one. */}
        <SettingsRow
          label="App walkthrough"
          icon={<Ionicons name="play-circle-outline" size={18} color={colors.text.secondary} />}
          onPress={() => setShowWalkthrough(true)}
        />
        <SettingsRow label="Terms of Service" onPress={() => Linking.openURL('https://TradePals.co/terms')} />
        <SettingsRow label="Privacy Policy" onPress={() => Linking.openURL('https://TradePals.co/privacy')} />
        <SettingsRow label="Version" value="1.0.0" />
        <SettingsRow
          label="Sign Out"
          destructive
          onPress={() => Alert.alert('Sign Out', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign Out', style: 'destructive', onPress: signOut },
          ])}
          showChevron={false}
          separator={false}
        />
      </SettingsGroup>

      <HelpWalkthrough
        visible={showWalkthrough}
        onDismiss={() => setShowWalkthrough(false)}
        slides={WALKTHROUGH_SLIDES}
      />

      {/* SPT-142 — Delete Account is the nuclear option; pushed to the very
          bottom of the page so it's never adjacent to Sign Out and a stray
          tap can't trigger account deletion. */}
      <SettingsGroup style={{ marginTop: layout.sectionGap }}>
        <SettingsRow
          label={deleting ? 'Deleting...' : 'Delete Account'}
          destructive
          onPress={() => {
            Alert.alert(
              'Delete Account?',
              'Permanently deletes your account, jobs, quotes, AI data, and certificates. Cannot be undone.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete Everything',
                  style: 'destructive',
                  onPress: async () => {
                    if (!user?.id) return;
                    setDeleting(true);
                    try {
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

      <View style={{ height: 120 }} />
      </ScrollView>
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },

  /* Profile Card — matches lead page card aesthetic (shadows.sm) */
  profileCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shadows.sm,
  },
  // SPT-284 — clip view sits underneath the content layers but inside
  // the card's rounded corners. Keeps the blurred image from bleeding
  // past the radius. Separate from the outer card so the shadow on
  // profileCard isn't clipped.
  profileCardBgClip: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  profileCardBg: {
    ...StyleSheet.absoluteFillObject,
  },
  // ~82% opacity over the blur lets a hint of the logo's hue show
  // through while keeping text contrast WCAG-AA against text.primary.
  profileCardOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.bg.card,
    opacity: 0.82,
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
  earnedTodaySubLabel: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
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
