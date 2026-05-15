import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Platform,
  ActionSheetIOS,
  ImageSourcePropType,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui';
import {
  IntegrationRow,
  connectFreeAgent,
  disconnectFreeAgent,
  connectXero,
  disconnectXero,
  connectQuickBooks,
  disconnectQuickBooks,
  getIntegration,
} from '../lib/integrations';

// SPT-242 - dedicated integrations sheet. Replaces the inline
// SettingsGroup row list with a slide-up sheet that shows each
// provider as a full detail card (logo + benefits + charges + CTA).
// Mirrors the FreeAgent web "Payment solutions" page but stacked
// vertically (one card per row, full sheet width) so the mobile
// layout doesn't require horizontal scroll.

type ProviderId = 'freeagent' | 'xero' | 'quickbooks';

const LOGO_ASSETS: Record<ProviderId, ImageSourcePropType> = {
  freeagent: require('../../assets/connections/freeagent.png'),
  xero: require('../../assets/connections/xero.png'),
  quickbooks: require('../../assets/connections/quickbooks.png'),
};

type ProviderConfig = {
  id: ProviderId;
  name: string;
  benefits: string[];
  charges: string[];
  setupUrl: string;
};

const PROVIDERS: ProviderConfig[] = [
  {
    id: 'freeagent',
    name: 'FreeAgent',
    benefits: [
      'Auto-push paid invoices to your FreeAgent ledger',
      'Reconcile TradePals platform fees automatically',
      'Keep your books in sync without manual exports',
    ],
    charges: [
      'Included with your FreeAgent subscription — no extra TradePals fee.',
    ],
    setupUrl: 'https://www.freeagent.com',
  },
  {
    id: 'xero',
    name: 'Xero',
    benefits: [
      'Auto-push paid invoices to your Xero ledger',
      'Map customers and tax codes automatically',
      'Pull statement lines back for reconciliation',
    ],
    charges: [
      'Included with your Xero subscription — no extra TradePals fee.',
    ],
    setupUrl: 'https://www.xero.com',
  },
  {
    id: 'quickbooks',
    name: 'QuickBooks',
    benefits: [
      'Auto-push paid invoices to QuickBooks Online',
      'Sync customers and invoice numbers across both tools',
      'Reconcile TradePals platform fees automatically',
    ],
    charges: [
      'Included with your QuickBooks Online subscription — no extra TradePals fee.',
    ],
    setupUrl: 'https://quickbooks.intuit.com',
  },
];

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
    { text: `Disconnect ${providerName}`, style: 'destructive', onPress: onConfirm },
  ]);
}

