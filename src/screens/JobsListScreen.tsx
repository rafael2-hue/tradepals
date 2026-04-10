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
} from 'react-native';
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
import { getSubscriptionStatus, hasFeatureAccess, getFeatureUpgradeInfo } from '../lib/subscription';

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

  const handleMessage = (job: Job) => {
    const phone = job.customerPhone;
    if (!phone) {
      Alert.alert('No Phone Number', 'No phone number is available for this customer.');
      return;
    }
    const name = (job as any).customerName || job.quote?.customer_name || 'the customer';
    Alert.alert(`Contact ${name}`, phone, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'iMessage', onPress: () => Linking.openURL(`sms:${phone}`) },
      { text: 'Call', onPress: () => Linking.openURL(`tel:${phone}`) },
    ]);
  };

  const handleRemind = (job: Job) => {
    if (!job.customerPhone && !job.customerEmail) {
      Alert.alert('No Contact Info', 'No phone number or email is available for this customer.');
      return;
    }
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
    const address = item.quote.customer_address || 'No address provided';

    return (
      <ListRow
        title={item.quote.customer_name}
        subtitle={address.length > 50 ? address.slice(0, 50) + '...' : address}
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
  emptyListContent: {
    flex: 1,
    justifyContent: 'center',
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
});
