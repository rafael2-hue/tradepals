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
import { Job } from '../types/job';
import { loadJobs, deleteJob } from '../lib/storage';
import { useAuth } from '../contexts/AuthContext';

const urgencyColors: Record<string, { bg: string; text: string }> = {
  urgent: { bg: '#FFE5E5', text: '#CC0000' },
  soon: { bg: '#FFF3E0', text: '#CC7A00' },
  routine: { bg: '#E8F5E9', text: '#2E7D32' },
};

export default function JobsListScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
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

  const swipeableRefs = useRef<Map<string, Swipeable>>(new Map());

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
            await deleteJob(job.id);
            swipeableRefs.current.get(job.id)?.close();
            fetchJobs();
          },
        },
      ],
    );
  };

  const renderRightActions = (job: Job) => {
    return (
      <TouchableOpacity
        style={styles.deleteAction}
        onPress={() => handleDelete(job)}
      >
        <Ionicons name="trash-outline" size={22} color={colors.white} />
        <Text style={styles.deleteActionText}>Delete</Text>
      </TouchableOpacity>
    );
  };

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const renderJob = ({ item }: { item: Job }) => {
    const urgency = urgencyColors[item.quote.urgency] || urgencyColors.routine;
    const statusConfig: Record<string, { bg: string; text: string; label: string }> = {
      unpaid: { bg: '#FFF3E0', text: '#CC7A00', label: 'Unpaid' },
      held: { bg: '#E3F2FD', text: '#1565C0', label: 'Deposit Held' },
      captured: { bg: '#E8F5E9', text: '#2E7D32', label: 'Paid' },
      released: { bg: '#F5F5F5', text: '#757575', label: 'Released' },
      refunded: { bg: '#FCE4EC', text: '#C62828', label: 'Refunded' },
    };
    const ps = statusConfig[item.paymentStatus] || statusConfig.unpaid;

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
          onPress={() => navigation.navigate('JobDetail', { job: item })}
          activeOpacity={0.7}
        >
          <View style={styles.cardTop}>
            <Text style={styles.customerName}>{item.quote.customer_name}</Text>
            <View style={[styles.paymentBadge, { backgroundColor: ps.bg }]}>
              <Text style={[styles.paymentBadgeText, { color: ps.text }]}>
                {ps.label}
              </Text>
            </View>
          </View>

          <Text style={styles.jobSummary} numberOfLines={2}>
            {item.quote.job_summary}
          </Text>

          <View style={styles.cardBottom}>
            <Text style={styles.dateText}>{formatDate(item.createdAt)}</Text>
            <View style={styles.cardBottomRight}>
              <View style={[styles.urgencyBadge, { backgroundColor: urgency.bg }]}>
                <Text style={[styles.urgencyText, { color: urgency.text }]}>
                  {item.quote.urgency.charAt(0).toUpperCase() + item.quote.urgency.slice(1)}
                </Text>
              </View>
              <Text style={styles.estimateText}>
                {'\u00A3'}{item.quote.total_estimate_low.toLocaleString()} - {'\u00A3'}{item.quote.total_estimate_high.toLocaleString()}
              </Text>
            </View>
          </View>

          {item.source === 'manual' && (
            <View style={styles.sourceBadge}>
              <Ionicons name="create-outline" size={10} color={colors.text.secondary} />
              <Text style={styles.sourceText}>Manual</Text>
            </View>
          )}
        </TouchableOpacity>
      </Swipeable>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {jobs.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.listTitle}>Jobs</Text>
          <View style={styles.emptyState}>
            <Ionicons name="briefcase-outline" size={64} color={colors.text.tertiary} />
            <Text style={styles.emptyTitle}>No Jobs Yet</Text>
            <Text style={styles.emptyMessage}>
              Completed sessions and quotes will appear here
            </Text>
          </View>
        </View>
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(item) => item.id}
          renderItem={renderJob}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={<Text style={styles.listTitle}>Jobs</Text>}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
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
    marginBottom: 8,
  },
  customerName: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text.primary,
    flex: 1,
  },
  paymentBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    marginLeft: 8,
  },
  paidBadge: {
    backgroundColor: '#E8F5E9',
  },
  unpaidBadge: {
    backgroundColor: '#FFF3E0',
  },
  paymentBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  paidText: {
    color: '#2E7D32',
  },
  unpaidText: {
    color: '#CC7A00',
  },
  jobSummary: {
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
    marginBottom: 12,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  urgencyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  urgencyText: {
    fontSize: 11,
    fontWeight: '700',
  },
  estimateText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
  },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  sourceText: {
    fontSize: 11,
    color: colors.text.secondary,
  },
  deleteAction: {
    backgroundColor: colors.status.error,
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    borderRadius: 12,
    marginLeft: 8,
  },
  deleteActionText: {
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
  },
});
