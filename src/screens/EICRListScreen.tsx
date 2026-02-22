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
import { EICRCertificate } from '../types/eicr';
import { loadEICRCertificates, deleteEICRCertificate } from '../lib/eicr-storage';
import { useAuth } from '../contexts/AuthContext';

const conditionColors: Record<string, { bg: string; text: string; label: string }> = {
  satisfactory: { bg: '#E8F5E9', text: '#2E7D32', label: 'Satisfactory' },
  unsatisfactory: { bg: '#FFE5E5', text: '#CC0000', label: 'Unsatisfactory' },
};

const statusColors: Record<string, { bg: string; text: string; label: string }> = {
  in_progress: { bg: '#FFF3E0', text: '#CC7A00', label: 'In Progress' },
  completed: { bg: '#E8F5E9', text: '#2E7D32', label: 'Completed' },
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
          <Ionicons name="trash-outline" size={22} color={colors.white} />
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

          {item.clientName ? (
            <Text style={styles.clientName}>{item.clientName}</Text>
          ) : null}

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

          {item.reasonForInspection ? (
            <View style={styles.reasonRow}>
              <Ionicons name="information-circle-outline" size={12} color={colors.text.secondary} />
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
            <Ionicons name="document-text-outline" size={64} color={colors.text.tertiary} />
            <Text style={styles.emptyTitle}>No EICR Certificates Yet</Text>
            <Text style={styles.emptyMessage}>
              Start a new EICR certificate and choose which sections to fill in.
            </Text>
            <TouchableOpacity
              style={styles.startButton}
              onPress={() => navigation.navigate('EICRSectionHub')}
            >
              <Ionicons name="add-circle-outline" size={20} color={colors.white} />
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
            ListHeaderComponent={<Text style={styles.listTitle}>EICR Certificates</Text>}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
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
    backgroundColor: colors.bg.grouped,
  },
  listTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: 12,
  },
  emptyContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: colors.bg.primary,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  address: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text.primary,
    flex: 1,
    marginRight: 8,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  clientName: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: 8,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  dateText: {
    fontSize: 13,
    color: colors.text.tertiary,
  },
  cardBottomRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  conditionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  conditionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  circuitCount: {
    fontSize: 13,
    color: colors.text.secondary,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  reasonText: {
    fontSize: 11,
    color: colors.text.secondary,
  },
  swipeActions: {
    flexDirection: 'row',
    gap: 8,
    marginLeft: 8,
  },
  deleteAction: {
    backgroundColor: colors.status.error,
    justifyContent: 'center',
    alignItems: 'center',
    width: 76,
    borderRadius: 12,
  },
  swipeActionText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text.primary,
    marginTop: 16,
    marginBottom: 8,
  },
  emptyMessage: {
    fontSize: 15,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
  },
  startButtonText: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
});
