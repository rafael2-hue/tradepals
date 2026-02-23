import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { Job } from '../types/job';
import { loadJobs, deleteJob } from '../lib/storage';
import { useAuth } from '../contexts/AuthContext';

const urgencyColors: Record<string, { bg: string; text: string }> = {
  urgent: { bg: colors.statusBg.error, text: colors.status.error },
  soon: { bg: colors.statusBg.warning, text: colors.status.warning },
  routine: { bg: colors.statusBg.success, text: colors.status.success },
};

export default function JobsListScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchJobs = useCallback(async () => {
    if (!user?.id) return;
    const loaded = await loadJobs(user.id);
    setJobs(loaded);
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      fetchJobs();
    }, [fetchJobs]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchJobs();
    setRefreshing(false);
  };

  const swipeableRefs = useRef<Map<string, Swipeable>>(new Map());

  const handleDelete = (job: Job) => {
    Alert.alert(
      'Delete Job',
      `Are you sure you want to delete the job for ${job.quote.customer_name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setJobs((prev) => prev.filter((j) => j.id !== job.id));
            swipeableRefs.current.get(job.id)?.close();
            await deleteJob(job.id);
          },
        },
      ],
    );
  };

  const handleRemind = (job: Job) => {
    const name = job.quote.customer_name?.split(' ')[0] || 'there';
    const message = `Hi ${name}, just a friendly reminder about your electrical quote from QuotePilot. Please take a moment to review and pay your deposit if you'd like to proceed. Thanks!`;

    const options: Array<{ text: string; onPress?: () => void; style?: 'cancel' | 'default' }> = [];

    if (job.customerPhone) {
      options.push({
        text: 'Send SMS',
        onPress: () => {
          const smsUrl = `sms:${job.customerPhone}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(message)}`;
          Linking.openURL(smsUrl);
        },
      });
    }

    if (job.customerEmail) {
      options.push({
        text: 'Send Email',
        onPress: () => {
          const subject = encodeURIComponent('Reminder: Your Electrical Quote');
          const body = encodeURIComponent(message);
          Linking.openURL(`mailto:${job.customerEmail}?subject=${subject}&body=${body}`);
        },
      });
    }

    if (options.length === 0) {
      Alert.alert('No Contact Info', 'No phone number or email is available for this customer.');
      return;
    }

    swipeableRefs.current.get(job.id)?.close();
    options.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert('Remind Customer', 'How would you like to contact the customer?', options);
  };

  const renderRightActions = (job: Job) => {
    return (
      <View style={styles.swipeActions}>
        <TouchableOpacity
          style={styles.remindAction}
          onPress={() => handleRemind(job)}
        >
          <Ionicons name="notifications-outline" size={20} color={colors.white} />
          <Text style={styles.swipeActionText}>Remind</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.deleteAction}
          onPress={() => handleDelete(job)}
        >
          <Ionicons name="trash-outline" size={20} color={colors.white} />
          <Text style={styles.swipeActionText}>Delete</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const renderJob = ({ item }: { item: Job }) => {
    const urgency = urgencyColors[item.quote.urgency] || urgencyColors.routine;
    const statusConfig: Record<string, { bg: string; text: string; label: string }> = {
      unpaid: { bg: colors.statusBg.warning, text: colors.status.warning, label: 'Unpaid' },
      held: { bg: colors.statusBg.info, text: colors.status.info, label: 'Deposit Held' },
      captured: { bg: colors.statusBg.success, text: colors.status.success, label: 'Paid' },
      released: { bg: colors.statusBg.success, text: colors.status.success, label: 'Released' },
      refunded: { bg: colors.statusBg.error, text: colors.status.error, label: 'Refunded' },
    };
    const ps = statusConfig[item.paymentStatus] || statusConfig.unpaid;

    return (
      <Swipeable
        ref={(ref: Swipeable | null) => {
          if (ref) swipeableRefs.current.set(item.id, ref);
        }}
        renderRightActions={() => renderRightActions(item)}
        overshootRight={false}
      >
        <TouchableOpacity
          style={styles.card}
          onPress={() => navigation.navigate('JobDetail', { job: item })}
          activeOpacity={0.7}
        >
          {/* Top row: customer name + payment badge */}
          <View style={styles.cardTop}>
            <Text style={styles.customerName} numberOfLines={1}>
              {item.quote.customer_name}
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: ps.bg }]}>
              <Text style={[styles.statusBadgeText, { color: ps.text }]}>
                {ps.label}
              </Text>
            </View>
          </View>

          {/* Job summary */}
          <Text style={styles.jobSummary} numberOfLines={2}>
            {item.quote.job_summary}
          </Text>

          {/* Divider */}
          <View style={styles.cardDivider} />

          {/* Bottom row: date, urgency, estimate */}
          <View style={styles.cardBottom}>
            <Text style={styles.dateText}>{formatDate(item.createdAt)}</Text>
            <View style={styles.cardBottomRight}>
              <View style={[styles.urgencyBadge, { backgroundColor: urgency.bg }]}>
                <Text style={[styles.urgencyText, { color: urgency.text }]}>
                  {item.quote.urgency.charAt(0).toUpperCase() + item.quote.urgency.slice(1)}
                </Text>
              </View>
              <Text style={styles.estimateText}>
                {'\u00A3'}{item.quote.total_estimate_low.toLocaleString()} – {'\u00A3'}{item.quote.total_estimate_high.toLocaleString()}
              </Text>
            </View>
          </View>

          {/* Source indicator */}
          {item.source === 'manual' && (
            <View style={styles.sourceBadge}>
              <Ionicons name="create-outline" size={11} color={colors.text.tertiary} />
              <Text style={styles.sourceText}>Manual entry</Text>
            </View>
          )}
        </TouchableOpacity>
      </Swipeable>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {jobs.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.screenTitle}>Jobs</Text>
          <View style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
              <Ionicons name="briefcase-outline" size={48} color={colors.text.tertiary} />
            </View>
            <Text style={styles.emptyTitle}>No Jobs Yet</Text>
            <Text style={styles.emptyMessage}>
              Completed sessions and quotes will appear here
            </Text>
          </View>
        </View>
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(item) => item.id}
          renderItem={renderJob}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <Text style={styles.screenTitle}>Jobs</Text>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.text.tertiary}
            />
          }
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  screenTitle: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.xl,
  },
  emptyContainer: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: layout.screenPadding,
  },
  listContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: layout.screenPadding,
    paddingBottom: layout.screenPadding,
  },
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  customerName: {
    ...typography.h3,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.md,
  },
  statusBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
  },
  statusBadgeText: {
    ...typography.labelSm,
    fontSize: 11,
  },
  jobSummary: {
    ...typography.bodySm,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  cardDivider: {
    height: 1,
    backgroundColor: colors.border.light,
    marginVertical: spacing.md,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
  cardBottomRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  urgencyBadge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radii.sm,
  },
  urgencyText: {
    ...typography.labelSm,
    fontSize: 11,
  },
  estimateText: {
    ...typography.labelSm,
    color: colors.text.primary,
  },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  sourceText: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
  swipeActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginLeft: spacing.md,
  },
  remindAction: {
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    width: 72,
    borderRadius: radii.lg,
  },
  deleteAction: {
    backgroundColor: colors.status.error,
    justifyContent: 'center',
    alignItems: 'center',
    width: 72,
    borderRadius: radii.lg,
  },
  swipeActionText: {
    ...typography.labelSm,
    fontSize: 11,
    color: colors.white,
    marginTop: spacing.xs,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  emptyIconContainer: {
    width: 96,
    height: 96,
    borderRadius: radii.pill,
    backgroundColor: colors.bg.input,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  emptyTitle: {
    ...typography.h2,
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
