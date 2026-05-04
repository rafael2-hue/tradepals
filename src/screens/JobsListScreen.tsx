import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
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
import { MenuView } from '@react-native-menu/menu';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { ScreenContainer, EmptyState, ListRow, Badge, ProfileAvatarButton, RevealCard } from '../components/ui';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { Job } from '../types/job';
import { loadJobs, deleteJob, markJobComplete } from '../lib/storage';
import { supabase } from '../lib/supabase';
import { updateLearningFromJob } from '../lib/learning';
import { useAuth } from '../contexts/AuthContext';
import { useScrollToHideTabBar } from '../hooks/useScrollToHideTabBar';
import { getSubscriptionStatus, hasFeatureAccess, getFeatureUpgradeInfo } from '../lib/subscription';
import { formatGBP } from '../lib/utils';

// Semantic status colours — each payment state has a specific meaning:
//   orange = pending / awaiting electrician action
//   blue   = in motion / money being processed
//   green  = done / paid / completed
//   red    = error / refunded
//   onyx   = neutral / initial state
// SPT-183 — colour map factory takes the live palette (light or dark)
// so the status bar swaps when the user toggles theme. Building this
// at module level with the static `colors` import froze it to light.
const buildStatusBarColors = (
  colors: ReturnType<typeof useColors>,
): Record<string, string> => ({
  unpaid: colors.status.warning,    // pending — needs action
  requested: colors.status.warning, // pending — customer booked
  accepted: colors.status.warning,  // pending — you accepted
  invoiced: colors.payment,         // blue — money in motion
  held: colors.payment,
  captured: colors.status.success,  // green — paid
  paid: colors.status.success,
  released: colors.status.success,  // green — completed
  refunded: colors.status.error,    // red — refunded
});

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

// SPT-96 — menu options for sort + filter. Values are persisted to
// AsyncStorage so the user's choice sticks across tab changes / app
// restarts.
type SortId = 'date-new' | 'date-old' | 'price-high' | 'price-low' | 'customer';
type FilterId = 'all' | 'active' | 'completed' | 'unpaid' | 'paid' | 'referred';

const SORT_STORAGE_KEY = 'jobs_list_sort';
const FILTER_STORAGE_KEY = 'jobs_list_filter';

const SORT_LABELS: Record<SortId, string> = {
  'date-new': 'Date (newest first)',
  'date-old': 'Date (oldest first)',
  'price-high': 'Price (high to low)',
  'price-low': 'Price (low to high)',
  customer: 'Customer name',
};

const FILTER_LABELS: Record<FilterId, string> = {
  all: 'All jobs',
  active: 'Active',
  completed: 'Completed',
  unpaid: 'Unpaid only',
  paid: 'Paid only',
  referred: 'Referred to me',
};

const ACTIVE_STATUSES = ['unpaid', 'held', 'captured', 'requested', 'accepted', 'invoiced'];
const COMPLETED_STATUSES = ['released', 'refunded', 'paid'];
const PAID_STATUSES = ['paid', 'captured', 'released'];

