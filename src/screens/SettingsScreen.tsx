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
  connectFreeAgent,
  disconnectFreeAgent,
  connectXero,
  disconnectXero,
  connectQuickBooks,
  disconnectQuickBooks,
  describeIntegration,
  getIntegration,
  IntegrationRow,
} from '../lib/integrations';

// SPT-206 — disconnect prompts now use Apple's native action sheet
// (UIAlertController in actionSheet style) on iOS instead of the
// centred Alert dialog. ActionSheetIOS slides up from the bottom
// with a destructive button, which is the iOS-native pattern for
// "confirm a destructive action". Falls back to Alert.alert on
// Android since ActionSheetIOS is iOS-only.
function confirmDisconnect(providerName: string, body: string, onConfirm: () => void) {
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: `Disconnect ${providerName}?`,
        message: body,
        options: ['Cancel', `Disconnect ${providerName}`],
        cancelButtonIndex: 0,
        destructiveButtonIndex: 1,
      },
      (buttonIndex) => {
        if (buttonIndex === 1) onConfirm();
      },
    );
    return;
  }
  Alert.alert(`Disconnect ${providerName}?`, body, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Disconnect', style: 'destructive', onPress: onConfirm },
  ]);
}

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
  // SPT-154 — FreeAgent integration row (or null if not connected).
  const [freeagent, setFreeagent] = useState<IntegrationRow | null>(null);
  const [freeagentBusy, setFreeagentBusy] = useState(false);
  // SPT-191 — Xero integration row.
  const [xero, setXero] = useState<IntegrationRow | null>(null);
  const [xeroBusy, setXeroBusy] = useState(false);
  // SPT-155 — QuickBooks integration row.
  const [qbo, setQbo] = useState<IntegrationRow | null>(null);
  const [qboBusy, setQboBusy] = useState(false);

  const refreshFreeagent = useCallback(async () => {
    if (!user?.id) return;
    const row = await getIntegration(user.id, 'freeagent');
    setFreeagent(row);
  }, [user?.id]);

  const refreshXero = useCallback(async () => {
    if (!user?.id) return;
    const row = await getIntegration(user.id, 'xero');
    setXero(row);
  }, [user?.id]);

  const refreshQbo = useCallback(async () => {
    if (!user?.id) return;
    const row = await getIntegration(user.id, 'quickbooks');
    setQbo(row);
  }, [user?.id]);

  const handleFreeagentTap = useCallback(async () => {
    if (!user?.id) return;

    // SPT-193 — escape hatch for 'stuck on Connecting...' state. If the
    // user re-taps the row while a previous flow is still in flight,
    // give them an explicit Cancel button so they can break out and
    // start over instead of staring at a dead label.
    if (freeagentBusy) {
      Alert.alert(
        'Connecting in progress',
        'A FreeAgent connection is in progress. Cancel it?',
        [
          { text: 'Keep waiting', style: 'cancel' },
          {
            text: 'Cancel attempt',
            style: 'destructive',
            onPress: () => {
              try {
                (WebBrowser as any).dismissAuthSession?.();
              } catch { /* noop */ }
              setFreeagentBusy(false);
            },
          },
        ],
      );
      return;
    }

    // SPT-186/194 — match describeIntegration: a 'connected' row is
    // genuinely connected (server-side refreshIfNeeded handles access
    // token rotation transparently). Only 'broken' or missing rows
    // should route to reconnect.
    const isConnected = !!freeagent && freeagent.status === 'connected';

    if (isConnected) {
      confirmDisconnect(
        'FreeAgent',
        'Stops pushing paid invoices and fees to FreeAgent.',
        async () => {
          setFreeagentBusy(true);
          try {
            await disconnectFreeAgent(user.id);
            await refreshFreeagent();
          } finally {
            setFreeagentBusy(false);
          }
        },
      );
      return;
    }

    // SPT-193 — try/finally guarantees freeagentBusy is reset no matter
    // what throws, so the row label can never get stuck on 'Connecting...'.
    setFreeagentBusy(true);
    let ok = false;
    try {
      ok = await connectFreeAgent(user.id);
      await refreshFreeagent();
    } catch (err) {
      console.error('[Settings] connectFreeAgent threw:', err);
    } finally {
      setFreeagentBusy(false);
    }
    if (!ok) {
      Alert.alert(
        'Could not connect FreeAgent',
        'Please try again, or contact support if it persists.',
      );
    }
  }, [user?.id, freeagent, freeagentBusy, refreshFreeagent]);

  // SPT-191 — Xero. Mirrors handleFreeagentTap with the Xero
  // disconnect/connect helpers. Same SPT-193 stuck-state safeguards.
  const handleXeroTap = useCallback(async () => {
    if (!user?.id) return;
    if (xeroBusy) {
      Alert.alert(
        'Connecting in progress',
        'A Xero connection is in progress. Cancel it?',
        [
          { text: 'Keep waiting', style: 'cancel' },
          {
            text: 'Cancel attempt',
            style: 'destructive',
            onPress: () => {
              try { (WebBrowser as any).dismissAuthSession?.(); } catch { /* noop */ }
              setXeroBusy(false);
            },
          },
        ],
      );
      return;
    }
    const isConnected = !!xero && xero.status === 'connected';
    if (isConnected) {
      confirmDisconnect(
        'Xero',
        'Stops pushing paid invoices and fees to Xero.',
        async () => {
          setXeroBusy(true);
          try {
            await disconnectXero(user.id);
            await refreshXero();
          } finally {
            setXeroBusy(false);
          }
        },
      );
      return;
    }
    setXeroBusy(true);
    let result: Awaited<ReturnType<typeof connectXero>> = { ok: false, reason: 'unknown' };
    try {
      result = await connectXero(user.id);
      await refreshXero();
    } catch (err) {
      console.error('[Settings] connectXero threw:', err);
      result = { ok: false, reason: 'unknown', detail: (err as Error)?.message };
    } finally {
      setXeroBusy(false);
    }
    if (!result.ok) {
      // Different reasons get different copy. The 'not_configured'
      // case is what Rafael will hit until he's registered the Xero
      // app at developer.xero.com and set the Supabase secrets, so
      // the message tells him exactly that — not a generic 'try again'.
      const messages: Record<string, { title: string; body: string }> = {
        not_configured: {
          title: 'Xero isn’t set up yet',
          body:
            'Register a Xero developer app at developer.xero.com, then run\n\nsupabase secrets set XERO_CLIENT_ID=… XERO_CLIENT_SECRET=…\n\non this project. The integration will work once those are set.',
        },
        invalid_session: {
          title: 'Sign-in expired',
          body: 'Sign out, sign back in, then reconnect Xero.',
        },
        network: {
          title: 'Couldn’t reach Xero',
          body: 'Check your internet connection and try again.',
        },
        cancelled: {
          title: 'Connection cancelled',
          body: 'Login closed before approval. Tap to retry.',
        },
        unknown: {
          title: 'Could not connect Xero',
          body: result.detail || 'Please try again, or contact support if it persists.',
        },
      };
      const m = messages[result.reason] ?? messages.unknown;
      Alert.alert(m.title, m.body);
    }
  }, [user?.id, xero, xeroBusy, refreshXero]);

  // SPT-155 — QuickBooks. Mirrors handleXeroTap.
  const handleQboTap = useCallback(async () => {
    if (!user?.id) return;
    if (qboBusy) {
      Alert.alert(
        'Connecting in progress',
        'A QuickBooks connection is in progress. Cancel it?',
        [
          { text: 'Keep waiting', style: 'cancel' },
          {
            text: 'Cancel attempt',
            style: 'destructive',
            onPress: () => {
              try { (WebBrowser as any).dismissAuthSession?.(); } catch { /* noop */ }
              setQboBusy(false);
            },
          },
        ],
      );
      return;
    }
    const isConnected = !!qbo && qbo.status === 'connected';
    if (isConnected) {
      confirmDisconnect(
        'QuickBooks',
        'Stops pushing paid invoices and fees to QuickBooks.',
        async () => {
          setQboBusy(true);
          try {
            await disconnectQuickBooks(user.id);
            await refreshQbo();
          } finally {
            setQboBusy(false);
          }
        },
      );
      return;
    }
    setQboBusy(true);
    let result: Awaited<ReturnType<typeof connectQuickBooks>> = { ok: false, reason: 'unknown' };
    try {
      result = await connectQuickBooks(user.id);
      await refreshQbo();
    } catch (err) {
      console.error('[Settings] connectQuickBooks threw:', err);
      result = { ok: false, reason: 'unknown', detail: (err as Error)?.message };
    } finally {
      setQboBusy(false);
    }
    if (!result.ok) {
      const messages: Record<string, { title: string; body: string }> = {
        not_configured: {
          title: 'QuickBooks isn’t set up yet',
          body:
            'Register an Intuit app at developer.intuit.com, then run\n\nsupabase secrets set QUICKBOOKS_CLIENT_ID=… QUICKBOOKS_CLIENT_SECRET=… QUICKBOOKS_LIVE_PUSH=true\n\non this project. The integration will work once those are set.',
        },
        invalid_session: {
          title: 'Sign-in expired',
          body: 'Sign out, sign back in, then reconnect QuickBooks.',
        },
        network: {
          title: 'Couldn’t reach QuickBooks',
          body: 'Check your internet connection and try again.',
        },
        cancelled: {
          title: 'Connection cancelled',
          body: 'Login closed before approval. Tap to retry.',
        },
        unknown: {
          title: 'Could not connect QuickBooks',
          body: result.detail || 'Please try again, or contact support if it persists.',
        },
      };
      const m = messages[result.reason] ?? messages.unknown;
      Alert.alert(m.title, m.body);
    }
  }, [user?.id, qbo, qboBusy, refreshQbo]);

  useFocusEffect(
    useCallback(() => {
      // SPT-193 — defensive zombie clear. If we left this screen with a
      // pending OAuth session (user backgrounded the app, switched
      // tabs, etc), kill it on return so the row state is sane.
      try { (WebBrowser as any).dismissAuthSession?.(); } catch { /* noop */ }
      setFreeagentBusy(false);
      setXeroBusy(false);
      setQboBusy(false);
      if (user?.id) {
        getSubscriptionStatus(user.id).then(setSubStatus);
        fetchEarnedTodayPence(user.id).then(setEarnedTodayPence);
        refreshFreeagent();
        refreshXero();
        refreshQbo();
      }
    }, [user?.id, refreshFreeagent, refreshXero, refreshQbo]),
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
          <Text style={styles.earnedTodaySubLabel}>After TradePals fees</Text>
        </View>
      </TouchableOpacity>

      {/* Account Section — top of page per SPT-134 */}
      <SectionHeader
        title="ACCOUNT"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Your Details"
          icon={<Ionicons name="person" size={18} color={colors.text.secondary} />}
          onPress={() => navigation.navigate('EditDetails')}
        />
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
          label="Earnings"
          icon={<Ionicons name="receipt" size={18} color={colors.text.secondary} />}
          onPress={() => navigation.navigate('Earnings')}
        />
        <SettingsRow
          label="Analytics"
          icon={<Ionicons name="bar-chart" size={18} color={colors.text.secondary} />}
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
          icon={<Ionicons name="help-buoy" size={18} color={colors.text.secondary} />}
          onPress={() => navigation.navigate('Support')}
        />
        <SettingsRow
          label="Saved Addresses"
          icon={<Ionicons name="bookmark" size={18} color={colors.text.secondary} />}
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
          separator={false}
        />
      </SettingsGroup>

      {/* SPT-231 — Integrations live in their own dedicated section
          rather than mixed in with Bank / Payouts / Earnings in the
          ACCOUNT group. They're a different mental model: connecting
          accounting providers, not managing the trader's own profile. */}
      <SectionHeader
        title="INTEGRATIONS"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="FreeAgent"
          icon={<ConnectionLogo provider="freeagent" size={26} />}
          value={freeagentBusy ? 'Connecting...' : describeIntegration(freeagent)}
          onPress={handleFreeagentTap}
        />
        <SettingsRow
          label="Xero"
          icon={<ConnectionLogo provider="xero" size={26} />}
          value={xeroBusy ? 'Connecting...' : describeIntegration(xero)}
          onPress={handleXeroTap}
        />
        <SettingsRow
          label="QuickBooks"
          icon={<ConnectionLogo provider="quickbooks" size={26} />}
          value={qboBusy ? 'Connecting...' : describeIntegration(qbo)}
          onPress={handleQboTap}
          separator={false}
        />
      </SettingsGroup>
      <Text style={styles.footnote}>
        Paid invoices + platform fees auto-push to your accounting tool.
      </Text>

      {/* Your Link Section */}
      <SectionHeader
        title="YOUR LINK"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Your Quote Code"
          icon={<Ionicons name="link" size={18} color={colors.text.secondary} />}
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
        Customers tap this link for an instant AI quote.
      </Text>

      {/* Subscription Section — SPT-134: demoted from a hero card to a single
          row that mirrors the rest of Settings. The right-side value shows
          the current tier; tapping pushes the same SubscriptionScreen as
          before. */}
      <SectionHeader
        title="SUBSCRIPTION"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Subscription"
          icon={<Ionicons name="card" size={18} color={colors.text.secondary} />}
          value={subStatus ? TIER_CONFIG[subStatus.tier].name : undefined}
          separator={false}
          onPress={() => navigation.navigate('Subscription')}
        />
      </SettingsGroup>
      {subStatus && (
        <Text style={styles.footnote}>
          {subStatus.quoteLimit === Infinity
            ? `${subStatus.quotesUsed} quotes used this month.`
            : `${subStatus.quotesUsed} of ${subStatus.quoteLimit} quotes used this month.`}
        </Text>
      )}

      {/* AI Section */}
      <SectionHeader
        title="AI"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Train Your AI"
          icon={<Ionicons name="sparkles" size={18} color={colors.text.secondary} />}
          separator={false}
          onPress={() => { if (requireFeature('ai_training')) navigation.navigate('TrainAI'); }}
        />
      </SettingsGroup>
      <Text style={styles.footnote}>
        Pricing, services, and custom AI instructions.
      </Text>

      {/* Notifications Section */}
      <SectionHeader
        title="NOTIFICATIONS"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Push Notifications"
          icon={<Ionicons name="notifications" size={18} color={colors.text.secondary} />}
          switchValue={notifications}
          onSwitchChange={() => setNotifications(!notifications)}
          showChevron={false}
          separator={false}
        />
      </SettingsGroup>
      <Text style={styles.footnote}>
        Get notified when your quote is ready.
      </Text>

      {/* Appearance Section — SPT-150 */}
      <SectionHeader
        title="APPEARANCE"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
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
      <Text style={styles.footnote}>
        System follows your iPhone’s Display setting.
      </Text>

      {/* SPT-217 — Invoice branding (colour + icon picker). */}
      <SectionHeader
        title="BRANDING"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Invoice branding"
          icon={<Ionicons name="color-palette" size={18} color={colors.text.secondary} />}
          separator={false}
          onPress={() => navigation.navigate('InvoiceBranding')}
        />
      </SettingsGroup>
      <Text style={styles.footnote}>
        Brand colour + icon shown on customer-facing invoices.
      </Text>

      {/* About Section */}
      <SectionHeader
        title="ABOUT"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        {/* SPT-219 — Walkthrough lives here (canonical), no longer
            in per-screen header help buttons. */}
        <SettingsRow
          label="App walkthrough"
          icon={<Ionicons name="play-circle-outline" size={18} color={colors.text.secondary} />}
          onPress={() => setShowWalkthrough(true)}
        />
        <SettingsRow label="Terms of Service" onPress={() => Linking.openURL('https://TradePals.co/terms')} />
        <SettingsRow label="Privacy Policy" onPress={() => Linking.openURL('https://TradePals.co/privacy')} />
        <SettingsRow label="Version" value="1.0.0" separator={false} />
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
