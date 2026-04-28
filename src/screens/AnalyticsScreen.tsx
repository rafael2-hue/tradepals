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
  const services: Map<string, { count: number; revenuePence: number }> = new Map();

  for (const job of jobs) {
    const paid = (job as any).invoicePaidAt as number | undefined;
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

  return {
    thisWeekPence,
    thisMonthPence,
    thisMonthJobs,
    avgTicketPence,
    conversionRate,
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
            message="Once you start quoting and getting paid, your weekly + monthly numbers and top services will appear here."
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

            <Text style={styles.sectionHeader}>TOP SERVICES</Text>
            {stats.topServices.length === 0 ? (
              <EmptyState
                icon="hammer-outline"
                title="No services yet"
                message="Once you've quoted a few jobs, the most-quoted services will rank here."
              />
            ) : (
              stats.topServices.map((svc, i) => (
                <ServiceRow key={`${svc.name}-${i}`} svc={svc} max={stats.topServices[0].count} />
              ))
            )}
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
      <Text style={styles.tileValue} numberOfLines={1}>{value}</Text>
      {hint && (
        <Text style={styles.tileHint} numberOfLines={1}>
          {hint}
        </Text>
      )}
    </View>
  );
}

function ServiceRow({
  svc,
  max,
}: {
  svc: { name: string; count: number; revenuePence: number };
  max: number;
}) {
  const fill = max > 0 ? svc.count / max : 0;
  return (
    <View style={styles.serviceRow}>
      <View style={styles.serviceTopRow}>
        <Text style={styles.serviceName} numberOfLines={2} ellipsizeMode="tail">
          {svc.name}
        </Text>
        <Text style={styles.serviceCount}>
          {svc.count} {svc.count === 1 ? 'quote' : 'quotes'}
        </Text>
      </View>
      <View style={styles.serviceBarTrack}>
        <View style={[styles.serviceBarFill, { width: `${Math.max(6, fill * 100)}%` }]} />
      </View>
      {svc.revenuePence > 0 && (
        <Text style={styles.serviceRevenue}>
          {formatGBP(svc.revenuePence / 100)} earned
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
  sectionHeader: {
    ...typography.overline,
    color: colors.text.tertiary,
    letterSpacing: 1,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  serviceRow: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  serviceTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  serviceName: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.sm,
    lineHeight: 22,
  },
  serviceCount: {
    ...typography.caption,
    color: colors.text.tertiary,
    flexShrink: 0,
    marginTop: 2,
  },
  serviceBarTrack: {
    height: 4,
    backgroundColor: colors.bg.input,
    borderRadius: 2,
    overflow: 'hidden',
  },
  serviceBarFill: {
    height: 4,
    backgroundColor: colors.payment,
    borderRadius: 2,
  },
  serviceRevenue: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
});
