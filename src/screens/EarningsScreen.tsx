/**
 * SPT-79 — Electrician earnings dashboard.
 *
 * Summary tiles at the top (lifetime gross, platform fees, net payout,
 * pending balance, next payout date) and a per-job list below showing the
 * breakdown for each paid invoice. Money figures come straight from the
 * pence-integer columns populated by stripe-webhook so nothing ever drifts.
 */

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, ScreenHeader, EmptyState } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { formatGBP } from '../lib/utils';

type JobRow = {
  id: string;
  customer_name: string | null;
  invoice_total_pence: number | null;
  platform_fee_pence: number | null;
  referrer_fee_pence: number | null;
  electrician_payout_pence: number | null;
  paid_at: string | null;
  payout_eligible_at: string | null;
  payout_at: string | null;
};

export default function EarningsScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rows, setRows] = useState<JobRow[]>([]);

  const load = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await supabase
      .from('jobs')
      .select(
        'id, customer_name, invoice_total_pence, platform_fee_pence, referrer_fee_pence, electrician_payout_pence, paid_at, payout_eligible_at, payout_at',
      )
      .eq('electrician_id', user.id)
      .not('paid_at', 'is', null)
      .order('paid_at', { ascending: false })
      .limit(200);
    setRows((data ?? []) as JobRow[]);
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

  const totals = rows.reduce(
    (acc, r) => {
      const gross = r.invoice_total_pence ?? 0;
      const platform = r.platform_fee_pence ?? 0;
      const referrer = r.referrer_fee_pence ?? 0;
      const payout = r.electrician_payout_pence ?? 0;
      acc.gross += gross;
      acc.platform += platform;
      acc.referrer += referrer;
      if (r.payout_at) acc.paidOut += payout;
      else acc.pending += payout;
      return acc;
    },
    { gross: 0, platform: 0, referrer: 0, paidOut: 0, pending: 0 },
  );

  const nextPayoutEligible = rows
    .filter((r) => !r.payout_at && r.payout_eligible_at)
    .map((r) => new Date(r.payout_eligible_at!).getTime())
    .sort((a, b) => a - b)[0];
  const nextPayoutLabel = nextPayoutEligible
    ? new Date(nextPayoutEligible).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    : '—';

  if (loading) {
    return (
      <ScreenContainer scroll={false} edges={['top']}>
        <ScreenHeader title="Earnings" onBack={() => navigation.goBack()} />
        <View style={styles.centered}>
          <ActivityIndicator color={colors.payment} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false} edges={['top']}>
      <ScreenHeader title="Earnings" onBack={() => navigation.goBack()} />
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
          <View style={[styles.toneBar, { backgroundColor: colors.status.warning }]} />
          <Text style={styles.heroLabel}>PENDING PAYOUT</Text>
          <Text style={styles.heroValue}>{formatGBP(totals.pending / 100)}</Text>
          <Text style={styles.heroSub}>Next payout on or after {nextPayoutLabel}</Text>
        </View>

        <View style={styles.tileRow}>
          <Tile label="Paid out" value={formatGBP(totals.paidOut / 100)} tone="green" />
          <Tile label="Gross invoiced" value={formatGBP(totals.gross / 100)} tone="blue" />
        </View>
        <View style={styles.tileRow}>
          <Tile label="Platform fees" value={formatGBP(totals.platform / 100)} muted />
          <Tile label="Referrer fees" value={formatGBP(totals.referrer / 100)} muted />
        </View>

        <Text style={styles.sectionHeader}>PAID JOBS</Text>
        {rows.length === 0 ? (
          <EmptyState
            icon="card-outline"
            title="No paid invoices yet"
            subtitle="Once a customer pays an invoice, the breakdown will appear here."
          />
        ) : (
          rows.map((r) => (
            <JobEarningRow key={r.id} row={r} />
          ))
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

type Tone = 'green' | 'amber' | 'blue' | 'neutral';

// SPT-183 sweep — was a module-level static record using static
// `import { colors }`. Frozen to LIGHT regardless of theme.
const buildToneBarColor = (
  colors: ReturnType<typeof useColors>,
): Record<Tone, string> => ({
  green: colors.status.success,
  amber: colors.status.warning,
  blue: colors.payment,
  neutral: 'transparent',
});

function Tile({
  label,
  value,
  muted,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  muted?: boolean;
  tone?: Tone;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const toneBarColor = useMemo(() => buildToneBarColor(colors), [colors]);
  return (
    <View style={styles.tile}>
      {tone !== 'neutral' && <View style={[styles.toneBar, { backgroundColor: toneBarColor[tone] }]} />}
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={[styles.tileValue, muted && { color: colors.text.secondary }]}>{value}</Text>
    </View>
  );
}

function JobEarningRow({ row }: { row: JobRow }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const gross = (row.invoice_total_pence ?? 0) / 100;
  const platform = (row.platform_fee_pence ?? 0) / 100;
  const referrer = (row.referrer_fee_pence ?? 0) / 100;
  const payout = (row.electrician_payout_pence ?? 0) / 100;
  const paidOnLabel = row.paid_at
    ? new Date(row.paid_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    : '';
  const settled = !!row.payout_at;

  return (
    <View style={styles.jobCard}>
      <View style={styles.jobHeader}>
        <Text style={styles.jobName} numberOfLines={1}>
          {row.customer_name || 'Customer'}
        </Text>
        <Text style={styles.jobPayout}>{formatGBP(payout)}</Text>
      </View>
      <View style={styles.jobBreakdown}>
        <BreakdownRow label="Invoice" value={formatGBP(gross)} />
        {platform > 0 && <BreakdownRow label="Platform fee" value={`−${formatGBP(platform)}`} />}
        {referrer > 0 && <BreakdownRow label="Referrer fee" value={`−${formatGBP(referrer)}`} />}
      </View>
      <View style={styles.jobFooter}>
        <Text style={styles.jobMeta}>Paid {paidOnLabel}</Text>
        <Text style={[styles.jobStatus, settled && styles.jobStatusPaid]}>
          {settled ? 'Paid out' : 'Pending'}
        </Text>
      </View>
    </View>
  );
}

function BreakdownRow({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.breakdownRow}>
      <Text style={styles.breakdownLabel}>{label}</Text>
      <Text style={styles.breakdownValue}>{value}</Text>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  heroCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.xl,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...shadows.sm,
  },
  toneBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: 3,
  },
  heroLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  heroValue: {
    color: colors.text.primary,
    fontFamily: 'Inter_500Medium',
    fontSize: 36,
    letterSpacing: -1,
    lineHeight: 42,
  },
  heroSub: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  tileRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  tile: {
    flex: 1,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.md,
    overflow: 'hidden',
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
    fontFamily: 'Inter_500Medium',
    fontSize: 18,
    letterSpacing: -0.3,
    marginTop: spacing.xs,
  },
  sectionHeader: {
    ...typography.overline,
    color: colors.text.tertiary,
    letterSpacing: 1,
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  jobCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  jobHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  jobName: { ...typography.body, flex: 1, color: colors.text.primary, fontWeight: '600' },
  jobPayout: { ...typography.body, color: colors.text.primary, fontWeight: '600' },
  jobBreakdown: { marginTop: spacing.xs, marginBottom: spacing.xs },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  breakdownLabel: { ...typography.caption, color: colors.text.secondary },
  breakdownValue: { ...typography.caption, color: colors.text.secondary },
  jobFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  jobMeta: { ...typography.caption, color: colors.text.tertiary },
  jobStatus: { ...typography.caption, color: colors.text.tertiary, fontWeight: '600' },
  jobStatusPaid: { color: colors.status.success },
});
