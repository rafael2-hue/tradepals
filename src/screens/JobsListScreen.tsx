import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Linking,
  TextInput,
  Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MenuView } from '@react-native-menu/menu';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { ScreenContainer, EmptyState, ListRow, Badge, GlobalSearchBar } from '../components/ui';
import { paymentStatusToAvatarStatus } from '../components/ui/ListRow';
import { useGlobalSearchSources } from '../hooks/useGlobalSearchSources';
import { activateSearchResult } from '../lib/global-search-actions';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { shadows } from '../constants/shadows';
import { radii } from '../constants/radii';
import { Job } from '../types/job';
import { loadJobs, deleteJob, markJobComplete } from '../lib/storage';
import { supabase } from '../lib/supabase';
import { updateLearningFromJob } from '../lib/learning';
import { useAuth } from '../contexts/AuthContext';
import { useScrollToHideTabBar } from '../hooks/useScrollToHideTabBar';
import { tabBarVisibility } from '../lib/tabBarVisibility';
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
type SortId = 'date-new' | 'date-old' | 'price-high' | 'price-low' | 'customer' | 'status';
// SPT-257 follow-up — added 'invoiced' (sent blue square shape) and
// 'refunded' (red diamond shape) so the chip row can carry all five
// avatar shapes the rows use.
type FilterId = 'all' | 'active' | 'completed' | 'unpaid' | 'invoiced' | 'paid' | 'refunded' | 'referred';

const SORT_STORAGE_KEY = 'jobs_list_sort';
const FILTER_STORAGE_KEY = 'jobs_list_filter';

const SORT_LABELS: Record<SortId, string> = {
  'date-new': 'Date (newest first)',
  'date-old': 'Date (oldest first)',
  'price-high': 'Price (high to low)',
  'price-low': 'Price (low to high)',
  customer: 'Customer (A → Z)',
  // SPT-257 follow-up — groups by payment state so the user can sweep
  // through unpaid → invoiced → paid quickly without flicking the
  // chip row.
  status: 'By status',
};

const FILTER_LABELS: Record<FilterId, string> = {
  all: 'All jobs',
  active: 'Active',
  completed: 'Completed',
  unpaid: 'Unpaid only',
  invoiced: 'Invoice sent',
  paid: 'Paid only',
  refunded: 'Refunded',
  referred: 'Referred to me',
};

const ACTIVE_STATUSES = ['unpaid', 'held', 'captured', 'requested', 'accepted', 'invoiced'];
const COMPLETED_STATUSES = ['released', 'refunded', 'paid'];
const PAID_STATUSES = ['paid', 'captured', 'released'];

// SPT-206 v3 — height of the inline header content (avatar + search
// bar row + small vertical padding). Used to calculate scroll-content
// paddingTop so the first item isn't hidden behind the floating
// header. Doesn't include the safe-area top inset, which is added at
// render time from useSafeAreaInsets().
// SPT-257 — header now contains the search row PLUS a status-chip row
// so HEADER_HEIGHT grows.
// SPT-259 — 92pt: search row + chips + small buffer below the chips.
const HEADER_HEIGHT = 92;

// SPT-257 — payment-state chips surfaced on Jobs. Five options covering
// every AvatarStatus shape (none / pending / sent / paid / refunded) so
// the chip vocabulary mirrors the row overlays one-for-one. Tailored
// to the Jobs tab specifically — broader Active/Completed/Referred
// filters live in the sliders menu.
const STATUS_CHIPS: Array<{ id: FilterId; label: string; shape: 'none' | 'pending' | 'sent' | 'paid' | 'refunded' }> = [
  { id: 'all', label: 'All', shape: 'none' },
  { id: 'unpaid', label: 'Unpaid', shape: 'pending' },
  { id: 'invoiced', label: 'Invoiced', shape: 'sent' },
  { id: 'paid', label: 'Paid', shape: 'paid' },
  { id: 'refunded', label: 'Refunded', shape: 'refunded' },
];

