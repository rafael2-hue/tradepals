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
  TouchableOpacity,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../hooks/useColors';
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
  lastWeekPence: number;
  thisMonthPence: number;
  lastMonthPence: number;
  thisMonthJobs: number;
  thisYearPence: number;
  lastYearPence: number;
  thisYearJobs: number;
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
  const startOfPriorWeek = now - 14 * MS_DAY;
  const startOfMonth = (() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  })();
  const startOfPriorMonth = (() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    d.setMonth(d.getMonth() - 1);
    return d.getTime();
  })();
  const startOfYear = (() => {
    const d = new Date();
    d.setMonth(0, 1);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  })();
  const startOfPriorYear = (() => {
    const d = new Date();
    d.setMonth(0, 1);
    d.setHours(0, 0, 0, 0);
    d.setFullYear(d.getFullYear() - 1);
    return d.getTime();
  })();

  let thisWeekPence = 0;
  let lastWeekPence = 0;
  let thisMonthPence = 0;
  let lastMonthPence = 0;
  let thisMonthJobs = 0;
  let thisYearPence = 0;
  let lastYearPence = 0;
  let thisYearJobs = 0;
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
      else if (paid >= startOfPriorWeek) lastWeekPence += payoutPence;
      if (paid >= startOfMonth) {
        thisMonthPence += payoutPence;
        thisMonthJobs += 1;
      } else if (paid >= startOfPriorMonth) lastMonthPence += payoutPence;
      if (paid >= startOfYear) {
        thisYearPence += payoutPence;
        thisYearJobs += 1;
      } else if (paid >= startOfPriorYear) lastYearPence += payoutPence;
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
        ? q.job_summary.split(/[—\-:.,]/)[0].trim()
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
    lastWeekPence,
    thisMonthPence,
    lastMonthPence,
    thisMonthJobs,
    thisYearPence,
    lastYearPence,
    thisYearJobs,
    avgTicketPence,
    conversionRate,
    pendingPayoutsPence,
    pendingInvoiceCount,
    activeLeads,
    avgDaysToPay,
    topServices,
  };
}

type Period = 'week' | 'month' | 'year';

// SPT-140 — pretty-print a percentage delta vs a previous period.
// Returns null when the previous period is zero (no baseline to compare).
function pctDelta(current: number, previous: number): { pct: number; up: boolean } | null {
  if (previous === 0) return current > 0 ? { pct: 100, up: true } : null;
  const pct = Math.round(((current - previous) / previous) * 100);
  return { pct: Math.abs(pct), up: pct >= 0 };
}

