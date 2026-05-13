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
import { ScreenContainer, ListRow, EmptyState, GlobalSearchBar } from '../components/ui';
import { paymentStatusToAvatarStatus } from '../components/ui/ListRow';
import { useGlobalSearchSources } from '../hooks/useGlobalSearchSources';
import { activateSearchResult } from '../lib/global-search-actions';
import { useAuth } from '../contexts/AuthContext';
import { loadJobs, saveJob } from '../lib/storage';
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
const QUICK_ACTION_TILE_HEIGHT = 110;

// SPT-204 — Quick actions ordered by what the electrician actually
// uses, not a fixed list of three. We track tap counts in
// AsyncStorage; the top 3 actions surface on Home. Pool is small
// (5 candidates) so a one-tap difference is enough to re-order;
// over time a user's most-used three rise to the top, while
// under-used actions drop into "More" (deferred — not needed yet).
type QuickActionId =
  | 'new_invoice'
  | 'new_certificate'
  | 'live_session'
  | 'pass_lead'
  | 'view_earnings';

const QUICK_ACTION_USAGE_KEY = 'quick_action_usage_v1';

// Default order shown to new users — matches the pre-SPT-204
// hard-coded list so first-launch behaviour is unchanged.
const QUICK_ACTION_DEFAULT_ORDER: QuickActionId[] = [
  'new_invoice',
  'new_certificate',
  'live_session',
  'pass_lead',
  'view_earnings',
];

const ACTION_CONFIG: Record<
  QuickActionId,
  { icon: keyof typeof Ionicons.glyphMap; title: string; desc: string }
> = {
  new_invoice: { icon: 'receipt', title: 'New Invoice', desc: 'Bill a customer' },
  new_certificate: { icon: 'document-text', title: 'New Certificate', desc: 'EICR, EIC, or MEIWC' },
  live_session: { icon: 'videocam', title: 'Live AI Session', desc: 'Camera + AI breakdown' },
  pass_lead: { icon: 'share-social', title: 'Pass a Lead', desc: 'Earn 10% when they get paid' },
  view_earnings: { icon: 'cash', title: 'View Earnings', desc: 'Paid jobs, fees, payouts' },
};

async function readActionUsage(): Promise<Partial<Record<QuickActionId, number>>> {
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
    current[id] = (current[id] ?? 0) + 1;
    await AsyncStorage.setItem(QUICK_ACTION_USAGE_KEY, JSON.stringify(current));
  } catch {
    /* best-effort */
  }
}

function rankedQuickActions(
  usage: Partial<Record<QuickActionId, number>>,
): QuickActionId[] {
  // Stable ordering: usage desc, then ties resolved by the default-order
  // index so the UI never reshuffles ties between renders. We render
  // all candidates rather than top-N — hiding rarely-used actions
  // would create a chicken-and-egg where the user can never reach
  // them to bump their usage in the first place. Letting the list
  // re-order by tap count is the actual SPT-204 ask.
  const indexOf = (id: QuickActionId) => QUICK_ACTION_DEFAULT_ORDER.indexOf(id);
  return [...QUICK_ACTION_DEFAULT_ORDER].sort((a, b) => {
    const ua = usage[a] ?? 0;
    const ub = usage[b] ?? 0;
    if (ua !== ub) return ub - ua;
    return indexOf(a) - indexOf(b);
  });
}