export default function JobsListScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  // SPT-183 — rebuild the status bar palette whenever the theme flips
  // so paid / unpaid / refunded bars use the dark palette tokens.
  const statusBarColors = useMemo(() => buildStatusBarColors(colors), [colors]);
  const { user } = useAuth();
  const hideOnScroll = useScrollToHideTabBar();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [sortBy, setSortBy] = useState<SortId>('date-new');
  const [filterBy, setFilterBy] = useState<FilterId>('all');
  const searchSources = useGlobalSearchSources();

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
      // SPT-212 — when arriving at Jobs (especially via cross-tab nav
      // like Home "See all"), the pill could remain hidden because the
      // tabBarVisibility state still carried "hidden=true" from Home's
      // last scroll position. Force-reset on focus so the pill always
      // re-appears when the user lands on this tab root.
      tabBarVisibility.reset();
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
    // SPT-206 v3 — in-list search-string filter removed. The
    // GlobalSearchBar at the top now surfaces matching jobs in a
    // dropdown that navigates straight to JobDetail, so filtering
    // the list by query would be redundant. The filterBy menu
    // (Active / Completed / Unpaid / Paid / Referred) is the only
    // reduction the list applies to itself.
    const filtered = jobs.filter((job) => {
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
        case 'invoiced':
          // SPT-257 follow-up — matches paymentStatusToAvatarStatus's
          // 'sent' bucket (statuses where the invoice has gone out but
          // payment hasn't completed).
          if (!['invoiced', 'held'].includes(job.paymentStatus)) return false;
          break;
        case 'paid':
          if (!PAID_STATUSES.includes(job.paymentStatus)) return false;
          break;
        case 'refunded':
          if (job.paymentStatus !== 'refunded') return false;
          break;
        case 'referred':
          if (!job.referredBy) return false;
          break;
        case 'all':
        default:
          break;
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
      case 'status': {
        // SPT-257 follow-up — group jobs by payment state (unpaid →
        // invoiced/held → paid → refunded), newest first within each
        // bucket.
        const order: Record<string, number> = {
          unpaid: 0, requested: 0, accepted: 0,
          invoiced: 1, held: 1,
          paid: 2, captured: 2, released: 2,
          refunded: 3,
        };
        sorted.sort((a, b) => {
          const oa = order[a.paymentStatus] ?? 99;
          const ob = order[b.paymentStatus] ?? 99;
          if (oa !== ob) return oa - ob;
          return b.createdAt - a.createdAt;
        });
        break;
      }
      case 'date-new':
      default:
        sorted.sort((a, b) => b.createdAt - a.createdAt);
        break;
    }
    return sorted;
  }, [jobs, filterBy, sortBy]);

  const renderJob = ({ item, index }: { item: Job; index: number }) => {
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

    const name = item.quote.customer_name || 'No name';
    const initials = name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || '?';

    // SPT-228 \u2014 RevealCard wrapper removed. The staggered fade/slide
    // on every JobsList mount felt templated; switching to a static
    // render matches Rafael's "feels more like a tool, less like a
    // demo" direction.
    return (
      <ListRow
        title={name}
        subtitle={address.length > 50 ? address.slice(0, 50) + '...' : address}
        rightLabel={formatGBP(displayPrice)}
        rightSublabel={`${formatDate(item.createdAt)} \u00B7 ${urgencyLabel}`}
        avatarInitials={initials}
        avatarStatus={paymentStatusToAvatarStatus(item.paymentStatus)}
        badge={
          isReferred ? (
            <View style={[styles.microBadge, { backgroundColor: colors.statusBg.info }]}>
              <Text style={[styles.microBadgeText, { color: colors.payment }]}>Referred</Text>
            </View>
          ) : undefined
        }
        onPress={() => navigation.navigate('JobDetail', { job: item })}
      />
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

  // SPT-206 v3 — header is now a floating BlurView overlay above the
  // FlatList (iOS nav-bar style) so content scrolls behind it with a
  // frosted-glass softening. FlatList gets a paddingTop that accounts
  // for the header height + safe area.
  // Filter dot — when sort/filter is non-default, a small red badge
  // sits on the overflow menu to indicate active options.
  const filterIsActive = sortBy !== 'date-new' || filterBy !== 'all';

  return (
    <ScreenContainer scroll={false} padded={false} edges={[]}>
      {noJobsAtAll ? (
        <View style={[styles.emptyContentWrapper, { paddingTop: insets.top + HEADER_HEIGHT }]}>
          <EmptyState
            icon="briefcase-outline"
            title="No Jobs Yet"
            message="Completed sessions and quotes appear here"
          />
        </View>
      ) : noMatchingJobs ? (
        <View style={[styles.noResultsWrap, { paddingTop: insets.top + HEADER_HEIGHT + spacing.xxxl }]}>
          <Ionicons name="search-outline" size={32} color={colors.text.tertiary} />
          <Text style={styles.noResultsTitle}>No matches</Text>
          <Text style={styles.noResultsMessage}>
            No jobs match the "{FILTER_LABELS[filterBy]}" filter.
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredJobs}
          keyExtractor={(item) => item.id}
          renderItem={renderJob}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingTop: insets.top + HEADER_HEIGHT }}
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

      {/* Floating BlurView header overlay (iOS nav-bar style). */}
      <View style={[styles.headerOverlay, { paddingTop: insets.top }]}>
        <BlurView
          intensity={50}
          tint={colors.bg.screen === '#FFFFFF' || colors.bg.screen === '#F7F8FA' ? 'systemChromeMaterialLight' : 'systemChromeMaterialDark'}
          style={StyleSheet.absoluteFill}
        />
        {/* SPT-260 — a second, taller BlurView extends BELOW the chip
            strip (positioned below the main overlay) with reduced
            intensity, then fades to transparent via a LinearGradient
            mask. The scrolling row passes through this gradient-faded
            blur band before reaching the clear FlatList content, so
            the chip strip's bottom edge dissolves into a blur instead
            of cutting off at a hard line. */}
        <BlurView
          intensity={28}
          tint={colors.bg.screen === '#FFFFFF' || colors.bg.screen === '#F7F8FA' ? 'systemChromeMaterialLight' : 'systemChromeMaterialDark'}
          style={styles.headerBlurFade}
          pointerEvents="none"
        />
        <LinearGradient
          colors={['transparent', colors.bg.screen]}
          style={styles.headerBlurFade}
          pointerEvents="none"
        />
        <GlobalSearchBar
          sources={searchSources}
          onActivateResult={(r) =>
            activateSearchResult(r, { navigation, userId: user?.id })
          }
          rightSlot={
            !noJobsAtAll ? (
              // SPT-216 — see FloatingTabBar. MenuView opens a native
              // UIMenu that bypasses RN's responder chain, so the
              // GlobalSearchBar's keyboard would carry over.
              <View
                onStartShouldSetResponder={() => {
                  Keyboard.dismiss();
                  return false;
                }}
              >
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
                    <Ionicons name="options-outline" size={18} color={colors.text.primary} />
                    {filterIsActive && <View style={styles.menuBtnBadge} />}
                  </TouchableOpacity>
                </MenuView>
              </View>
            ) : undefined
          }
        />

        {/* SPT-257 — status filter chips. Carries the avatar shape
            vocabulary so the chip + row overlays speak the same
            language. SPT-257 follow-up — expanded from 3 to 5 chips
            to cover every AvatarStatus shape (none / pending / sent /
            paid / refunded), tailored to the Jobs tab specifically. */}
        {!noJobsAtAll && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {STATUS_CHIPS.map(({ id, label, shape }) => {
              const active = filterBy === id;
              return (
                <TouchableOpacity
                  key={id}
                  onPress={() => persistFilter(id)}
                  activeOpacity={0.7}
                  style={[
                    styles.statusChip,
                    active && shape === 'none' && styles.statusChipAllActive,
                    active && shape === 'pending' && styles.statusChipPendingActive,
                    active && shape === 'sent' && styles.statusChipSentActive,
                    active && shape === 'paid' && styles.statusChipPaidActive,
                    active && shape === 'refunded' && styles.statusChipRefundedActive,
                  ]}
                >
                  {shape === 'pending' && <View style={styles.shapePending} />}
                  {shape === 'sent' && <View style={styles.shapeSent} />}
                  {shape === 'paid' && <View style={styles.shapePaid} />}
                  {shape === 'refunded' && <View style={styles.shapeRefunded} />}
                  <Text
                    style={[
                      styles.statusChipLabel,
                      active && shape === 'none' && styles.statusChipLabelOnDark,
                      active && shape !== 'none' && styles.statusChipLabelActive,
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  // SPT-206 v3 — floating BlurView overlay sitting above the scroll
  // content. Position absolute so content scrolls behind it. The
  // BlurView fills the entire overlay (StyleSheet.absoluteFill).
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xs,
    zIndex: 10,
  },
  // SPT-260 — sits BELOW the headerOverlay (overflow:visible), giving
  // the BlurView strip a tapered tail that fades to bg.screen. Both
  // the inner BlurView (more blur, lower intensity than the main 50)
  // and the LinearGradient (transparent → bg.screen) live on this
  // strip so the scrolling row passes through blur, then through a
  // soft fade, instead of hitting a hard cut. Positioned absolutely
  // with `top: 100%` so it always sits directly under the chip strip.
  headerBlurFade: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    height: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerMenuBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  // SPT-206 v2 — small red dot at the top-right of the menu button
  // when sort/filter is non-default. Indicates active options without
  // taking up another row of header space.
  menuBtnBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: colors.status.error,
    borderWidth: 1.5,
    borderColor: colors.bg.screen,
  },
  // SPT-257 — status chips row below the search bar (mirrors Certs).
  // SPT-257 follow-up — paddingTop bumped to spacing.md so the chips
  // breathe under the search bar; row scrolls horizontally because we
  // now carry five chips (one per AvatarStatus shape).
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingRight: spacing.xl,
  },
  // SPT-257 follow-up — borderless chips with a soft shadow so they read
  // as floating tappables (matches SPT-229 "no hairline border" rule).
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bg.card,
    ...shadows.sm,
  },
  statusChipAllActive: {
    backgroundColor: colors.text.primary,
  },
  statusChipPendingActive: {
    backgroundColor: colors.statusBg.warning,
  },
  statusChipSentActive: {
    backgroundColor: colors.statusBg.info,
  },
  statusChipPaidActive: {
    backgroundColor: colors.statusBg.success,
  },
  statusChipRefundedActive: {
    backgroundColor: colors.statusBg.error,
  },
  statusChipLabel: {
    ...typography.captionBold,
    color: colors.text.secondary,
  },
  statusChipLabelActive: {
    color: colors.text.primary,
  },
  statusChipLabelOnDark: {
    color: colors.bg.card,
  },
  // SPT-257 follow-up — five status shapes that mirror the avatar
  // overlays on the rows (pending = orange ring, sent = blue square,
  // paid = green circle, refunded = red rotated square / diamond).
  shapePending: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 1.5,
    borderColor: colors.status.warning,
    backgroundColor: 'transparent',
  },
  shapeSent: {
    width: 9,
    height: 9,
    borderRadius: 2,
    backgroundColor: colors.status.info,
  },
  shapePaid: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: colors.status.success,
  },
  shapeRefunded: {
    width: 9,
    height: 9,
    borderRadius: 2,
    backgroundColor: colors.status.error,
    transform: [{ rotate: '45deg' }],
  },
  screenTitle: {
    ...typography.h2,
    color: colors.text.primary,
    flex: 1,
  },

  // SPT-206 v2 — search bar is now inline with the avatar and overflow
  // menu (was a second row below the title). Pill-shaped to match the
  // reference, takes flex:1 of the remaining row width.
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    height: 36,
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
