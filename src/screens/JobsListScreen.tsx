import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { ScreenContainer, EmptyState, TabFilter, ListRow, Badge } from '../components/ui';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { Job } from '../types/job';
import { loadJobs, deleteJob, markJobComplete } from '../lib/storage';
import { updateLearningFromJob } from '../lib/learning';
import { useAuth } from '../contexts/AuthContext';

const statusBarColors: Record<string, string> = {
  unpaid: colors.accent,
  held: colors.status.info,
  captured: colors.status.success,
  released: colors.status.success,
  refunded: colors.status.error,
};

const statusLabels: Record<string, string> = {
  unpaid: 'Unpaid',
  held: 'Held',
  captured: 'Paid',
  released: 'Completed',
  refunded: 'Refunded',
};

const TABS = ['All', 'Active', 'Completed'];

export default function JobsListScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('All');
  // Persist deleted IDs for the entire session — prevents reappearance on tab switch
  const deletedIdsRef = useRef<Set<string>>(new Set());

  const fetchJobs = useCallback(async () => {
    if (!user?.id) return;
    const loaded = await loadJobs(user.id);
    // Always filter out locally deleted jobs (covers race conditions & RLS issues)
    const deleted = deletedIdsRef.current;
    if (deleted.size > 0) {
      setJobs(loaded.filter((j) => !deleted.has(j.id)));
    } else {
      setJobs(loaded);
    }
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
            // Mark as deleted for this entire session (survives tab switches)
            deletedIdsRef.current.add(job.id);
            setJobs((prev) => prev.filter((j) => j.id !== job.id));
            swipeableRefs.current.get(job.id)?.close();
            const success = await deleteJob(job.id, user?.id);
            if (!success) {
              // Delete failed on server — remove from deleted set and refetch
              deletedIdsRef.current.delete(job.id);
              fetchJobs();
            }
          },
        },
      ],
    );
  };

  const handleRemind = (job: Job) => {
    if (!job.customerPhone && !job.customerEmail) {
      Alert.alert('No Contact Info', 'No phone number or email is available for this customer.');
      return;
    }
    swipeableRefs.current.get(job.id)?.close();
    navigation.navigate('Reminder', { job });
  };

  const handleComplete = (job: Job) => {
    Alert.alert(
      'Mark Complete',
      `Mark the job for ${job.quote.customer_name} as complete?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Complete',
          style: 'default',
          onPress: async () => {
            swipeableRefs.current.get(job.id)?.close();
            const success = await markJobComplete(job.id);
            if (success) {
              setJobs((prev) =>
                prev.map((j) =>
                  j.id === job.id
                    ? { ...j, paymentStatus: 'released', completedAt: Date.now() }
                    : j,
                ),
              );
              if (user?.id) {
                updateLearningFromJob(user.id, {
                  ...job,
                  paymentStatus: 'released',
                  completedAt: Date.now(),
                }).catch((err) =>
                  console.warn('Learning update failed:', err),
                );
              }
            } else {
              Alert.alert('Error', 'Failed to mark job as complete. Please try again.');
            }
          },
        },
      ],
    );
  };

  const renderLeftActions = (job: Job) => {
    if (job.paymentStatus !== 'captured') return null;
    return (
      <TouchableOpacity
        style={styles.completeAction}
        onPress={() => handleComplete(job)}
      >
        <Ionicons name="checkmark-circle-outline" size={20} color={colors.white} />
        <Text style={styles.swipeActionText}>Complete</Text>
      </TouchableOpacity>
    );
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
    });
  };

  const filteredJobs = jobs.filter((job) => {
    if (activeTab === 'All') return true;
    if (activeTab === 'Active') return ['unpaid', 'held', 'captured'].includes(job.paymentStatus);
    if (activeTab === 'Completed') return ['released', 'refunded'].includes(job.paymentStatus);
    return true;
  });

  const renderJob = ({ item }: { item: Job }) => {
    const barColor = statusBarColors[item.paymentStatus] || colors.accent;
    const urgencyLabel = (item.quote.urgency ?? 'routine').charAt(0).toUpperCase() + (item.quote.urgency ?? 'routine').slice(1);

    return (
      <Swipeable
        ref={(ref: Swipeable | null) => {
          if (ref) swipeableRefs.current.set(item.id, ref);
        }}
        renderLeftActions={() => renderLeftActions(item)}
        renderRightActions={() => renderRightActions(item)}
        overshootLeft={false}
        overshootRight={false}
      >
        <ListRow
          title={item.quote.customer_name}
          subtitle={`${item.quote.job_summary.slice(0, 60)}${item.quote.job_summary.length > 60 ? '...' : ''}`}
          rightLabel={`\u00A3${item.quote.total_estimate_low.toLocaleString()}`}
          rightSublabel={`${formatDate(item.createdAt)} \u00B7 ${urgencyLabel}`}
          statusColor={barColor}
          badge={
            <View style={[styles.microBadge, { backgroundColor: barColor + '20' }]}>
              <Text style={[styles.microBadgeText, { color: barColor }]}>
                {statusLabels[item.paymentStatus] || 'Unpaid'}
              </Text>
            </View>
          }
          onPress={() => navigation.navigate('JobDetail', { job: item })}
        />
      </Swipeable>
    );
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      {jobs.length === 0 ? (
        <View style={styles.emptyContentWrapper}>
          <Text style={styles.screenTitle}>Jobs</Text>
          <EmptyState
            icon="briefcase-outline"
            title="No Jobs Yet"
            message="Completed sessions and quotes will appear here"
          />
        </View>
      ) : (
        <FlatList
          data={filteredJobs}
          keyExtractor={(item) => item.id}
          renderItem={renderJob}
          ListHeaderComponent={
            <View style={styles.headerSection}>
              <Text style={styles.screenTitle}>Jobs</Text>
              <TabFilter
                tabs={TABS}
                activeTab={activeTab}
                onTabChange={setActiveTab}
              />
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.text.tertiary}
            />
          }
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenTitle: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.lg,
  },
  headerSection: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: layout.screenPadding,
    paddingBottom: spacing.lg,
  },
  emptyContentWrapper: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: layout.screenPadding,
  },
  microBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.xs,
  },
  microBadgeText: {
    ...typography.overline,
    fontSize: 9,
  },
  completeAction: {
    backgroundColor: colors.status.success,
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
  },
  swipeActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  remindAction: {
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    width: 72,
  },
  deleteAction: {
    backgroundColor: colors.status.error,
    justifyContent: 'center',
    alignItems: 'center',
    width: 72,
  },
  swipeActionText: {
    ...typography.labelSm,
    fontSize: 11,
    color: colors.white,
    marginTop: spacing.xs,
  },
});