export default function AnalyticsScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [period, setPeriod] = useState<Period>('week');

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
            {/* SPT-138 — period selector drives the hero card. Tiles below
                are period-independent (lifetime / current) for now. Custom
                day/multi-day picker is a follow-up. */}
            <View style={styles.periodTrack}>
              {(['week', 'month', 'year'] as Period[]).map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[styles.periodOption, period === p && styles.periodOptionActive]}
                  onPress={() => setPeriod(p)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.periodLabel, period === p && styles.periodLabelActive]}>
                    {p === 'week' ? 'Week' : p === 'month' ? 'Month' : 'Year'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {(() => {
              const heroValue =
                period === 'week' ? stats.thisWeekPence
                : period === 'month' ? stats.thisMonthPence
                : stats.thisYearPence;
              const heroPrev =
                period === 'week' ? stats.lastWeekPence
                : period === 'month' ? stats.lastMonthPence
                : stats.lastYearPence;
              const heroLabel =
                period === 'week' ? 'THIS WEEK'
                : period === 'month' ? 'THIS MONTH'
                : 'THIS YEAR';
              const heroSub =
                period === 'week' ? 'Net of TradePals fees, last 7 days'
                : period === 'month' ? 'Net of TradePals fees, this calendar month'
                : 'Net of TradePals fees, this calendar year';
              const heroCompare =
                period === 'week' ? 'vs last week'
                : period === 'month' ? 'vs last month'
                : 'vs last year';
              const d = pctDelta(heroValue, heroPrev);
              return (
                <View style={[styles.heroCard, styles.heroCardGreen]}>
                  <View style={[styles.toneBar, { backgroundColor: colors.status.success }]} />
                  <Text style={styles.heroLabel}>{heroLabel}</Text>
                  <Text style={styles.heroValue}>{formatGBP(heroValue / 100)}</Text>
                  {d && (
                    <View
                      style={[
                        styles.deltaPill,
                        { backgroundColor: d.up ? colors.statusBg.success : colors.statusBg.error, marginTop: spacing.sm },
                      ]}
                    >
                      <Ionicons
                        name={d.up ? 'arrow-up' : 'arrow-down'}
                        size={12}
                        color={d.up ? colors.status.success : colors.status.error}
                      />
                      <Text
                        style={[
                          styles.deltaText,
                          { color: d.up ? colors.status.success : colors.status.error, fontSize: 12 },
                        ]}
                      >
                        {d.pct}% {heroCompare}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.heroSub}>{heroSub}</Text>
                </View>
              );
            })()}

            <View style={styles.tileRow}>
              <Tile
                label="This month"
                value={formatGBP(stats.thisMonthPence / 100)}
                hint={`${stats.thisMonthJobs} ${stats.thisMonthJobs === 1 ? 'job' : 'jobs'} paid`}
                tone="green"
                delta={pctDelta(stats.thisMonthPence, stats.lastMonthPence)}
              />
              <Tile
                label="Avg ticket"
                value={formatGBP(stats.avgTicketPence / 100)}
                hint="Per paid invoice"
                tone="blue"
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
                tone="amber"
              />
              <Tile
                label="Active leads"
                value={String(stats.activeLeads)}
                hint={`of ${jobs.length} lifetime`}
                tone="blue"
              />
            </View>

            <View style={styles.tileRow}>
              <Tile
                label="Conversion"
                value={`${Math.round(stats.conversionRate * 100)}%`}
                hint="Quotes → paid"
                tone="green"
              />
              <Tile
                label="Time to pay"
                value={formatDaysToPay(stats.avgDaysToPay)}
                hint="Invoice → paid"
                tone="amber"
              />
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

function formatDaysToPay(days: number | null): string {
  if (days == null) return '—';
  if (days < 0.5) return 'Same day';
  if (days < 1) return '<1d';
  if (days < 10) return `${days.toFixed(1)}d`;
  return `${Math.round(days)}d`;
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
  hint,
  tone = 'neutral',
  delta,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
  delta?: { pct: number; up: boolean } | null;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const toneBarColor = useMemo(() => buildToneBarColor(colors), [colors]);
  return (
    <View style={styles.tile}>
      {tone !== 'neutral' && <View style={[styles.toneBar, { backgroundColor: toneBarColor[tone] }]} />}
      <Text style={styles.tileLabel} numberOfLines={2}>{label}</Text>
      <Text style={styles.tileValue} numberOfLines={1} ellipsizeMode="tail">
        {value}
      </Text>
      {delta && (
        <View
          style={[
            styles.deltaPill,
            { backgroundColor: delta.up ? colors.statusBg.success : colors.statusBg.error },
          ]}
        >
          <Ionicons
            name={delta.up ? 'arrow-up' : 'arrow-down'}
            size={10}
            color={delta.up ? colors.status.success : colors.status.error}
          />
          <Text
            style={[
              styles.deltaText,
              { color: delta.up ? colors.status.success : colors.status.error },
            ]}
          >
            {delta.pct}%
          </Text>
        </View>
      )}
      {hint && !delta && (
        <Text style={styles.tileHint} numberOfLines={1}>
          {hint}
        </Text>
      )}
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
  // Period selector — iOS segmented control
  periodTrack: {
    flexDirection: 'row',
    backgroundColor: colors.bg.input,
    borderRadius: radii.pill,
    padding: 3,
    marginBottom: spacing.md,
  },
  periodOption: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
  },
  periodOptionActive: {
    backgroundColor: colors.bg.card,
    ...shadows.button,
  },
  periodLabel: {
    ...typography.label,
    color: colors.text.tertiary,
  },
  periodLabelActive: {
    color: colors.text.primary,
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
  heroCardGreen: {
    // tone bar handled by inline View; just ensure overflow hides it.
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
  deltaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.pill,
    marginTop: spacing.xs,
  },
  deltaText: {
    ...typography.caption,
    fontSize: 11,
    lineHeight: 14,
    fontFamily: fontFamilies.medium,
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
