import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Linking,
  Keyboard,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MenuView } from '@react-native-menu/menu';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, ListRow, EmptyState, ProfileAvatarButton } from '../components/ui';
import GlobalSearchOverlay from '../components/ui/GlobalSearchOverlay';
import { paymentStatusToAvatarStatus } from '../components/ui/ListRow';
import { useGlobalSearchSources } from '../hooks/useGlobalSearchSources';
import { activateSearchResult } from '../lib/global-search-actions';
import { useAuth } from '../contexts/AuthContext';
import { loadJobs, saveJob } from '../lib/storage';
import { listOutgoingReferrals } from '../lib/referrals';
import type { Referral } from '../types/referral';
import { Job } from '../types/job';
import type { Quote } from '../types/quote';
import { formatGBP, generateUUID } from '../lib/utils';
import { useScrollToHideTabBar } from '../hooks/useScrollToHideTabBar';

const greetingFor = (hour: number) => {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

// SPT-206 v3 — height of the inline header content (avatar + search
// bar row + small vertical padding). Used to calculate scroll-content
// paddingTop so the first item isn't hidden behind the floating
// header. Doesn't include the safe-area top inset, which is added at
// render time from useSafeAreaInsets().
const HEADER_HEIGHT = 52;

// Quick-action tile geometry — explicit dimensions so all four tiles
// are pixel-equal regardless of flex/MenuView quirks. Calculated once
// from window width, screen padding, and the inter-tile gap.
const QUICK_ACTION_TILE_GAP = 12; // = spacing.md
const QUICK_ACTION_TILE_WIDTH = Math.floor(
  (Dimensions.get('window').width - 24 * 2 - QUICK_ACTION_TILE_GAP) / 2,
);
// SPT-220 - bumped from 110 to 124 to accommodate the new Apple-Health
// layout: title row + caps metric label + larger metric value.
const QUICK_ACTION_TILE_HEIGHT = 124;

// SPT-204 — Quick actions ordered by what the electrician actually
// uses, not a fixed list of three. We track tap counts in
// AsyncStorage; the top action surfaces top-left. Pool is small (6
// candidates) so a one-tap difference is enough to re-order; over
// time a user's most-used actions float up the grid.
type QuickActionId =
  | 'new_invoice'
  | 'new_certificate'
  | 'live_session'
  | 'pass_lead'
  | 'view_payouts'
  | 'train_ai';

// SPT-220 follow-up - bumped to v2 when we switched the ranking model
// from a tap-count tally to a last-tap timestamp ("recency wins").
// Old v1 counts are abandoned and ignored.
const QUICK_ACTION_USAGE_KEY = 'quick_action_usage_v2';

// Default order shown to new users. With 6 candidates rendering in a
// 2-per-row grid we get a clean 3x2 block (no orphan tile).
const QUICK_ACTION_DEFAULT_ORDER: QuickActionId[] = [
  'new_invoice',
  'new_certificate',
  'live_session',
  'pass_lead',
  'view_payouts',
  'train_ai',
];

// SPT-220 - Apple-Health-style card pattern. Each action has a title
// (renders top-left of the card) and a metric pair (caps label + a
// shorter value, like "ACTIVE TIME / 0 min" in Apple Health). The
// `metricValue` is overridden at render time for actions that surface
// live data (drafts count, today's earnings).
type QuickActionConfig = {
  title: string;
  metricLabel: string;
  metricValue: string;
  // SPT-220 follow-up - decorative Ionicon rendered enlarged + subtle
  // blue in the bottom-right corner of the card (Apple Health "Rest"
  // card cloud illustration pattern).
  icon: keyof typeof Ionicons.glyphMap;
  // SPT-220 follow-up - true = render the value in statusText.success
  // green (Apple-Health-style live stat). false = grey (descriptive
  // text like New Cert's "EICR, EIC, MEIWC" type list).
  metricIsStat: boolean;
};

const ACTION_CONFIG: Record<QuickActionId, QuickActionConfig> = {
  new_invoice: { title: 'New Invoice', metricLabel: 'DRAFTS', metricValue: '0', icon: 'receipt', metricIsStat: false },
  new_certificate: { title: 'New Certificate', metricLabel: '', metricValue: '', icon: 'document-text', metricIsStat: false },
  live_session: { title: 'Live AI Session', metricLabel: '', metricValue: '', icon: 'videocam', metricIsStat: false },
  pass_lead: { title: 'Pass a Lead', metricLabel: 'EARNED', metricValue: '£0.00', icon: 'share-social', metricIsStat: true },
  view_payouts: { title: 'View Payouts', metricLabel: 'TODAY', metricValue: '£0.00', icon: 'cash', metricIsStat: true },
  train_ai: { title: 'Train AI', metricLabel: '', metricValue: '', icon: 'sparkles', metricIsStat: false },
};

// SPT-220 follow-up - ranking is now recency-based instead of count-based.
// The map stores the last-tap timestamp (ms since epoch) per action.
// Reasons for the switch:
//   - The user's mental model is "tap = bump to top", not "most-used over
//     time floats up". Count-based ranking surprised them because a
//     daily-driver action accumulated counts that buried freshly-tapped
//     ones.
//   - Recency self-cleans the storage: a new timestamp always wins.
type QuickActionRecency = Partial<Record<QuickActionId, number>>;

async function readActionUsage(): Promise<QuickActionRecency> {
  try {
    const raw = await AsyncStorage.getItem(QUICK_ACTION_USAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function bumpActionUsage(id: QuickActionId): Promise<void> {
  try {
    const current = await readActionUsage();
    current[id] = Date.now();
    await AsyncStorage.setItem(QUICK_ACTION_USAGE_KEY, JSON.stringify(current));
  } catch {
    /* best-effort */
  }
}

function rankedQuickActions(usage: QuickActionRecency): QuickActionId[] {
  // Sort by last-tap timestamp descending so the most recently tapped
  // action lands top-left. Actions that have never been tapped fall to
  // the end of the list in QUICK_ACTION_DEFAULT_ORDER order.
  const indexOf = (id: QuickActionId) => QUICK_ACTION_DEFAULT_ORDER.indexOf(id);
  return [...QUICK_ACTION_DEFAULT_ORDER].sort((a, b) => {
    const ta = usage[a];
    const tb = usage[b];
    if (ta != null && tb != null) return tb - ta; // both tapped: newest first
    if (ta != null) return -1;                    // only a tapped: a first
    if (tb != null) return 1;                     // only b tapped: b first
    return indexOf(a) - indexOf(b);               // neither tapped: default order
  });
}

export default function HomeScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { user, electrician, aiTraining } = useAuth();
  const searchSources = useGlobalSearchSources();
  // SPT-300 — universal search overlay state. Triggered by the search
  // icon in the header; replaces the old inline GlobalSearchBar.
  const [searchOpen, setSearchOpen] = useState(false);
  const hideOnScroll = useScrollToHideTabBar();
  const [jobs, setJobs] = useState<Job[]>([]);
  // SPT-220 - outgoing referrals power the "EARNED" metric on the
  // Pass-a-Lead quick-action card. Sum of `payout_amount` where
  // status === 'paid' = lifetime earnings from passing leads on.
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchJobs = useCallback(async () => {
    if (!user?.id) return;
    const loaded = await loadJobs(user.id);
    setJobs(loaded);
  }, [user?.id]);

  const fetchReferrals = useCallback(async () => {
    if (!user?.id) return;
    const loaded = await listOutgoingReferrals(user.id);
    setReferrals(loaded);
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      fetchJobs();
      fetchReferrals();
    }, [fetchJobs, fetchReferrals]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchJobs(), fetchReferrals()]);
    setRefreshing(false);
  };

  const referralEarnings = useMemo(
    () =>
      referrals
        .filter((r) => r.status === 'paid')
        .reduce((sum, r) => sum + (r.payout_amount ?? 0), 0),
    [referrals],
  );

  const stats = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayMs = todayStart.getTime();
    const moneyInToday = jobs
      .filter((j) => j.paymentStatus === 'paid' && (j.invoicePaidAt ?? 0) >= todayMs)
      .reduce((sum, j) => sum + (j.invoiceAmount ?? j.amountPaid ?? 0), 0);
    const pendingInvoices = jobs.filter(
      (j) => j.invoiceStatus === 'sent' && j.paymentStatus !== 'paid',
    ).length;
    // SPT-220 - "draft" = a lead in progress: not yet invoiced, not paid.
    // Surfaced on the New Invoice quick-action card so the electrician
    // can see how many open leads they have at a glance.
    const draftCount = jobs.filter(
      (j) => j.invoiceStatus !== 'sent' && j.paymentStatus !== 'paid',
    ).length;
    return { moneyInToday, pendingInvoices, draftCount };
  }, [jobs]);

  const recentLeads = useMemo(
    () =>
      [...jobs]
        .filter((j) => j.paymentStatus !== 'paid')
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 3),
    [jobs],
  );

  const greeting = greetingFor(new Date().getHours());
  const firstName = (electrician?.contact_name ?? '').split(' ')[0];

  const requestCameraAndMic = async (): Promise<boolean> => {
    const cam = await Camera.requestCameraPermissionsAsync();
    if (!cam.granted) {
      Alert.alert(
        'Camera Required',
        'Camera access needed for the AI session.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ],
      );
      return false;
    }
    const mic = await Audio.requestPermissionsAsync();
    if (!mic.granted) {
      Alert.alert(
        'Microphone Required',
        'Microphone access needed for the AI session.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ],
      );
      return false;
    }
    return true;
  };

  // SPT-204 — top-3 ranked-by-usage. Re-read on focus so a tap on
  // another tab (e.g. Network → bump pass_lead) reflows the order
  // when the user comes back to Home.
  const [actionUsage, setActionUsage] = useState<QuickActionRecency>({});
  useFocusEffect(
    useCallback(() => {
      readActionUsage().then(setActionUsage);
    }, []),
  );
  const topActions = useMemo(() => rankedQuickActions(actionUsage), [actionUsage]);

  const trackAndRun = useCallback(
    async (id: QuickActionId, run: () => void | Promise<void>) => {
      // SPT-216 — dismiss any active keyboard (e.g. the GlobalSearchBar
      // that sits in the same header) before navigating. Without this,
      // tapping a quick-action card while the search field has focus
      // carried the keyboard onto the destination screen — so the user
      // landed on EICRSectionHub or wherever with the keyboard still up
      // and no input to type into.
      Keyboard.dismiss();
      // Bump first so a crash inside `run` still counts the user's
      // intent. Re-read + state-update happens synchronously before
      // navigation so the re-order is committed before Home loses
      // focus (the fire-and-forget version raced the navigation and
      // sometimes the new state arrived too late to be visible on
      // return).
      await bumpActionUsage(id);
      const next = await readActionUsage();
      setActionUsage(next);
      await run();
    },
    [],
  );

  const handleLiveSession = async () => {
    const ok = await requestCameraAndMic();
    if (ok) navigation.navigate('LiveSession');
  };

  const handleNewInvoice = async () => {
    if (!user?.id) {
      Alert.alert('Sign in required', 'Sign in to create an invoice.');
      return;
    }
    const blankQuote: Quote = {
      customer_name: '',
      job_summary: '',
      line_items: [],
      total_estimate_low: 0,
      total_estimate_high: 0,
      notes: '',
      urgency: '',
      timestamp: new Date().toISOString(),
    };
    const job: Job = {
      id: generateUUID(),
      conversation: [],
      quote: blankQuote,
      equipment: [],
      paymentStatus: 'unpaid',
      createdAt: Date.now(),
      source: 'manual',
      quoteStage: 'final',
      invoiceStatus: 'none',
    };
    const ok = await saveJob(job, user.id);
    if (!ok) {
      Alert.alert('Could not start invoice', 'Please try again.');
      return;
    }
    // SPT-239 — `initial: false` mirrors handleNewCertificate below and
    // FloatingTabBar's New Invoice action: forces the Jobs inner stack
    // to be [JobsList, OfficialQuote] instead of [OfficialQuote] alone.
    // Without it the pageSheet slide-up is killed AND the floating tab
    // pill stays stuck-hidden when the user later returns to the Jobs
    // tab, because focusedLeaf never gets back to JobsList.
    navigation.navigate('Jobs', { screen: 'OfficialQuote', initial: false, params: { job } });
  };

  const handleNewCertificate = (type: 'eicr' | 'eic' | 'meiwc') => {
    // SPT-245 - route via the `NewCertificate` pageSheet registration
    // (see App.tsx EICRStackNavigator) instead of `EICRSectionHub`.
    // Two reasons:
    //   1. Animation: NewCertificate is a pageSheet, so it slides up;
    //      EICRSectionHub is a regular push (slide from right) and
    //      gives the wrong "new" feel.
    //   2. Stack hygiene: `initial: false` forces the Certs inner
    //      stack to look like [EICRList, NewCertificate]. Without it,
    //      if the user previously edited a cert (leaving EICRSectionHub
    //      on the stack), the new sheet would push on top of that
    //      stale cert and dismissing would reveal it - the SPT-245
    //      bug. Matches the FloatingTabBar +Create pattern exactly.
    navigation.navigate('Certs', {
      screen: 'NewCertificate',
      initial: false,
      params: { certificateType: type },
    } as never);
  };

  const handlePassLead = () => {
    navigation.navigate('Network');
  };

  const handleViewPayouts = () => {
    navigation.navigate('Settings', { screen: 'Payouts' });
  };

  const handleTrainAI = () => {
    navigation.navigate('Settings', { screen: 'TrainAI' });
  };

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
    });

  return (
    <ScreenContainer scroll={false} padded={false} edges={[]}>
      {/* SPT-206 v3 — Home no longer surfaces "Good morning, Rafael";
          the greeting was decorative. Replaced with the same inline
          search bar Jobs / Certs use. The bar is intended as a
          natural-language launcher (e.g. "open Adam Lintly's job and
          set email to x@x.com") — wired to the UI here; the AI
          intent-routing backend ships separately.
          v3 also: header is now a floating BlurView overlay above the
          scroll content (iOS nav-bar style) so content scrolls behind
          it with a frosted-glass softening. ScrollView gets a
          paddingTop that accounts for the header height + safe area. */}
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + HEADER_HEIGHT }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.text.tertiary}
          />
        }
        {...hideOnScroll}
      >
        <View style={styles.tilesRow}>
          <View style={[styles.tile, styles.tileLeft]}>
            <Text style={styles.tileLabel}>MONEY IN TODAY</Text>
            <Text style={[styles.tileValue, styles.tileValueMoney]}>
              {formatGBP(stats.moneyInToday)}
            </Text>
          </View>
          <View style={[styles.tile, styles.tileRight]}>
            <Text style={styles.tileLabel}>AWAITING PAYMENT</Text>
            <Text style={styles.tileValue}>{stats.pendingInvoices}</Text>
          </View>
        </View>

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>RECENT LEADS</Text>
          {jobs.length > 0 && (
            <TouchableOpacity
              onPress={() => navigation.navigate('Jobs', { screen: 'JobsList' })}
              activeOpacity={0.7}
            >
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          )}
        </View>

        {recentLeads.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>No leads yet</Text>
          </View>
        ) : (
          <View style={styles.leadsCard}>
            {recentLeads.map((job, index) => {
              const name = job.quote.customer_name || 'No name';
              const initials = name
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() ?? '')
                .join('') || '?';
              return (
                <ListRow
                  key={job.id}
                  title={name}
                  subtitle={job.quote.customer_address || 'No address'}
                  avatarInitials={initials}
                  avatarStatus={paymentStatusToAvatarStatus(job.paymentStatus)}
                  rightLabel={formatGBP(
                    job.officialQuote?.total_estimate_high ?? job.quote.total_estimate_high ?? 0,
                  )}
                  rightSublabel={formatDate(job.createdAt)}
                  onPress={() =>
                    // SPT-239 — `initial: false` so the Jobs inner stack
                    // becomes [JobsList, JobDetail]. Without it, swipe-back
                    // from JobDetail has nowhere to go inside the Jobs tab,
                    // and the floating tab pill stays stuck-hidden when
                    // the user later returns to Jobs because focusedLeaf
                    // never resolves back to JobsList.
                    navigation.navigate('Jobs', {
                      screen: 'JobDetail',
                      initial: false,
                      params: { job },
                    })
                  }
                  separator={index < recentLeads.length - 1}
                />
              );
            })}
          </View>
        )}

        <Text style={styles.sectionLabel}>QUICK ACTIONS</Text>

        {(() => {
          const handlerFor = (id: QuickActionId): (() => void) => {
            switch (id) {
              case 'new_invoice':
                return () => trackAndRun('new_invoice', handleNewInvoice);
              case 'live_session':
                return () => trackAndRun('live_session', handleLiveSession);
              case 'pass_lead':
                return () => trackAndRun('pass_lead', handlePassLead);
              case 'view_payouts':
                return () => trackAndRun('view_payouts', handleViewPayouts);
              case 'train_ai':
                return () => trackAndRun('train_ai', handleTrainAI);
              case 'new_certificate':
                return () => {}; // handled via MenuView wrapper
            }
          };

          // SPT-220 - Apple-Health-style card. Icon removed. Layout:
          //   [ Title             chevron ]
          //   [                            ]
          //   [ METRIC LABEL               ]
          //   [ Metric value               ]
          // All five actions render as uniform tiles in a 2-per-row
          // grid; the most-tapped action just lands in the top-left
          // slot (no separate hero variant).
          const resolveConfig = (id: QuickActionId): QuickActionConfig => {
            const base = ACTION_CONFIG[id];
            if (id === 'new_invoice') {
              return { ...base, metricValue: String(stats.draftCount) };
            }
            if (id === 'view_payouts') {
              return { ...base, metricValue: formatGBP(stats.moneyInToday) };
            }
            if (id === 'pass_lead') {
              return { ...base, metricValue: formatGBP(referralEarnings) };
            }
            // SPT-220 - train_ai + live_session show title + chevron
            // only (no metric block). Their base config has empty
            // metricLabel + metricValue and we let it pass through.
            return base;
          };

          const renderCardBody = (id: QuickActionId) => {
            const config = resolveConfig(id);
            return (
              <>
                <View style={styles.actionTileHeader}>
                  <Text style={styles.actionTitle} numberOfLines={1}>
                    {config.title}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={colors.text.tertiary}
                  />
                </View>
                {(config.metricLabel !== '' || config.metricValue !== '') && (
                  <View style={styles.actionMetricBlock}>
                    {config.metricLabel !== '' && (
                      <Text style={styles.actionMetricLabel} numberOfLines={1}>
                        {config.metricLabel}
                      </Text>
                    )}
                    {config.metricValue !== '' && (
                      <Text
                        style={[
                          styles.actionMetricValue,
                          config.metricIsStat && styles.actionMetricValueStat,
                        ]}
                        numberOfLines={1}
                      >
                        {config.metricValue}
                      </Text>
                    )}
                  </View>
                )}
                {/* SPT-220 follow-up - decorative bottom-right icon. Large
                    + subtle blue so the eye reads it as illustration, not
                    as an interactive affordance. The card surface itself
                    is what's tappable (matches the Apple Health "Rest"
                    card cloud pattern). */}
                <View style={styles.actionTileDecor} pointerEvents="none">
                  <Ionicons
                    name={config.icon}
                    size={44}
                    color="rgba(0, 122, 255, 0.22)"
                  />
                </View>
              </>
            );
          };

          const renderCard = (id: QuickActionId) => {
            if (id === 'new_certificate') {
              // SPT-216 — see FloatingTabBar comment. MenuView's native
              // UIMenu opens outside RN's responder chain, so the
              // GlobalSearchBar's keyboard would carry over.
              // onStartShouldSetResponder returns false so the gesture
              // continues into MenuView.
              return (
                <View
                  key={id}
                  style={styles.actionTileWrap}
                  onStartShouldSetResponder={() => {
                    Keyboard.dismiss();
                    return false;
                  }}
                >
                  <MenuView
                    style={styles.actionTileWrap}
                    title="New Certificate"
                    onPressAction={({ nativeEvent }) =>
                      trackAndRun('new_certificate', () =>
                        handleNewCertificate(nativeEvent.event as 'eicr' | 'eic' | 'meiwc'),
                      )
                    }
                    shouldOpenOnLongPress={false}
                    actions={[
                      { id: 'eicr', title: 'EICR' },
                      { id: 'eic', title: 'EIC' },
                      { id: 'meiwc', title: 'MEIWC' },
                    ]}
                  >
                    <TouchableOpacity style={[styles.actionTileWrap, styles.actionTile]} activeOpacity={0.85}>
                      {renderCardBody(id)}
                    </TouchableOpacity>
                  </MenuView>
                </View>
              );
            }
            return (
              <TouchableOpacity
                key={id}
                style={[styles.actionTileWrap, styles.actionTile]}
                activeOpacity={0.85}
                onPress={handlerFor(id)}
              >
                {renderCardBody(id)}
              </TouchableOpacity>
            );
          };

          if (topActions.length === 0) return null;
          // 2-per-row grid. Last odd tile sits alone on its row,
          // left-aligned, with a spacer to balance the row width.
          const pairs: QuickActionId[][] = [];
          for (let i = 0; i < topActions.length; i += 2) {
            pairs.push(topActions.slice(i, i + 2));
          }
          return (
            <>
              {pairs.map((pair, idx) => (
                <View key={`row-${idx}`} style={styles.actionRow}>
                  {pair.map((id) => renderCard(id))}
                  {pair.length === 1 && <View style={styles.actionTileWrap} />}
                </View>
              ))}
            </>
          );
        })()}
      </ScrollView>

      {/* Floating BlurView header overlay (iOS nav-bar style).
          SPT-300 — replaced the inline GlobalSearchBar with a tighter
          avatar + search-icon row. Tapping the icon opens
          GlobalSearchOverlay (a blurred modal with a floating card)
          instead of expanding an inline dropdown. */}
      <View style={[styles.headerOverlay, { paddingTop: insets.top }]}>
        <BlurView
          intensity={50}
          tint={colors.bg.screen === '#FFFFFF' || colors.bg.screen === '#F7F8FA' ? 'systemChromeMaterialLight' : 'systemChromeMaterialDark'}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.headerRow}>
          <ProfileAvatarButton />
          <View style={{ flex: 1 }} />
          <TouchableOpacity
            onPress={() => setSearchOpen(true)}
            hitSlop={8}
            style={styles.headerSearchBtn}
            accessibilityLabel="Search"
          >
            <Ionicons name="search" size={18} color={colors.text.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <GlobalSearchOverlay
        visible={searchOpen}
        onDismiss={() => setSearchOpen(false)}
        onSelectLead={(job) =>
          (navigation as any).navigate('Jobs', { screen: 'JobDetail', params: { job } })
        }
        onSelectCert={(cert) =>
          (navigation as any).navigate('Certs', {
            screen: 'EICRSectionHub',
            params: { certificate: cert, certificateType: cert.certificateType ?? 'eicr' },
          })
        }
      />
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    // SPT-300 — tighter header row to replace the inline search bar.
    // ProfileAvatarButton on the left, search icon on the right.
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: layout.screenPadding,
      paddingVertical: spacing.sm,
    },
    headerSearchBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.bg.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // SPT-206 v3 — floating BlurView overlay sitting above the scroll
    // content. Position absolute so content scrolls behind it. The
    // BlurView fills the entire overlay (StyleSheet.absoluteFill).
    headerOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      paddingHorizontal: layout.screenPadding,
      paddingBottom: spacing.sm,
      zIndex: 10,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    // SPT-206 v3 — search bar matches JobsList / EICRList pattern.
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
    scrollContent: {
      paddingHorizontal: layout.screenPadding,
      paddingBottom: layout.tabBarHeight + spacing.xxxl,
    },
    tilesRow: {
      flexDirection: 'row',
      gap: spacing.md,
      // SPT-210 — pull Recent Leads up; was spacing.xl (24).
      marginBottom: spacing.md,
    },
    tile: {
      flex: 1,
      backgroundColor: colors.bg.card,
      borderRadius: radii.lg,
      padding: spacing.lg,
      ...shadows.sm,
    },
    tileLeft: {},
    tileRight: {},
    tileLabel: {
      ...typography.overline,
      color: colors.text.tertiary,
      marginBottom: spacing.sm,
    },
    tileValue: {
      ...typography.h2,
      color: colors.text.primary,
    },
    tileValueMoney: {
      color: colors.statusText.success,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
    },
    sectionLabel: {
      ...typography.overline,
      color: colors.text.tertiary,
      marginBottom: spacing.sm,
      // SPT-210 — was spacing.md (12), removed so Recent Leads sits
      // tight against the stat tiles above.
      marginTop: 0,
    },
    seeAll: {
      ...typography.caption,
      color: colors.payment,
      marginTop: spacing.md,
    },
    leadsCard: {
      backgroundColor: colors.bg.card,
      borderRadius: radii.lg,
      ...shadows.sm,
      marginBottom: spacing.lg,
      overflow: 'hidden',
    },
    emptyWrap: {
      paddingVertical: spacing.md,
      alignItems: 'center',
    },
    emptyTitle: {
      ...typography.h3,
      color: colors.text.secondary,
    },
    // 2-column grid row. justifyContent:space-between distributes any
    // leftover space between the two tiles so the gap is always at the
    // exact row centre, even if our computed tile width is fractionally
    // off the actual scrollContent width (which produced a gap that
    // visibly leaned right when using fixed `gap: spacing.md`).
    actionRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    // Explicit width (not flex:1) so each tile slot matches the
    // computed QUICK_ACTION_TILE_WIDTH exactly. flex:1 produced subtle
    // mismatches when MenuView's native iOS view sized itself
    // independently of its RN parent.
    actionTileWrap: {
      width: QUICK_ACTION_TILE_WIDTH,
    },
    // Fixed height so all tiles are pixel-equal regardless of glyph
    // metrics. justifyContent:space-between pins the header row to the
    // top and the metric block to the bottom. overflow:hidden clips
    // the decorative bottom-right icon to the rounded corner.
    actionTile: {
      width: QUICK_ACTION_TILE_WIDTH,
      height: QUICK_ACTION_TILE_HEIGHT,
      backgroundColor: colors.bg.card,
      borderRadius: radii.lg,
      padding: spacing.lg,
      justifyContent: 'space-between',
      overflow: 'hidden',
      ...shadows.sm,
    },
    // SPT-220 follow-up - decorative bottom-right icon. Positioned so
    // ~25% of the glyph extends past the card's bottom edge (slightly
    // clipped by overflow:hidden on the tile) for the Apple-Health
    // illustration feel. pointerEvents:none on the wrapping View so
    // taps still hit the tile. 44pt size (was 56) leaves enough room
    // for longer metric values like "EICR, EIC, MEIWC" without colliding.
    actionTileDecor: {
      position: 'absolute',
      right: -8,
      bottom: -8,
    },
    // SPT-220 - top row: title left, chevron right. Apple Health style.
    actionTileHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    actionMetricBlock: {
      gap: 2,
    },
    // SPT-220 - small caps overline, like "ACTIVE TIME" in Apple Health.
    actionMetricLabel: {
      ...typography.caption,
      color: colors.text.tertiary,
      letterSpacing: 0.6,
      fontFamily: 'System',
      fontWeight: '600',
      fontSize: 11,
    },
    // SPT-220 follow-up - Apple-Health "ACTIVE TIME / 0 min" visual
    // rhythm. Big bold value text below the small caps label.
    // Money/earnings cards (metricIsStat: true) get the deeper success
    // green; non-money figures (DRAFTS) stay primary text colour.
    actionMetricValue: {
      fontFamily: 'System',
      fontSize: 26,
      lineHeight: 30,
      fontWeight: '700',
      color: colors.text.primary,
    },
    actionMetricValueStat: {
      color: colors.statusText.success,
    },
    // SPT-220 - Quick Action titles deliberately deviate from the
    // app-wide Inter rule (Design.md §13). SF Pro Regular at the same
    // point size feels like native iOS chrome instead of branded
    // headline text. Scoped exception only.
    actionTitle: {
      ...typography.label,
      fontFamily: 'System',
      fontWeight: '600',
      color: colors.text.primary,
      letterSpacing: -0.2,
      flex: 1,
    },
  });
