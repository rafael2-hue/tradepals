/**
 * SPT-121 — Payouts.
 *
 * Where electricians cash out funds the platform is holding for them.
 * Two modes baked into one button:
 *   - Tap "Cash Out Now" the moment a job's £63.75 lands → instant transfer.
 *   - Or leave it accumulating and pull a bigger lump at end-of-week.
 *
 * The balance hero shows what's claimable right now (jobs past T+3 + paid
 * referrals), the pending tile shows what's still in the holding window,
 * and the lifetime tile is total paid out across all transfers.
 */

import React, { useCallback, useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from '../hooks/useColors';
import { typography, fontFamilies } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, ScreenHeader, EmptyState } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { formatGBP } from '../lib/utils';
import {
  fetchPayoutBalance,
  fetchPayoutHistory,
  requestCashout,
  MIN_CASHOUT_PENCE,
  type PayoutBalance,
  type PayoutHistoryRow,
} from '../lib/payouts';

export default function PayoutsScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user, electrician } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [balance, setBalance] = useState<PayoutBalance>({
    availableNowPence: 0,
    pendingHeldPence: 0,
    lifetimePaidPence: 0,
  });
  const [history, setHistory] = useState<PayoutHistoryRow[]>([]);
  const [cashingOut, setCashingOut] = useState(false);

  const connectReady =
    !!electrician?.stripe_account_id && !!electrician?.stripe_payouts_enabled;
  const bankLast4 = (electrician as any)?.bank_last4 as string | undefined;

  const load = useCallback(async () => {
    if (!user?.id) return;
    const [b, h] = await Promise.all([
      fetchPayoutBalance(user.id),
      fetchPayoutHistory(user.id, 50),
    ]);
    setBalance(b);
    setHistory(h);
    setLoading(false);
    setRefreshing(false);
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    load();
  }, [load]);

  const onCashout = async () => {
    if (!connectReady) {
      Alert.alert(
        'Connect your bank first',
        'Add your bank details so Stripe can send your payouts.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Set up', onPress: () => navigation.navigate('BankDetails') },
        ],
      );
      return;
    }
    if (balance.availableNowPence < MIN_CASHOUT_PENCE) {
      Alert.alert(
        'Below minimum',
        `You need at least ${formatGBP(MIN_CASHOUT_PENCE / 100)} available to cash out.`,
      );
      return;
    }
    setCashingOut(true);
    const result = await requestCashout();
    setCashingOut(false);
    if (result.ok) {
      Alert.alert(
        'Cashout sent',
        `${formatGBP(result.transferredPence / 100)} is on its way to your bank. Funds usually arrive within 1–3 working days.`,
      );
      load();
    } else {
      const message =
        result.error === 'connect_not_ready'
          ? 'Your Stripe account isn’t ready for payouts yet.'
          : result.error === 'no_eligible_balance'
            ? 'No funds are eligible for cashout right now.'
            : result.error === 'below_minimum'
              ? `You need at least ${formatGBP((result.minPence ?? MIN_CASHOUT_PENCE) / 100)} available to cash out.`
              : result.error === 'network'
                ? 'Network error. Check your connection and try again.'
                : `Cashout failed: ${result.error}`;
      Alert.alert('Cashout failed', message);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false} edges={['top']}>
        <ScreenHeader title="Payouts" onBack={() => navigation.goBack()} />
        <View style={styles.centered}>
          <ActivityIndicator color={colors.payment} />
        </View>
      </ScreenContainer>
    );
  }

  const cashoutDisabled =
    cashingOut || !connectReady || balance.availableNowPence < MIN_CASHOUT_PENCE;

  return (
    <ScreenContainer scroll={false} edges={['top']}>
      <ScreenHeader title="Payouts" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
          />
        }
      >
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>AVAILABLE NOW</Text>
          <Text style={styles.heroValue}>
            {formatGBP(balance.availableNowPence / 100)}
          </Text>
          <Text style={styles.heroSub}>
            {connectReady
              ? bankLast4
                ? `Will land in your bank ending ••${bankLast4}`
                : 'Will land in your connected bank'
              : 'Connect your bank to cash out'}
          </Text>

          <Pressable
            style={[styles.cashoutBtn, cashoutDisabled && styles.cashoutBtnDisabled]}
            disabled={cashoutDisabled}
            onPress={onCashout}
          >
            {cashingOut ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.cashoutBtnText}>
                {connectReady ? 'Cash Out Now' : 'Connect bank to cash out'}
              </Text>
            )}
          </Pressable>
          {balance.availableNowPence > 0 &&
            balance.availableNowPence < MIN_CASHOUT_PENCE && (
              <Text style={styles.heroFootnote}>
                Minimum cashout {formatGBP(MIN_CASHOUT_PENCE / 100)}.
              </Text>
            )}
        </View>

        <View style={styles.tileRow}>
          <Tile
            label="Pending"
            value={formatGBP(balance.pendingHeldPence / 100)}
            hint="3-day hold"
          />
          <Tile
            label="Paid out"
            value={formatGBP(balance.lifetimePaidPence / 100)}
            hint="Lifetime"
          />
        </View>

        <Pressable
          style={styles.linkRow}
          onPress={() => navigation.navigate('Earnings')}
        >
          <Ionicons name="receipt-outline" size={18} color={colors.text.secondary} />
          <Text style={styles.linkRowText} numberOfLines={1}>
            Per-job earnings breakdown
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
        </Pressable>

        <Text style={styles.sectionHeader}>PAYOUT HISTORY</Text>
        {history.length === 0 ? (
          <EmptyState
            icon="cash-outline"
            title="No payouts yet"
            message="Once you cash out, transfers will appear here with their Stripe IDs."
          />
        ) : (
          history.map((row) => <PayoutRow key={`${row.source}-${row.rowId}`} row={row} />)
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel} numberOfLines={1}>{label}</Text>
      <Text style={styles.tileValue} numberOfLines={1}>{value}</Text>
      {hint && (
        <Text style={styles.tileHint} numberOfLines={1}>
          {hint}
        </Text>
      )}
    </View>
  );
}

