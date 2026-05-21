// SPT-206 — Link-to-Job picker presented as a real iOS sheet via
// `@react-navigation/native-stack` `presentation: 'formSheet'`. That
// uses Apple's actual UISheetPresentationController under the hood —
// proper drag-to-dismiss, detents, grabber handle, all native.
//
// Replaces the previous RN <Modal> implementation in
// EICRSectionHubScreen which the user (rightly) called out as a
// non-native swipe behaviour.

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { useAuth } from '../../contexts/AuthContext';
import { loadJobs } from '../../lib/storage';
import type { Job } from '../../types/job';

type Params = {
  /** Current linked job id, or undefined if not yet linked. */
  currentJobId?: string;
  /** Called when the user picks a job. */
  onSelect: (job: Job) => void;
  /** Called when the user unlinks. */
  onUnlink: () => void;
};

export default function LinkJobPickerScreen({
  navigation,
  route,
}: {
  navigation: any;
  route: any;
}) {
  const params = route.params as Params;
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();
  const { currentJobId, onSelect, onUnlink } = params;

  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!user?.id) return;
    loadJobs(user.id).then((data) => {
      setJobs(data);
      setLoading(false);
    });
  }, [user?.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter((j) => {
      return (
        j.quote.customer_name?.toLowerCase().includes(q) ||
        j.quote.customer_address?.toLowerCase().includes(q) ||
        j.quote.job_summary?.toLowerCase().includes(q)
      );
    });
  }, [jobs, search]);

  const handlePick = useCallback(
    (job: Job) => {
      onSelect(job);
      navigation.goBack();
    },
    [onSelect, navigation],
  );

  const handleUnlink = useCallback(() => {
    onUnlink();
    navigation.goBack();
  }, [onUnlink, navigation]);

  const renderRow = ({ item }: { item: Job }) => {
    const name = item.quote.customer_name || 'No name';
    const initials =
      name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('') || '?';
    const isActive = item.id === currentJobId;
    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => handlePick(item)}
        activeOpacity={0.6}
       accessibilityRole="button">
        <View style={styles.avatar}>
          <Text style={styles.avatarInitials}>{initials}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowName} numberOfLines={1}>
            {name}
          </Text>
          {item.quote.customer_address ? (
            <Text style={styles.rowAddress} numberOfLines={1}>
              {item.quote.customer_address}
            </Text>
          ) : null}
        </View>
        {isActive && (
          <Ionicons name="checkmark" size={20} color={colors.payment} />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Link to Job</Text>
        <View style={styles.headerActions}>
          {/* SPT-218 — Unlink lives in the header next to Close, not
              buried at the bottom of the scroll. Only renders when
              there's actually a linked job to unlink. */}
          {currentJobId && (
            <TouchableOpacity
              onPress={handleUnlink}
              hitSlop={10}
              style={styles.headerUnlinkBtn}
              activeOpacity={0.7}
             accessibilityRole="button">
              <Text style={styles.headerUnlinkText}>Unlink</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            hitSlop={10}
            style={styles.closeBtn}
           accessibilityRole="button">
            <Ionicons name="close" size={18} color={colors.text.secondary} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search" size={16} color={colors.text.tertiary} />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search jobs"
          placeholderTextColor={colors.text.tertiary}
          autoCorrect={false}
          autoCapitalize="none"
        />
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.payment}
          style={{ marginTop: spacing.xxl }}
        />
      ) : filtered.length === 0 ? (
        <Text style={styles.empty}>
          {search.trim().length > 0 ? 'No matching jobs' : 'No jobs yet'}
        </Text>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(j) => j.id}
          keyboardShouldPersistTaps="handled"
          renderItem={renderRow}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          // SPT-218 — Unlink moved to the header. Footer dropped.
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.bg.card,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.lg,
      paddingBottom: spacing.md,
    },
    title: {
      ...typography.h3,
      color: colors.text.primary,
    },
    closeBtn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.bg.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // SPT-218 — header action row + Unlink pill.
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    headerUnlinkBtn: {
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
      borderRadius: radii.pill,
      backgroundColor: colors.bg.input,
    },
    headerUnlinkText: {
      ...typography.labelSm,
      color: colors.status.error,
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.bg.input,
      borderRadius: radii.pill,
      paddingHorizontal: spacing.md,
      height: 36,
      marginHorizontal: layout.screenPadding,
      marginBottom: spacing.md,
    },
    searchInput: {
      ...typography.body,
      flex: 1,
      color: colors.text.primary,
      paddingVertical: 0,
    },
    listContent: {
      paddingBottom: spacing.xxxl,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.border.light,
      marginLeft: layout.screenPadding + 40 + spacing.md,
    },
    unlinkRow: {
      paddingHorizontal: layout.screenPadding,
      paddingVertical: spacing.md,
      marginTop: spacing.md,
      alignItems: 'center',
    },
    unlinkText: {
      ...typography.label,
      color: colors.status.error,
    },
    empty: {
      ...typography.body,
      color: colors.text.tertiary,
      textAlign: 'center',
      marginTop: spacing.xxl,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: layout.screenPadding,
      paddingVertical: spacing.md,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: '#8E8E93',
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInitials: {
      color: '#FFFFFF',
      fontSize: 13,
      fontFamily: 'Inter_600SemiBold',
      letterSpacing: 0.2,
    },
    rowName: {
      ...typography.label,
      color: colors.text.primary,
    },
    rowAddress: {
      ...typography.caption,
      color: colors.text.tertiary,
      marginTop: 2,
    },
  });