export default function IntegrationsScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = makeStyles(colors);
  const { user } = useAuth();

  const [freeagent, setFreeagent] = useState<IntegrationRow | null>(null);
  const [xero, setXero] = useState<IntegrationRow | null>(null);
  const [qbo, setQbo] = useState<IntegrationRow | null>(null);
  const [freeagentBusy, setFreeagentBusy] = useState(false);
  const [xeroBusy, setXeroBusy] = useState(false);
  const [qboBusy, setQboBusy] = useState(false);

  const refresh = useCallback(async () => {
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
      // SPT-193 - defensive zombie clear. If we left mid-OAuth, kill
      // the session on return so the row state is sane.
      try { (WebBrowser as any).dismissAuthSession?.(); } catch { /* noop */ }
      setFreeagentBusy(false);
      setXeroBusy(false);
      setQboBusy(false);
      refresh();
    }, [refresh]),
  );

  const handleFreeagentTap = useCallback(async () => {
    if (!user?.id) return;
    if (freeagentBusy) {
      Alert.alert('Connecting in progress', 'A FreeAgent connection is in progress. Cancel it?', [
        { text: 'Keep waiting', style: 'cancel' },
        {
          text: 'Cancel attempt',
          style: 'destructive',
          onPress: () => {
            try { (WebBrowser as any).dismissAuthSession?.(); } catch { /* noop */ }
            setFreeagentBusy(false);
          },
        },
      ]);
      return;
    }
    const isConnected = !!freeagent && freeagent.status === 'connected';
    if (isConnected) {
      confirmDisconnect('FreeAgent', 'Stops pushing paid invoices and fees to FreeAgent.', async () => {
        setFreeagentBusy(true);
        try {
          await disconnectFreeAgent(user.id);
          await refresh();
        } finally { setFreeagentBusy(false); }
      });
      return;
    }
    setFreeagentBusy(true);
    let ok = false;
    try {
      ok = await connectFreeAgent(user.id);
      await refresh();
    } catch (err) {
      console.error('[Integrations] connectFreeAgent threw:', err);
    } finally { setFreeagentBusy(false); }
    if (!ok) {
      Alert.alert('Could not connect FreeAgent', 'Please try again, or contact support if it persists.');
    }
  }, [user?.id, freeagent, freeagentBusy, refresh]);

  const handleXeroTap = useCallback(async () => {
    if (!user?.id) return;
    if (xeroBusy) {
      Alert.alert('Connecting in progress', 'A Xero connection is in progress. Cancel it?', [
        { text: 'Keep waiting', style: 'cancel' },
        {
          text: 'Cancel attempt',
          style: 'destructive',
          onPress: () => {
            try { (WebBrowser as any).dismissAuthSession?.(); } catch { /* noop */ }
            setXeroBusy(false);
          },
        },
      ]);
      return;
    }
    const isConnected = !!xero && xero.status === 'connected';
    if (isConnected) {
      confirmDisconnect('Xero', 'Stops pushing paid invoices and fees to Xero.', async () => {
        setXeroBusy(true);
        try {
          await disconnectXero(user.id);
          await refresh();
        } finally { setXeroBusy(false); }
      });
      return;
    }
    setXeroBusy(true);
    let result: Awaited<ReturnType<typeof connectXero>> = { ok: false, reason: 'unknown' };
    try {
      result = await connectXero(user.id);
      await refresh();
    } catch (err) {
      console.error('[Integrations] connectXero threw:', err);
      result = { ok: false, reason: 'unknown', detail: (err as Error)?.message };
    } finally { setXeroBusy(false); }
    if (!result.ok) {
      const messages: Record<string, { title: string; body: string }> = {
        not_configured: {
          title: 'Xero isn’t set up yet',
          body: 'Register a Xero developer app at developer.xero.com, then run\n\nsupabase secrets set XERO_CLIENT_ID=… XERO_CLIENT_SECRET=…\n\non this project. The integration will work once those are set.',
        },
        invalid_session: { title: 'Sign-in expired', body: 'Sign out, sign back in, then reconnect Xero.' },
        network: { title: 'Couldn’t reach Xero', body: 'Check your internet connection and try again.' },
        cancelled: { title: 'Connection cancelled', body: 'Login closed before approval. Tap to retry.' },
        unknown: { title: 'Could not connect Xero', body: result.detail || 'Please try again, or contact support if it persists.' },
      };
      const m = messages[result.reason] ?? messages.unknown;
      Alert.alert(m.title, m.body);
    }
  }, [user?.id, xero, xeroBusy, refresh]);

  const handleQboTap = useCallback(async () => {
    if (!user?.id) return;
    if (qboBusy) {
      Alert.alert('Connecting in progress', 'A QuickBooks connection is in progress. Cancel it?', [
        { text: 'Keep waiting', style: 'cancel' },
        {
          text: 'Cancel attempt',
          style: 'destructive',
          onPress: () => {
            try { (WebBrowser as any).dismissAuthSession?.(); } catch { /* noop */ }
            setQboBusy(false);
          },
        },
      ]);
      return;
    }
    const isConnected = !!qbo && qbo.status === 'connected';
    if (isConnected) {
      confirmDisconnect('QuickBooks', 'Stops pushing paid invoices and fees to QuickBooks.', async () => {
        setQboBusy(true);
        try {
          await disconnectQuickBooks(user.id);
          await refresh();
        } finally { setQboBusy(false); }
      });
      return;
    }
    setQboBusy(true);
    let result: Awaited<ReturnType<typeof connectQuickBooks>> = { ok: false, reason: 'unknown' };
    try {
      result = await connectQuickBooks(user.id);
      await refresh();
    } catch (err) {
      console.error('[Integrations] connectQuickBooks threw:', err);
      result = { ok: false, reason: 'unknown', detail: (err as Error)?.message };
    } finally { setQboBusy(false); }
    if (!result.ok) {
      const messages: Record<string, { title: string; body: string }> = {
        not_configured: {
          title: 'QuickBooks isn’t set up yet',
          body: 'Register an Intuit app at developer.intuit.com, then run\n\nsupabase secrets set QUICKBOOKS_CLIENT_ID=… QUICKBOOKS_CLIENT_SECRET=… QUICKBOOKS_LIVE_PUSH=true\n\non this project. The integration will work once those are set.',
        },
        invalid_session: { title: 'Sign-in expired', body: 'Sign out, sign back in, then reconnect QuickBooks.' },
        network: { title: 'Couldn’t reach QuickBooks', body: 'Check your internet connection and try again.' },
        cancelled: { title: 'Connection cancelled', body: 'Login closed before approval. Tap to retry.' },
        unknown: { title: 'Could not connect QuickBooks', body: result.detail || 'Please try again, or contact support if it persists.' },
      };
      const m = messages[result.reason] ?? messages.unknown;
      Alert.alert(m.title, m.body);
    }
  }, [user?.id, qbo, qboBusy, refresh]);

  const handlerFor = (id: ProviderId) => {
    if (id === 'freeagent') return handleFreeagentTap;
    if (id === 'xero') return handleXeroTap;
    return handleQboTap;
  };
  const rowFor = (id: ProviderId): IntegrationRow | null => {
    if (id === 'freeagent') return freeagent;
    if (id === 'xero') return xero;
    return qbo;
  };
  const busyFor = (id: ProviderId) => {
    if (id === 'freeagent') return freeagentBusy;
    if (id === 'xero') return xeroBusy;
    return qboBusy;
  };

  return (
    <View style={styles.sheetRoot}>
      <View style={styles.sheetHeader}>
        <Text style={styles.sheetTitle}>Integrations</Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={10}
          style={styles.sheetClose}
          accessibilityLabel="Close"
        >
          <Ionicons name="close" size={18} color={colors.text.secondary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {PROVIDERS.map((p) => {
          const row = rowFor(p.id);
          const busy = busyFor(p.id);
          const isConnected = !!row && row.status === 'connected';
          const needsReconnect = !!row && row.status === 'broken';
          const statusLabel = busy
            ? 'Connecting…'
            : isConnected
            ? 'Connected'
            : needsReconnect
            ? 'Reconnect'
            : 'Not connected';
          const ctaLabel = busy
            ? 'Connecting…'
            : isConnected
            ? 'Manage'
            : needsReconnect
            ? 'Reconnect'
            : 'Connect';

          return (
            <View key={p.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <Image source={LOGO_ASSETS[p.id]} style={styles.logo} resizeMode="contain" />
                <View style={styles.cardHeaderText}>
                  <Text style={styles.providerName}>{p.name}</Text>
                  <Text
                    style={[
                      styles.statusPill,
                      isConnected && styles.statusPillConnected,
                      needsReconnect && styles.statusPillBroken,
                    ]}
                  >
                    {statusLabel}
                  </Text>
                </View>
              </View>

              <Text style={styles.sectionLabel}>BENEFITS</Text>
              {p.benefits.map((b, i) => (
                <View key={i} style={styles.bulletRow}>
                  <Ionicons name="checkmark" size={16} color={colors.status.success} style={styles.bulletIcon} />
                  <Text style={styles.bulletText}>{b}</Text>
                </View>
              ))}

              <Text style={[styles.sectionLabel, { marginTop: spacing.lg }]}>CHARGES & SETUP</Text>
              {p.charges.map((c, i) => (
                <View key={i} style={styles.bulletRow}>
                  <Text style={styles.bulletDot}>•</Text>
                  <Text style={styles.bulletText}>{c}</Text>
                </View>
              ))}

              <View style={{ height: spacing.lg }} />
              <Button
                title={ctaLabel}
                variant="payment"
                size="lg"
                fullWidth
                onPress={handlerFor(p.id)}
                loading={busy}
                disabled={busy}
              />
            </View>
          );
        })}

        <Text style={styles.footnote}>
          Paid invoices + platform fees auto-push to your accounting tool.
        </Text>
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  sheetRoot: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  // SPT-242 - sheet header mirrors OfficialQuoteScreen / Cert sheet:
  // title left, small grey circular close X on the right.
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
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
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
  },
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  // SPT-242 - logo at 44pt, no framed circle wrapper. Brand colours
  // come through directly. resizeMode:contain preserves aspect ratio
  // for variable-width brand marks.
  logo: {
    width: 44,
    height: 44,
  },
  cardHeaderText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  providerName: {
    ...typography.h3,
    color: colors.text.primary,
  },
  // SPT-242 - status pill on the right of the card header. Grey when
  // disconnected, green when connected, orange when broken.
  statusPill: {
    ...typography.captionBold,
    color: colors.text.tertiary,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    backgroundColor: colors.bg.input,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  statusPillConnected: {
    color: colors.status.success,
    backgroundColor: colors.statusBg.success,
  },
  statusPillBroken: {
    color: colors.status.warning,
    backgroundColor: colors.statusBg.warning,
  },
  sectionLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.sm,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  bulletIcon: {
    marginTop: 2,
  },
  bulletDot: {
    ...typography.body,
    color: colors.text.tertiary,
    width: 16,
    marginTop: -2,
  },
  bulletText: {
    ...typography.bodySm,
    color: colors.text.secondary,
    flex: 1,
    lineHeight: 20,
  },
  footnote: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
  },
});
