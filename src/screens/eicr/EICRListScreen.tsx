import React, { useState, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  TextInput,
  Keyboard,
} from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { ScreenContainer, ScreenHeader, EmptyState, ListRow, GlobalSearchBar } from '../../components/ui';
import type { AvatarStatus } from '../../components/ui/ListRow';
import { MenuView } from '@react-native-menu/menu';
import { useGlobalSearchSources } from '../../hooks/useGlobalSearchSources';
import { activateSearchResult } from '../../lib/global-search-actions';
import { EICRCertificate } from '../../types/eicr';
import { CERTIFICATE_TYPE_INFO } from '../../types/certificate';
import { loadEICRCertificates, deleteEICRCertificate } from '../../lib/eicr-storage';
import { useAuth } from '../../contexts/AuthContext';
import { getSubscriptionStatus, hasFeatureAccess, getFeatureUpgradeInfo } from '../../lib/subscription';
import { useScrollToHideTabBar } from '../../hooks/useScrollToHideTabBar';

// SPT-183 — factories take the live palette so the badges follow the
// active light/dark theme instead of being frozen to light at module init.
const buildConditionColors = (
  colors: ReturnType<typeof useColors>,
): Record<string, { bg: string; text: string; label: string }> => ({
  satisfactory: { bg: colors.statusBg.success, text: colors.status.success, label: 'Satisfactory' },
  unsatisfactory: { bg: colors.statusBg.error, text: colors.status.error, label: 'Unsatisfactory' },
});

const buildStatusColors = (
  colors: ReturnType<typeof useColors>,
): Record<string, { bg: string; text: string; label: string }> => ({
  in_progress: { bg: colors.statusBg.warning, text: colors.status.warning, label: 'In Progress' },
  completed: { bg: colors.statusBg.success, text: colors.status.success, label: 'Completed' },
});

const TAB_ALL = 'All';
const TAB_EICR = 'EICR';
const TAB_EIC = 'EIC';
const TAB_MEIWC = 'MEIWC';
const TABS = [TAB_ALL, TAB_EICR, TAB_EIC, TAB_MEIWC];

// SPT-206 v3 — single-row header height (avatar + search + overflow
// menu). Filter selection moved into the overflow menu, so the
// dedicated TabFilter row is gone — height matches the other tab
// roots (52). Empty-state collapses to just the avatar+title row.
const HEADER_HEIGHT = 52;
const HEADER_HEIGHT_EMPTY = 52;