export default function HomeScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { user, electrician } = useAuth();
  const searchSources = useGlobalSearchSources();
  const hideOnScroll = useScrollToHideTabBar();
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
    return { moneyInToday, pendingInvoices };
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
  const [actionUsage, setActionUsage] = useState<Partial<Record<QuickActionId, number>>>({});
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
      // intent; then re-read usage so the next render reorders.
      await bumpActionUsage(id);
      readActionUsage().then(setActionUsage);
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
    navigation.navigate('Jobs', { screen: 'OfficialQuote', params: { job } });
  };

  const handleNewCertificate = (type: 'eicr' | 'eic' | 'meiwc') => {
    navigation.navigate('Certs', {
      screen: 'EICRSectionHub',
      params: { certificateType: type },
    });
  };

  const handlePassLead = () => {
    navigation.navigate('Network');
  };

  const handleViewEarnings = () => {
    navigation.navigate('Settings', { screen: 'Earnings' });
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
                    navigation.navigate('Jobs', { screen: 'JobDetail', params: { job } })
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
              case 'view_earnings':
                return () => trackAndRun('view_earnings', handleViewEarnings);
              case 'new_certificate':
                return () => {}; // handled via MenuView wrapper
            }
          };

          const renderCardBody = (id: QuickActionId, variant: 'hero' | 'tile') => {
            const config = ACTION_CONFIG[id];
            // SPT-225 - icons used to read as heavy, stamped, templated.
            // Lighter weight: smaller glyph (24 -> 20 on tiles, 30 -> 22
            // on the hero) and secondary text colour (grey instead of
            // primary onyx). The card surface stays the affordance.
            const iconSize = variant === 'hero' ? 22 : 20;
            if (variant === 'tile') {
              // Tiles are icon + title only — descs were wrapping
              // unevenly between cards (1 line vs 2) and breaking row
              // height parity. Hero keeps its desc since it has room.
              // Icon sits in a fixed-height/width box so glyphs that
              // don't fill their nominal bounding box (e.g. cash) don't
              // shift the title up or down.
              return (
                <>
                  <View style={styles.actionTileIcon}>
                    <Ionicons name={config.icon} size={iconSize} color={colors.text.secondary} />
                  </View>
                  <Text
                    style={[styles.actionTileTitle, styles.actionTileText]}
                    numberOfLines={1}
                  >
                    {config.title}
                  </Text>
                </>
              );
            }
            return (
              <>
                <Ionicons name={config.icon} size={iconSize} color={colors.text.secondary} />
                <View style={styles.actionHeroText}>
                  <Text style={styles.actionTitle} numberOfLines={1}>
                    {config.title}
                  </Text>
                  <Text style={styles.actionDesc} numberOfLines={2}>
                    {config.desc}
                  </Text>
                </View>
              </>
            );
          };

          const renderCard = (id: QuickActionId, variant: 'hero' | 'tile') => {
            const cardStyle = variant === 'hero' ? styles.actionHero : styles.actionTile;
            if (id === 'new_certificate') {
              // SPT-216 — see FloatingTabBar comment. MenuView's native
              // UIMenu opens outside RN's responder chain, so the
              // GlobalSearchBar's keyboard would carry over.
              // onStartShouldSetResponder returns false so the gesture
              // continues into MenuView.
              const stretchTile = variant === 'tile' ? styles.actionTileWrap : undefined;
              return (
                <View
                  key={id}
                  style={stretchTile}
                  onStartShouldSetResponder={() => {
                    Keyboard.dismiss();
                    return false;
                  }}
                >
                  <MenuView
                    style={stretchTile}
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
                    <TouchableOpacity style={[stretchTile, cardStyle]} activeOpacity={0.85}>
                      {renderCardBody(id, variant)}
                    </TouchableOpacity>
                  </MenuView>
                </View>
              );
            }
            return (
              <TouchableOpacity
                key={id}
                style={[variant === 'tile' && styles.actionTileWrap, cardStyle]}
                activeOpacity={0.85}
                onPress={handlerFor(id)}
              >
                {renderCardBody(id, variant)}
              </TouchableOpacity>
            );
          };

          if (topActions.length === 0) return null;
          const [heroId, ...tileIds] = topActions;
          const pairs: QuickActionId[][] = [];
          for (let i = 0; i < tileIds.length; i += 2) {
            pairs.push(tileIds.slice(i, i + 2));
          }
          return (
            <>
              {renderCard(heroId, 'hero')}
              {pairs.map((pair, idx) => (
                <View key={`row-${idx}`} style={styles.actionRow}>
                  {pair.map((id) => renderCard(id, 'tile'))}
                  {pair.length === 1 && <View style={styles.actionTileWrap} />}
                </View>
              ))}
            </>
          );
        })()}
      </ScrollView>

      {/* Floating BlurView header overlay (iOS nav-bar style). */}
      <View style={[styles.headerOverlay, { paddingTop: insets.top }]}>
        <BlurView
          intensity={50}
          tint={colors.bg.screen === '#FFFFFF' || colors.bg.screen === '#F7F8FA' ? 'systemChromeMaterialLight' : 'systemChromeMaterialDark'}
          style={StyleSheet.absoluteFill}
        />
        <GlobalSearchBar
          sources={searchSources}
          onActivateResult={(r) =>
            activateSearchResult(r, { navigation, userId: user?.id })
          }
        />
      </View>
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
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
    // Hero card — full-width, horizontal layout (icon + text). Used for
    // the most-tapped action (topActions[0]). Naked icon + no chevron;
    // the card surface itself is the affordance.
    actionHero: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.bg.card,
      borderRadius: radii.lg,
      padding: spacing.lg,
      ...shadows.sm,
      marginBottom: spacing.md,
    },
    actionHeroText: {
      flex: 1,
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
    // Fixed height so all four tiles are pixel-equal regardless of
    // glyph metrics. Without this the row stretches to the tallest
    // child, but the icon vertical baseline drifts between glyphs
    // (cash sits lower than receipt etc.), making the cards LOOK
    // unequal even when they're not.
    actionTile: {
      width: QUICK_ACTION_TILE_WIDTH,
      height: QUICK_ACTION_TILE_HEIGHT,
      backgroundColor: colors.bg.card,
      borderRadius: radii.lg,
      padding: spacing.lg,
      ...shadows.sm,
    },
    // Fixed-height icon box so every Ionicon, regardless of its glyph
    // visual height, occupies the same vertical slot. Anchors the
    // title at a consistent baseline across all tiles. SPT-225 reduced
    // the box height from 26 to 22 alongside the smaller icon glyph.
    actionTileIcon: {
      height: 22,
      justifyContent: 'center',
    },
    actionTileText: {
      marginTop: spacing.md,
    },
    // SPT-220 - Quick Action titles deliberately deviate from the
    // app-wide Inter rule (Design.md §13). Two changes vs the rest of
    // the app:
    //   1. Weight dropped from semibold to regular so they read as
    //      normal interface text, not branded headlines.
    //   2. Family switched from Inter to the iOS system font (SF Pro)
    //      so the cards feel native and untemplated.
    // Scoped exception only - other surfaces stay on Inter.
    actionTitle: {
      ...typography.h3,
      fontFamily: 'System',
      fontWeight: '400',
      color: colors.text.primary,
    },
    // Tile titles use a slightly tighter size than hero so "New
    // Certificate" / "Live AI Session" fit on a single line at half
    // screen width. numberOfLines={1} on the <Text> guards the rest.
    actionTileTitle: {
      ...typography.label,
      fontFamily: 'System',
      fontWeight: '400',
      color: colors.text.primary,
      letterSpacing: -0.2,
    },
    actionDesc: {
      ...typography.caption,
      color: colors.text.tertiary,
      marginTop: 2,
    },
  });
