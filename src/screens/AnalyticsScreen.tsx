/**
 * SPT-126 — Analytics dashboard.
 *
 * First-pass surface so an electrician can see their business at a
 * glance without leaving the app: this week's net + this month's net,
 * jobs completed, average ticket, paid-conversion rate, and the top
 * services they've quoted. Pulls jobs once and computes stats client-
 * side — keeps the schema clean and lets us iterate on which numbers
 * matter before designing dedicated RPCs / charts.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors } from '../constants/colors';
import { typography, fontFamilies } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, ScreenHeader, EmptyState } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { loadJobs } from '../lib/storage';
import { formatGBP } from '../lib/utils';
import { Job } from '../types/job';

const MS_DAY = 24 * 60 * 60 * 1000;

type Stats = {
  thisWeekPence: number;
  thisMonthPence: number;
  thisMonthJobs: number;
  avgTicketPence: number;
  conversionRate: number; // 0..1
  pendingPayoutsPence: number;
  pendingInvoiceCount: number;
  activeLeads: number;
  avgDaysToPay: number | null;
  topServices: { name: string; count: number; revenuePence: number }[];
};

function computeStats(jobs: Job[]): Stats {
  const now = Date.now();
  const startOfWeek = now - 7 * MS_DAY;
  const startOfMonth = (() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  })();

  let thisWeekPence = 0;
  let thisMonthPence = 0;
  let thisMonthJobs = 0;
  let paidCount = 0;
  let paidTotalPence = 0;
  let pendingPayoutsPence = 0;
  let pendingInvoiceCount = 0;
  let activeLeads = 0;
  let daysToPaySum = 0;
  let daysToPayCount = 0;
  const services: Map<string, { count: number; revenuePence: number }> = new Map();

  for (const job of jobs) {
    const paid = job.invoicePaidAt;
    const payoutPounds = job.invoiceAmount && job.commissionAmount != null
      ? job.invoiceAmount - job.commissionAmount
      : null;
    const payoutPence = payoutPounds != null ? Math.round(payoutPounds * 100) : 0;

    if (paid && payoutPence > 0) {
      if (paid >= startOfWeek) thisWeekPence += payoutPence;
      if (paid >= startOfMonth) {
        thisMonthPence += payoutPence;
        thisMonthJobs += 1;
      }
      paidCount += 1;
      paidTotalPence += Math.round((job.invoiceAmount ?? 0) * 100);

      // Avg time to pay — invoice sent → paid, in days. Only counted
      // when both timestamps exist and the gap is non-negative.
      if (job.invoiceSentAt && paid >= job.invoiceSentAt) {
        daysToPaySum += (paid - job.invoiceSentAt) / MS_DAY;
        daysToPayCount += 1;
      }
    }

    // Pending payouts — invoice has been sent, customer hasn't paid yet.
    // Net of TradePals fees so the figure matches the "this week" hero.
    if (job.invoiceStatus === 'sent' && !paid && job.invoiceAmount) {
      const netPence = job.commissionAmount != null
        ? Math.round((job.invoiceAmount - job.commissionAmount) * 100)
        : Math.round(job.invoiceAmount * 100);
      if (netPence > 0) {
        pendingPayoutsPence += netPence;
        pendingInvoiceCount += 1;
      }
    }

    // Active leads — anything still in the pipeline (not paid, not refunded).
    if (job.paymentStatus !== 'paid' && job.paymentStatus !== 'refunded') {
      activeLeads += 1;
    }

    // Top services — prefer the AI's structured service_category (1-3
    // word label, ideal for analytics). Fall back to a tightly-clipped
    // first-clause of job_summary for legacy jobs that pre-date the
    // service_category field, so old data still buckets sensibly.
    const q = job.officialQuote ?? job.quote;
    if (q) {
      const cat = q.service_category?.trim();
      const fallback = q.job_summary
        ? q.job_summary.split(/[—\-:.,]/)[0].trim().slice(0, 30)
        : '';
      const key = cat || fallback || 'Other';
      const existing = services.get(key) ?? { count: 0, revenuePence: 0 };
      existing.count += 1;
      if (paid && payoutPence > 0) existing.revenuePence += payoutPence;
      services.set(key, existing);
    }
  }

  const avgTicketPence = paidCount > 0 ? Math.round(paidTotalPence / paidCount) : 0;
  const conversionRate = jobs.length > 0 ? paidCount / jobs.length : 0;

  const topServices = Array.from(services.entries())
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const avgDaysToPay = daysToPayCount > 0 ? daysToPaySum / daysToPayCount : null;

  return {
    thisWeekPence,
    thisMonthPence,
    thisMonthJobs,
    avgTicketPence,
    conversionRate,
    pendingPayoutsPence,
    pendingInvoiceCount,
    activeLeads,
    avgDaysToPay,
    topServices,
  };
}

export default function AnalyticsScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);

  const load = useCallback(async () => {
    if (!user?.id) return;
    const loaded = await loadJobs(user.id);
    setJobs(loaded);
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

  const stats = useMemo(() => computeStats(jobs), [jobs]);

  if (loading) {
    return (
      <ScreenContainer scroll={false} edges={['top']}>
        <ScreenHeader title="Analytics" onBack={() => navigation.goBack()} />
        <View style={styles.centered}>
          <ActivityIndicator color={colors.payment} />
        </View>
      </ScreenContainer>
    );
  }

  const hasAnyJob = jobs.length > 0;

  return (
    <ScreenContainer scroll={false} edges={['top']}>
      <ScreenHeader title="Analytics" onBack={() => navigation.goBack()} />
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
        {!hasAnyJob ? (
          <EmptyState
            icon="bar-chart-outline"
            title="No data yet"
            message="Once you start quoting and getting paid, your weekly + monthly numbers will appear here."
          />
        ) : (
          <>
            <View style={styles.heroCard}>
              <Text style={styles.heroLabel}>THIS WEEK</Text>
              <Text style={styles.heroValue}>
                {formatGBP(stats.thisWeekPence / 100)}
              </Text>
              <Text style={styles.heroSub}>Net of TradePals fees, last 7 days</Text>
            </View>

            <View style={styles.tileRow}>
              <Tile
                label="This month"
                value={formatGBP(stats.thisMonthPence / 100)}
                hint={`${stats.thisMonthJobs} ${stats.thisMonthJobs === 1 ? 'job' : 'jobs'} paid`}
              />
              <Tile
                label="Avg ticket"
                value={formatGBP(stats.avgTicketPence / 100)}
                hint="Per paid invoice"
              />
            </View>

            <View style={styles.tileRow}>
              <Tile
                label="Conversion"
                value={`${Math.round(stats.conversionRate * 100)}%`}
                hint="Quotes → paid"
              />
              <Tile
                label="Total leads"
                value={String(jobs.length)}
                hint="Lifetime"
              />
            </View>

            <View style={styles.tileRow}>
              <Tile
                label="Pending payouts"
                value={formatGBP(stats.pendingPayoutsPence / 100)}
                hint={
                  stats.pendingInvoiceCount > 0
                    ? `${stats.pendingInvoiceCount} ${stats.pendingInvoiceCount === 1 ? 'invoice' : 'invoices'} unpaid`
                    : 'Nothing outstanding'
                }
              />
              <Tile
                label="Active leads"
                value={String(stats.activeLeads)}
                hint="In pipeline"
              />
            </View>

            <View style={styles.tileRow}>
              <Tile
                label="Avg time to pay"
                value={
                  stats.avgDaysToPay != null
                    ? `${stats.avgDaysToPay.toFixed(1)}d`
                    : '—'
                }
                hint="Invoice → paid"
              />
              <View style={{ flex: 1 }} />
            </View>

            <View style={styles.tileRow}>
              <Tile
                label="Top service"
                value={stats.topServices[0]?.name ?? '—'}
                hint={
                  stats.topServices[0]
                    ? `${stats.topServices[0].count} ${stats.topServices[0].count === 1 ? 'quote' : 'quotes'}`
                    : 'Most-asked service'
                }
              />
            </View>
          </>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel} numberOfLines={1}>{label}</Text>
      <Text style={styles.tileValue} numberOfLines={1} ellipsizeMode="tail">
        {value}
      </Text>
      {hint && (
        <Text style={styles.tileHint} numberOfLines={1}>
          {hint}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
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
});