export default function JobsListScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  // SPT-183 — rebuild the status bar palette whenever the theme flips
  // so paid / unpaid / refunded bars use the dark palette tokens.
  const statusBarColors = useMemo(() => buildStatusBarColors(colors), [colors]);
  const { user } = useAuth();
  const hideOnScroll = useScrollToHideTabBar();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [sortBy, setSortBy] = useState<SortId>('date-new');
  const [filterBy, setFilterBy] = useState<FilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Restore sort / filter preferences once on mount.
  useEffect(() => {
    (async () => {
      const [savedSort, savedFilter] = await Promise.all([
        AsyncStorage.getItem(SORT_STORAGE_KEY),
        AsyncStorage.getItem(FILTER_STORAGE_KEY),
      ]);
      if (savedSort && savedSort in SORT_LABELS) setSortBy(savedSort as SortId);
      if (savedFilter && savedFilter in FILTER_LABELS) setFilterBy(savedFilter as FilterId);
    })();
  }, []);

  const persistSort = useCallback((next: SortId) => {
    setSortBy(next);
    AsyncStorage.setItem(SORT_STORAGE_KEY, next).catch(() => {});
  }, []);
  const persistFilter = useCallback((next: FilterId) => {
    setFilterBy(next);
    AsyncStorage.setItem(FILTER_STORAGE_KEY, next).catch(() => {});
  }, []);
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

  // SPT-152 — Realtime subscription so the lead card flips green +
  // status pill flips to PAID the instant the Stripe webhook updates
  // the row. Without this the user has to navigate away + back (or
  // pull-to-refresh) to see a payment they just received.
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`jobs-list:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'jobs',
          filter: `electrician_id=eq.${user.id}`,
        },
        () => {
          fetchJobs();
        },
      )
      .subscribe();
    return () => {
      channel.unsubscribe();
    };
  }, [user?.id, fetchJobs]);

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

  // SPT-96 — price used by the sort comparator. Mirrors the price-priority
  // logic in renderJob so sort and display agree (invoice > official > AI).
  const jobPrice = (job: Job): number => {
    if (job.invoiceAmount != null) return job.invoiceAmount;
    if (job.officialQuote?.total_estimate_high != null) return job.officialQuote.total_estimate_high;
    return job.quote.total_estimate_low ?? 0;
  };

  const filteredJobs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = jobs.filter((job) => {
      // Primary filter (SPT-96 — replaces the old All/Active/Completed tab filter).
      switch (filterBy) {
        case 'active':
          if (!ACTIVE_STATUSES.includes(job.paymentStatus)) return false;
          break;
        case 'completed':
          if (!COMPLETED_STATUSES.includes(job.paymentStatus)) return false;
          break;
        case 'unpaid':
          if (job.paymentStatus !== 'unpaid') return false;
          break;
        case 'paid':
          if (!PAID_STATUSES.includes(job.paymentStatus)) return false;
          break;
        case 'referred':
          if (!job.referredBy) return false;
          break;
        case 'all':
        default:
          break;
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

    // Sort comparator (SPT-96). Copy first so we don't mutate the upstream
    // array returned by filter().
    const sorted = [...filtered];
    switch (sortBy) {
      case 'date-old':
        sorted.sort((a, b) => a.createdAt - b.createdAt);
        break;
      case 'price-high':
        sorted.sort((a, b) => jobPrice(b) - jobPrice(a));
        break;
      case 'price-low':
        sorted.sort((a, b) => jobPrice(a) - jobPrice(b));
        break;
      case 'customer':
        sorted.sort((a, b) =>
          (a.quote.customer_name ?? '').localeCompare(b.quote.customer_name ?? ''),
        );
        break;
      case 'date-new':
      default:
        sorted.sort((a, b) => b.createdAt - a.createdAt);
        break;
    }
    return sorted;
  }, [jobs, filterBy, sortBy, searchQuery]);

  const renderJob = ({ item, index }: { item: Job; index: number }) => {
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
      <RevealCard index={index}>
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
      </RevealCard>
    );
  };

  const noJobsAtAll = jobs.length === 0;
  const noMatchingJobs = !noJobsAtAll && filteredJobs.length === 0;

  // SPT-96 — build the grouped menu actions fresh each render so the
  // checkmark state tracks the current sortBy / filterBy values.
  const menuActions = useMemo(
    () => [
      {
        id: 'sort',
        title: 'Sort',
        displayInline: true,
        subactions: (Object.keys(SORT_LABELS) as SortId[]).map((id) => ({
          id: `sort:${id}`,
          title: SORT_LABELS[id],
          state: (sortBy === id ? 'on' : 'off') as 'on' | 'off',
        })),
      },
      {
        id: 'filter',
        title: 'Filter',
        displayInline: true,
        subactions: (Object.keys(FILTER_LABELS) as FilterId[]).map((id) => ({
          id: `filter:${id}`,
          title: FILTER_LABELS[id],
          state: (filterBy === id ? 'on' : 'off') as 'on' | 'off',
        })),
      },
    ],
    [sortBy, filterBy],
  );

  // Header lives OUTSIDE the FlatList so the search TextInput never gets
  // unmounted mid-typing. Previously it was passed via ListHeaderComponent
  // and re-created on every keystroke, which stole focus from the input.
  const headerSection = (
    <View style={styles.headerSection}>
      <View style={styles.headerTopRow}>
        <ProfileAvatarButton />
        {!noJobsAtAll && (
          <MenuView
            title="Jobs list"
            onPressAction={({ nativeEvent }) => {
              const [kind, id] = nativeEvent.event.split(':');
              if (kind === 'sort') persistSort(id as SortId);
              if (kind === 'filter') persistFilter(id as FilterId);
            }}
            actions={menuActions}
            shouldOpenOnLongPress={false}
          >
            <TouchableOpacity style={styles.headerMenuBtn} activeOpacity={0.6}>
              <Ionicons name="ellipsis-horizontal" size={20} color={colors.text.primary} />
            </TouchableOpacity>
          </MenuView>
        )}
      </View>
      <Text style={styles.screenTitle}>Jobs</Text>
      {!noJobsAtAll && (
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
              : `No jobs match the "${FILTER_LABELS[filterBy]}" filter.`}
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
          {...hideOnScroll}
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

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  headerMenuBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border.light,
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