function PayoutRow({ row }: { row: PayoutHistoryRow }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const dateLabel = row.paidAt
    ? new Date(row.paidAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';
  const sourceLabel = row.source === 'job' ? 'Job payout' : 'Referral payout';
  return (
    <View style={styles.payoutRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.payoutSource}>{sourceLabel}</Text>
        <Text style={styles.payoutDate}>{dateLabel}</Text>
      </View>
      <Text style={styles.payoutAmount}>{formatGBP(row.amountPence / 100)}</Text>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl + layout.tabBarHeight,
  },
  heroCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.xl,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  heroLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  heroValue: {
    color: colors.text.primary,
    fontFamily: fontFamilies.medium,
    fontSize: 40,
    letterSpacing: -1,
    lineHeight: 46,
  },
  heroSub: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  heroFootnote: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  cashoutBtn: {
    backgroundColor: colors.payment,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.lg,
    ...shadows.button,
  },
  cashoutBtnDisabled: {
    backgroundColor: colors.text.tertiary,
    opacity: 0.6,
    shadowOpacity: 0,
    elevation: 0,
  },
  cashoutBtnText: {
    ...typography.body,
    color: '#fff',
    fontWeight: '600',
  },
  tileRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
    alignItems: 'stretch',
  },
  tile: {
    flex: 1,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.md,
    ...shadows.sm,
  },
  tileLabel: {
    ...typography.caption,
    color: colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  tileValue: {
    color: colors.text.primary,
    fontFamily: fontFamilies.medium,
    fontSize: 18,
    letterSpacing: -0.3,
    marginTop: spacing.xs,
  },
  tileHint: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.xs,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  linkRowText: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
  },
  sectionHeader: {
    ...typography.overline,
    color: colors.text.tertiary,
    letterSpacing: 1,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  payoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  payoutSource: {
    ...typography.body,
    color: colors.text.primary,
  },
  payoutDate: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  payoutAmount: {
    color: colors.text.primary,
    fontFamily: fontFamilies.medium,
    fontSize: 16,
  },
});