export default function EICRListScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const hideOnScroll = useScrollToHideTabBar();
  const [certificates, setCertificates] = useState<EICRCertificate[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState(TAB_ALL);
  const searchSources = useGlobalSearchSources();

  // Persist deleted IDs for the session — prevents reappearance on tab switch
  const deletedIdsRef = useRef<Set<string>>(new Set());

  const fetchCertificates = useCallback(async () => {
    if (!user?.id) return;
    const loaded = await loadEICRCertificates(user.id);
    const deleted = deletedIdsRef.current;
    if (deleted.size > 0) {
      setCertificates(loaded.filter((c) => !deleted.has(c.id)));
    } else {
      setCertificates(loaded);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      fetchCertificates();
    }, [fetchCertificates]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchCertificates();
    setRefreshing(false);
  };

  const swipeableRefs = useRef<Map<string, Swipeable>>(new Map());

  const handleDelete = (cert: EICRCertificate) => {
    Alert.alert(
      'Delete EICR',
      `Are you sure you want to delete the EICR for ${cert.installationAddress || 'this address'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            deletedIdsRef.current.add(cert.id);
            setCertificates((prev) => prev.filter((c) => c.id !== cert.id));
            swipeableRefs.current.get(cert.id)?.close();
            const success = await deleteEICRCertificate(cert.id, user?.id);
            if (!success) {
              // Server delete failed — remove from deleted set and refetch
              deletedIdsRef.current.delete(cert.id);
              fetchCertificates();
            }
          },
        },
      ],
    );
  };

  const renderRightActions = (cert: EICRCertificate) => {
    return (
      <View style={styles.swipeActions}>
        <TouchableOpacity
          style={styles.deleteAction}
          onPress={() => handleDelete(cert)}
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

  const filteredCertificates = useMemo(() => {
    // SPT-206 v3 — in-list search-string filter removed. The
    // GlobalSearchBar at the top now navigates straight to the
    // matching cert. Only the type-tab (All/EICR/EIC/MEIWC) reduces
    // the list itself.
    let result = certificates;
    if (activeTab === TAB_EICR) result = result.filter((c) => (c.certificateType ?? 'eicr') === 'eicr');
    else if (activeTab === TAB_EIC) result = result.filter((c) => c.certificateType === 'eic');
    else if (activeTab === TAB_MEIWC) result = result.filter((c) => c.certificateType === 'meiwc');
    return result;
  }, [certificates, activeTab]);

  const getStatusColor = (status: string): string => {
    if (status === 'in_progress') return colors.status.warning;
    if (status === 'completed') return colors.status.success;
    return colors.border.default;
  };

  // SPT-183 — rebuild palette-driven label maps when theme flips.
  const statusColors = buildStatusColors(colors);
  const conditionColors = buildConditionColors(colors);

  const renderCertificate = ({ item, index }: { item: EICRCertificate; index: number }) => {
    const status = statusColors[item.status] || statusColors.in_progress;
    const certType = CERTIFICATE_TYPE_INFO[item.certificateType ?? 'eicr'];

    // SPT-221 — match JobsList row treatment: avatarInitials drawn
    // from the client name (same as JobsList builds from quote
    // customer_name). The old left-edge statusColor bar is dropped
    // — the cert-status badge on the right already carries the
    // state signal, the bar duplicated it.
    // SPT-250 polish — avatarStatus IS now used, mapping cert
    // statuses onto the existing avatar shape vocabulary so the
    // overlay reads as a real status signal instead of the generic
    // forward-arrow fallback. Completed = green circle (matches
    // "paid"/done), in_progress = orange ring (matches "pending").
    const certAvatarStatus: AvatarStatus =
      item.status === 'completed' ? 'paid'
      : item.status === 'in_progress' ? 'pending'
      : 'none';
    const name = item.clientName || 'No name';
    const initials =
      name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('') || '?';

    return (
      <Swipeable
        ref={(ref: Swipeable | null) => {
          if (ref) swipeableRefs.current.set(item.id, ref);
        }}
        renderRightActions={() => renderRightActions(item)}
        overshootRight={false}
      >
        <ListRow
          title={name}
          subtitle={item.installationAddress || item.clientAddress || 'No address'}
          rightLabel={certType.shortLabel}
          rightSublabel={formatDate(item.createdAt)}
          avatarInitials={initials}
          avatarStatus={certAvatarStatus}
          badge={
            <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
              <Text style={[styles.statusBadgeText, { color: status.text }]}>
                {status.label}
              </Text>
            </View>
          }
          onPress={() => navigation.navigate('EICRSectionHub', { certificate: item, certificateType: item.certificateType ?? 'eicr' })}
          separator={true}
        />
      </Swipeable>
    );
  };

  const headerHeightForState = certificates.length === 0 ? HEADER_HEIGHT_EMPTY : HEADER_HEIGHT;

  return (
    <ScreenContainer scroll={false} padded={false} edges={[]}>
      {certificates.length === 0 ? (
        <View style={[styles.emptyWrapper, { paddingTop: insets.top + headerHeightForState }]}>
          <EmptyState
            icon="document-text-outline"
            title="No Certificates Yet"
            message="Voice-fill an EICR, EIC, or MEIWC. Export to BS 7671 PDF."
          />
        </View>
      ) : (
        <FlatList
          data={filteredCertificates}
          keyExtractor={(item) => item.id}
          renderItem={renderCertificate}
          contentContainerStyle={[styles.listContent, { paddingTop: insets.top + headerHeightForState }]}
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

      {/* SPT-206 v3 — Floating BlurView header overlay (iOS nav-bar style).
          Avatar + search bar + overflow menu inline (matches Jobs).
          Filter (All / EICR / EIC / MEIWC) moved into the overflow
          menu; selecting anything other than "All" lights a small red
          dot on the menu button. Empty state collapses to just the
          avatar+title row. */}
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
          rightSlot={
            certificates.length > 0 ? (
              // SPT-216 — see FloatingTabBar. Dismiss keyboard before
              // the native UIMenu opens (it bypasses RN's responder
              // chain so RN can't auto-dismiss).
              <View
                onStartShouldSetResponder={() => {
                  Keyboard.dismiss();
                  return false;
                }}
              >
                <MenuView
                  title="Certificate type"
                  onPressAction={({ nativeEvent }) => setActiveTab(nativeEvent.event)}
                  shouldOpenOnLongPress={false}
                  actions={TABS.map((t) => ({
                    id: t,
                    title: t,
                    state: activeTab === t ? ('on' as const) : ('off' as const),
                  }))}
                >
                  <TouchableOpacity style={styles.headerMenuBtn} activeOpacity={0.6}>
                    <Ionicons name="options-outline" size={18} color={colors.text.primary} />
                    {activeTab !== TAB_ALL && <View style={styles.menuBtnBadge} />}
                  </TouchableOpacity>
                </MenuView>
              </View>
            ) : undefined
          }
        />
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
    paddingBottom: spacing.sm,
    zIndex: 10,
  },
  // SPT-206 v3 follow — overflow menu button on the right (matches
  // JobsList exactly so the two tabs share the same visual language).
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
  emptyWrapper: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
  },
  listTitle: {
    ...typography.h2,
    color: colors.text.primary,
    flex: 1,
  },
  // SPT-206 v2 — search bar inline with avatar (matches JobsListScreen).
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
  listContent: {
    paddingBottom: 120,
  },
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  statusBadgeText: {
    ...typography.overline,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  swipeActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginLeft: spacing.sm,
  },
  deleteAction: {
    backgroundColor: colors.status.error,
    justifyContent: 'center',
    alignItems: 'center',
    width: 76,
    borderRadius: radii.xs,
  },
  swipeActionText: {
    color: colors.white,
    ...typography.overline,
    fontSize: 10,
    marginTop: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  comingSoonBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.statusBg.warning,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  comingSoonText: {
    ...typography.caption,
    color: colors.text.secondary,
    flex: 1,
    lineHeight: 18,
  },
});
