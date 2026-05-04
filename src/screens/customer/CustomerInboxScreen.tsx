import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { ScreenContainer, ScreenHeader, RevealCard } from '../../components/ui';
import { Job } from '../../types/job';
import { loadCustomerJobs } from '../../lib/storage';
import { getDevicePushToken } from '../../lib/notifications';
import { formatGBP, formatGBPRange } from '../../lib/utils';

// SPT-183 sweep — was a module-level static record using static
// `import { colors }`. Frozen to LIGHT palette regardless of theme.
const buildStatusConfig = (
  colors: ReturnType<typeof useColors>,
): Record<string, { label: string; color: string; bg: string; icon: keyof typeof Ionicons.glyphMap }> => ({
  unpaid: { label: 'Estimate', color: colors.text.tertiary, bg: colors.bg.input, icon: 'document-text-outline' },
  requested: { label: 'Requested', color: colors.status.info, bg: colors.statusBg.info, icon: 'time-outline' },
  accepted: { label: 'Accepted', color: colors.status.success, bg: colors.statusBg.success, icon: 'checkmark-circle-outline' },
  invoiced: { label: 'Invoice Due', color: colors.status.warning, bg: colors.statusBg.warning, icon: 'receipt-outline' },
  paid: { label: 'Paid', color: colors.status.success, bg: colors.statusBg.success, icon: 'checkmark-done-outline' },
  held: { label: 'On Hold', color: colors.status.info, bg: colors.statusBg.info, icon: 'lock-closed-outline' },
  captured: { label: 'Paid', color: colors.status.success, bg: colors.statusBg.success, icon: 'checkmark-done-outline' },
  released: { label: 'Complete', color: colors.status.success, bg: colors.statusBg.success, icon: 'ribbon-outline' },
  refunded: { label: 'Refunded', color: colors.status.error, bg: colors.statusBg.error, icon: 'return-down-back-outline' },
});

export default function CustomerInboxScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  // SPT-183 sweep — rebuild from the live palette so badges follow theme.
  const statusConfig = useMemo(() => buildStatusConfig(colors), [colors]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pushToken, setPushToken] = useState<string | null>(null);

  useEffect(() => {
    loadInbox();
  }, []);

  const loadInbox = async () => {
    const token = await getDevicePushToken();
    setPushToken(token);

    if (!token) {
      setLoading(false);
      return;
    }

    const data = await loadCustomerJobs(token);
    setJobs(data);
    setLoading(false);
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    if (pushToken) {
      const data = await loadCustomerJobs(pushToken);
      setJobs(data);
    }
    setRefreshing(false);
  }, [pushToken]);

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
    });

  const handleJobPress = (job: Job) => {
    if (job.paymentStatus === 'invoiced' && job.invoiceAmount) {
      // Go to invoice screen
      navigation.navigate('CustomerInvoice', {
        jobId: job.id,
        paymentLinkUrl: undefined, // Will load from DB
      });
    } else {
      // Go to quote review
      navigation.navigate('QuoteReview', {
        quote: job.officialQuote ?? job.quote,
        source: job.source,
      });
    }
  };

  const renderJob = ({ item: job, index }: { item: Job; index: number }) => {
    const status = statusConfig[job.paymentStatus] || statusConfig.unpaid;
    const activeQuote = job.officialQuote ?? job.quote;
    const hasInvoice = job.paymentStatus === 'invoiced' && job.invoiceAmount;

    return (
      <RevealCard index={index}>
      <TouchableOpacity
        style={styles.jobCard}
        onPress={() => handleJobPress(job)}
        activeOpacity={0.7}
      >
        <View style={styles.jobHeader}>
          <View style={styles.jobMeta}>
            <Text style={styles.jobSummary} numberOfLines={2}>
              {activeQuote.job_summary}
            </Text>
            <Text style={styles.jobDate}>{formatDate(job.createdAt)}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
        </View>

        <View style={styles.jobFooter}>
          {/* Price */}
          <Text style={styles.jobPrice}>
            {hasInvoice
              ? formatGBP(job.invoiceAmount!)
              : formatGBPRange(activeQuote.total_estimate_low, activeQuote.total_estimate_high)}
          </Text>

          {/* Status badge */}
          <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
            <Ionicons name={status.icon} size={12} color={status.color} />
            <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
          </View>
        </View>

        {/* Invoice CTA */}
        {hasInvoice && (
          <View style={styles.invoiceCta}>
            <Ionicons name="card-outline" size={14} color={colors.payment} />
            <Text style={styles.invoiceCtaText}>
              Pay {formatGBP(job.invoiceAmount!)} now
            </Text>
          </View>
        )}
      </TouchableOpacity>
      </RevealCard>
    );
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false} edges={['top']}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader title="My Quotes" onBack={() => navigation.goBack()} />

      {jobs.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyCircle}>
            <Ionicons name="receipt-outline" size={32} color={colors.text.tertiary} />
          </View>
          <Text style={styles.emptyTitle}>No quotes yet</Text>
          <Text style={styles.emptyMessage}>
            {!pushToken
              ? 'Enable notifications so we can link your quotes to this device.'
              : 'When you request a quote from an electrician, it will appear here.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(job) => job.id}
          renderItem={renderJob}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },

  // Job card
  jobCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  jobHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  jobMeta: { flex: 1 },
  jobSummary: {
    ...typography.label,
    color: colors.text.primary,
    lineHeight: 22,
    marginBottom: spacing.xs,
  },
  jobDate: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
  jobFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  jobPrice: {
    ...typography.h3,
    color: colors.text.primary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
  },
  statusText: {
    ...typography.labelSm,
    fontSize: 11,
  },

  // Invoice CTA
  invoiceCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
  invoiceCtaText: {
    ...typography.label,
    color: colors.accent,
  },

  // Empty state
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  emptyCircle: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  emptyTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  emptyMessage: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
  },
});
