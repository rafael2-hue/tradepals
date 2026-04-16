import React, { useState, useCallback, useRef, useMemo } from 'react';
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
import { colors } from '../../constants/colors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { ScreenContainer, ScreenHeader, EmptyState, TabFilter, ListRow, ProfileAvatarButton } from '../../components/ui';
import { EICRCertificate, CertificateType } from '../../types/eicr';
import { CERTIFICATE_TYPE_INFO } from '../../types/certificate';
import { loadEICRCertificates, deleteEICRCertificate } from '../../lib/eicr-storage';
import { useAuth } from '../../contexts/AuthContext';
import { getSubscriptionStatus, hasFeatureAccess, getFeatureUpgradeInfo } from '../../lib/subscription';

const conditionColors: Record<string, { bg: string; text: string; label: string }> = {
  satisfactory: { bg: colors.statusBg.success, text: colors.status.success, label: 'Satisfactory' },
  unsatisfactory: { bg: colors.statusBg.error, text: colors.status.error, label: 'Unsatisfactory' },
};

const statusColors: Record<string, { bg: string; text: string; label: string }> = {
  in_progress: { bg: colors.statusBg.warning, text: colors.status.warning, label: 'In Progress' },
  completed: { bg: colors.statusBg.success, text: colors.status.success, label: 'Completed' },
};

const TAB_ALL = 'All';
const TAB_EICR = 'EICR';
const TAB_EIC = 'EIC';
const TAB_MEIWC = 'MEIWC';
const TABS = [TAB_ALL, TAB_EICR, TAB_EIC, TAB_MEIWC];

export default function EICRListScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
  const [certificates, setCertificates] = useState<EICRCertificate[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState(TAB_ALL);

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
    if (activeTab === TAB_ALL) return certificates;
    if (activeTab === TAB_EICR) return certificates.filter((c) => (c.certificateType ?? 'eicr') === 'eicr');
    if (activeTab === TAB_EIC) return certificates.filter((c) => c.certificateType === 'eic');
    if (activeTab === TAB_MEIWC) return certificates.filter((c) => c.certificateType === 'meiwc');
    return certificates;
  }, [certificates, activeTab]);

  const getStatusColor = (status: string): string => {
    if (status === 'in_progress') return colors.status.warning;
    if (status === 'completed') return colors.status.success;
    return colors.border.default;
  };

  const handleNewCertificate = async (type: CertificateType) => {
    navigation.navigate('EICRSectionHub', { certificateType: type });
  };

  const showTypePicker = () => {
    Alert.alert(
      'New Certificate',
      'What type of certificate?',
      [
        { text: 'EICR', onPress: () => handleNewCertificate('eicr') },
        { text: 'EIC', onPress: () => handleNewCertificate('eic') },
        { text: 'MEIWC', onPress: () => handleNewCertificate('meiwc') },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  };

  const renderCertificate = ({ item }: { item: EICRCertificate }) => {
    const status = statusColors[item.status] || statusColors.in_progress;
    const certType = CERTIFICATE_TYPE_INFO[item.certificateType ?? 'eicr'];
    const circuitText = item.circuits.length > 0
      ? `${item.circuits.length} circuit${item.circuits.length !== 1 ? 's' : ''}`
      : undefined;

    return (
      <Swipeable
        ref={(ref: Swipeable | null) => {
          if (ref) swipeableRefs.current.set(item.id, ref);
        }}
        renderRightActions={() => renderRightActions(item)}
        overshootRight={false}
      >
        <ListRow
          title={item.installationAddress || 'No address'}
          subtitle={item.clientName || undefined}
          rightLabel={certType.shortLabel}
          rightSublabel={formatDate(item.createdAt)}
          statusColor={getStatusColor(item.status)}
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

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      {certificates.length === 0 ? (
        <View style={styles.emptyWrapper}>
          <View style={styles.headerTopRow}>
            <ProfileAvatarButton />
            <View style={{ flex: 1 }} />
            <TouchableOpacity style={styles.addButton} onPress={showTypePicker} activeOpacity={0.7}>
              <Ionicons name="add" size={22} color={colors.text.primary} />
            </TouchableOpacity>
          </View>
          <Text style={styles.listTitle}>Certificates</Text>
          <EmptyState
            icon="document-text-outline"
            title="No Certificates Yet"
            message="Start a new certificate — EICR, EIC, or MEIWC. Fill in by voice, export as PDF matching BS 7671 IET forms."
          />
        </View>
      ) : (
        <>
          <FlatList
            data={filteredCertificates}
            keyExtractor={(item) => item.id}
            renderItem={renderCertificate}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={
              <View style={styles.headerContainer}>
                <View style={styles.headerTopRow}>
                  <ProfileAvatarButton />
                  <View style={{ flex: 1 }} />
                  <TouchableOpacity style={styles.addButton} onPress={showTypePicker} activeOpacity={0.7}>
                    <Ionicons name="add" size={22} color={colors.text.primary} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.listTitle}>Certificates</Text>
                <TabFilter
                  tabs={TABS}
                  activeTab={activeTab}
                  onTabChange={setActiveTab}
                />
                <View style={{ height: spacing.lg }} />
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
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  emptyWrapper: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
  },
  headerContainer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  listTitle: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.lg,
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
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.button,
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
