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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { EICRCertificate } from '../types/eicr';
import { loadEICRCertificates, deleteEICRCertificate } from '../lib/eicr-storage';
import { useAuth } from '../contexts/AuthContext';

const conditionColors: Record<string, { bg: string; text: string; label: string }> = {
  satisfactory: { bg: colors.statusBg.success, text: colors.status.success, label: 'Satisfactory' },
  unsatisfactory: { bg: colors.statusBg.error, text: colors.status.error, label: 'Unsatisfactory' },
};

const statusColors: Record<string, { bg: string; text: string; label: string }> = {
  in_progress: { bg: colors.statusBg.warning, text: colors.status.warning, label: 'In Progress' },
  completed: { bg: colors.statusBg.success, text: colors.status.success, label: 'Completed' },
};

export default function EICRListScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
  const [certificates, setCertificates] = useState<EICRCertificate[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchCertificates = useCallback(async () => {
    if (!user?.id) return;
    const loaded = await loadEICRCertificates(user.id);
    setCertificates(loaded);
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
            setCertificates((prev) => prev.filter((c) => c.id !== cert.id));
            swipeableRefs.current.get(cert.id)?.close();
            await deleteEICRCertificate(cert.id);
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

  const renderCertificate = ({ item }: { item: EICRCertificate }) => {
    const status = statusColors[item.status] || statusColors.in_progress;
    const condition = item.status === 'completed' && item.overallCondition
      ? conditionColors[item.overallCondition]
      : null;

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
          onPress={() => navigation.navigate('EICRSectionHub', { certificate: item })}
          activeOpacity={0.7}
        >
          {/* Top: Address + Status */}
          <View style={styles.cardTop}>
            <Text style={styles.address} numberOfLines={1}>
              {item.installationAddress || 'No address'}
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
              <Text style={[styles.statusBadgeText, { color: status.text }]}>
                {status.label}
              </Text>
            </View>
          </View>

          {/* Client name */}
          {item.clientName ? (
            <Text style={styles.clientName}>{item.clientName}</Text>
          ) : null}

          {/* Bottom: Date + Condition + Circuits */}
          <View style={styles.cardBottom}>
            <Text style={styles.dateText}>{formatDate(item.createdAt)}</Text>
            <View style={styles.cardBottomRight}>
              {condition && (
                <View style={[styles.conditionBadge, { backgroundColor: condition.bg }]}>
                  <Text style={[styles.conditionText, { color: condition.text }]}>
                    {condition.label}
                  </Text>
                </View>
              )}
              {item.circuits.length > 0 && (
                <Text style={styles.circuitCount}>
                  {item.circuits.length} circuit{item.circuits.length !== 1 ? 's' : ''}
                </Text>
              )}
            </View>
          </View>

          {/* Reason */}
          {item.reasonForInspection ? (
            <View style={styles.reasonRow}>
              <Ionicons name="information-circle-outline" size={13} color={colors.text.tertiary} />
              <Text style={styles.reasonText}>{item.reasonForInspection}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </Swipeable>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {certificates.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.listTitle}>EICR Certificates</Text>
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="document-text-outline" size={40} color={colors.text.tertiary} />
            </View>
            <Text style={styles.emptyTitle}>No Certificates Yet</Text>
            <Text style={styles.emptyMessage}>
              Start a new EICR certificate and choose which sections to fill in.
            </Text>
            <TouchableOpacity
              style={styles.startButton}
              onPress={() => navigation.navigate('EICRSectionHub')}
              activeOpacity={0.8}
            >
              <Text style={styles.startButtonText}>Start EICR</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <>
          <FlatList
            data={certificates}
            keyExtractor={(item) => item.id}
            renderItem={renderCertificate}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={
              <Text style={styles.listTitle}>EICR Certificates</Text>
            }
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.text.tertiary}
              />
            }
          />
          <TouchableOpacity
            style={styles.fab}
            onPress={() => navigation.navigate('EICRSectionHub')}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={26} color={colors.white} />
          </TouchableOpacity>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  listTitle: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.xl,
  },
  emptyContainer: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xxl,
  },
  listContent: {
    padding: layout.screenPadding,
    paddingBottom: 120,
  },
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  address: {
    ...typography.label,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.md,
  },
  statusBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  statusBadgeText: {
    ...typography.overline,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  clientName: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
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
  conditionBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.sm,
  },
  conditionText: {
    ...typography.overline,
    fontSize: 10,
  },
  circuitCount: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  reasonText: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
  swipeActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginLeft: spacing.sm,
    marginBottom: spacing.md,
  },
  deleteAction: {
    backgroundColor: colors.status.error,
    justifyContent: 'center',
    alignItems: 'center',
    width: 76,
    borderRadius: radii.lg,
  },
  swipeActionText: {
    color: colors.white,
    ...typography.overline,
    fontSize: 10,
    marginTop: spacing.xs,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxl,
  },
  emptyIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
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
    marginBottom: layout.sectionGap,
  },
  startButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xxxl,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 200,
  },
  startButtonText: {
    ...typography.button,
    color: colors.white,
  },
  fab: {
    position: 'absolute',
    bottom: spacing.xxl,
    right: layout.screenPadding,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.lg,
  },
});
