import React, { useState, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Linking,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { ScreenContainer, EmptyState, TabFilter, ListRow, Badge, ProfileAvatarButton } from '../components/ui';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { Job } from '../types/job';
import { loadJobs, deleteJob, markJobComplete } from '../lib/storage';
import { updateLearningFromJob } from '../lib/learning';
import { useAuth } from '../contexts/AuthContext';
import { getSubscriptionStatus, hasFeatureAccess, getFeatureUpgradeInfo } from '../lib/subscription';
import { formatGBP } from '../lib/utils';

// Semantic status colours — each payment state has a specific meaning:
//   orange = pending / awaiting electrician action
//   blue   = in motion / money being processed
//   green  = done / paid / completed
//   red    = error / refunded
//   onyx   = neutral / initial state
const statusBarColors: Record<string, string> = {
  unpaid: colors.status.warning,    // pending — needs action
  requested: colors.status.warning, // pending — customer booked
  accepted: colors.status.warning,  // pending — you accepted
  invoiced: colors.payment,         // blue — money in motion
  held: colors.payment,
  captured: colors.status.success,  // green — paid
  paid: colors.status.success,
  released: colors.status.success,  // green — completed
  refunded: colors.status.error,    // red — refunded
};

const statusLabels: Record<string, string> = {
  unpaid: 'Unpaid',
  requested: 'Requested',
  accepted: 'Accepted',
  invoiced: 'Invoice Sent',
  held: 'Held',
  captured: 'Paid',
  paid: 'Paid',
  released: 'Completed',
  refunded: 'Refunded',
};

const TABS = ['All', 'Active', 'Completed'];

export default function JobsListScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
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

  const filteredJobs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return jobs.filter((job) => {
      // Tab filter
      if (activeTab === 'Active' && !['unpaid', 'held', 'captured', 'requested', 'accepted', 'invoiced'].includes(job.paymentStatus)) {
        return false;
      }
      if (activeTab === 'Completed' && !['released', 'refunded', 'paid'].includes(job.paymentStatus)) {
        return false;
      }

      // Search filter — matches across customer name, address, job summary,
      // phone, email, and status label. Case-insensitive substring match.
      if (query.length > 0) {
        const fields = [
          job.quote.customer_name,
          job.quote.customer_address,
          job.quote.job_summary,
          job.customerPhone,
          job.customerEmail,
          statusLabels[job.paymentStatus],
          job.officialQuote?.job_summary,
        ];
        const haystack = fields
          .filter((f): f is string => typeof f === 'string' && f.length > 0)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });
  }, [jobs, activeTab, searchQuery]);

  const renderJob = ({ item }: { item: Job }) => {
    const barColor = statusBarColors[item.paymentStatus] || colors.accent;
    const urgencyLabel = (item.quote.urgency ?? 'routine').charAt(0).toUpperCase() + (item.quote.urgency ?? 'routine').slice(1);
    const address = item.quote.customer_address || 'No address provided';

    // Price priority (SPT-22): invoiced amount → official quote total →
    // AI estimate. Before, this always showed the AI estimate's low value,
    // so updating the official quote left the list price looking stale.
    const displayPrice =
      item.invoiceAmount != null
        ? item.invoiceAmount
        : item.officialQuote?.total_estimate_high != null
          ? item.officialQuote.total_estimate_high
          : item.quote.total_estimate_low;

    // SPT-41 — "Referred" badge: if the job has a referredBy, someone
    // passed this lead — show a small marker alongside the status.
    const isReferred = !!item.referredBy;

    return (
      <ListRow
        title={item.quote.customer_name}
        subtitle={address.length > 50 ? address.slice(0, 50) + '...' : address}
        rightLabel={formatGBP(displayPrice)}
        rightSublabel={`${formatDate(item.createdAt)} \u00B7 ${urgencyLabel}`}
        statusColor={barColor}
        badge={
          <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
            {isReferred && (
              <View style={[styles.microBadge, { backgroundColor: colors.statusBg.info }]}>
                <Text style={[styles.microBadgeText, { color: colors.payment }]}>Referred</Text>
              </View>
            )}
            <View style={[styles.microBadge, { backgroundColor: barColor + '20' }]}>
              <Text style={[styles.microBadgeText, { color: barColor }]}>
                {statusLabels[item.paymentStatus] || 'Unpaid'}
              </Text>
            </View>
          </View>
        }
        onPress={() => navigation.navigate('JobDetail', { job: item })}
      />
    );
  };

  const noJobsAtAll = jobs.length === 0;
  const noMatchingJobs = !noJobsAtAll && filteredJobs.length === 0;

  // Header lives OUTSIDE the FlatList so the search TextInput never gets
  // unmounted mid-typing. Previously it was passed via ListHeaderComponent
  // and re-created on every keystroke, which stole focus from the input.
  const headerSection = (
    <View style={styles.headerSection}>
      <View style={styles.headerTopRow}>
        <ProfileAvatarButton />
      </View>
      <Text style={styles.screenTitle}>Jobs</Text>
      {!noJobsAtAll && (
        <>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={16} color={colors.text.tertiary} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search by name, address, job, status..."
              placeholderTextColor={colors.text.tertiary}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              clearButtonMode="never"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                hitSlop={8}
                style={styles.searchClearBtn}
              >
                <Ionicons name="close-circle" size={18} color={colors.text.tertiary} />
              </TouchableOpacity>
            )}
          </View>
          <TabFilter
            tabs={TABS}
            activeTab={activeTab}
            onTabChange={setActiveTab}
          />
        </>
      )}
    </View>
  );

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      {headerSection}
      {noJobsAtAll ? (
        <View style={styles.emptyContentWrapper}>
          <EmptyState
            icon="briefcase-outline"
            title="No Jobs Yet"
            message="Completed sessions and quotes will appear here"
          />
        </View>
      ) : noMatchingJobs ? (
        <View style={styles.noResultsWrap}>
          <Ionicons name="search-outline" size={32} color={colors.text.tertiary} />
          <Text style={styles.noResultsTitle}>No matches</Text>
          <Text style={styles.noResultsMessage}>
            {searchQuery.trim().length > 0
              ? `No jobs match "${searchQuery.trim()}".`
              : `No jobs in the ${activeTab} tab.`}
          </Text>
          {searchQuery.trim().length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              style={styles.noResultsClear}
            >
              <Text style={styles.noResultsClearText}>Clear search</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={filteredJobs}
          keyExtractor={(item) => item.id}
          renderItem={renderJob}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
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
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  screenTitle: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.lg,
  },
  headerSection: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },

  // Search bar — full-width pill above the tab filter
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    height: 40,
    marginBottom: spacing.md,
  },
  searchIcon: {
    marginRight: spacing.sm,
  },
  searchInput: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
    paddingVertical: 0,
  },
  searchClearBtn: {
    padding: 2,
    marginLeft: spacing.xs,
  },

  // No-results empty state (inside the FlatList when search/tab is empty)
  noResultsWrap: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl,
    paddingHorizontal: layout.screenPadding,
  },
  noResultsTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  noResultsMessage: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  noResultsClear: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  noResultsClearText: {
    ...typography.label,
    color: colors.accent,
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
