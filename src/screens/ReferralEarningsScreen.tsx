import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from '../hooks/useColors';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, EmptyState, ProfileAvatarButton, RevealCard } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { useScrollToHideTabBar } from '../hooks/useScrollToHideTabBar';
import { supabase } from '../lib/supabase';
import {
  listOutgoingReferrals,
  getReferralEarnings,
  listPendingInvites,
} from '../lib/referrals';
import { Referral, PendingInvite } from '../types/referral';
import { formatGBP } from '../lib/utils';

/**
 * SPT-41 — the referrer's ledger.
 *
 * Shows lifetime paid earnings + pending earnings at the top, then a unified
 * list of every outgoing referral (active / paid / cancelled) and every
 * pending invite (not yet claimed). Each row surfaces the referee's name
 * (or email for invites), the job customer, and the cut earned.
 */

type Row =
  | { kind: 'referral'; referral: Referral; refereeName: string; customerName: string }
  | { kind: 'invite'; invite: PendingInvite; customerName: string };

export default function ReferralEarningsScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [earnings, setEarnings] = useState({ total: 0, pending: 0, paid: 0 });

  const load = useCallback(async () => {
    if (!user?.id) return;
    const [outgoing, invites, totals] = await Promise.all([
      listOutgoingReferrals(user.id),
      listPendingInvites(user.id),
      getReferralEarnings(user.id),
    ]);

    // Grab display names in two batched lookups.
    const refereeIds = Array.from(
      new Set(outgoing.map((r) => r.referee_id).filter((v): v is string => !!v)),
    );
    const jobIds = Array.from(
      new Set([
        ...outgoing.map((r) => r.job_id),
        ...invites.map((i) => i.job_id),
      ]),
    );

    const [refereeRes, jobRes] = await Promise.all([
      refereeIds.length
        ? supabase
            .from('electricians')
            .select('id, business_name, contact_name')
            .in('id', refereeIds)
        : Promise.resolve({ data: [] as any[] }),
      jobIds.length
        ? supabase.from('jobs').select('id, quote').in('id', jobIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const refereeName = new Map<string, string>();
    for (const r of (refereeRes as any).data ?? []) {
      refereeName.set(r.id, r.business_name || r.contact_name || 'Electrician');
    }
    const customerName = new Map<string, string>();
    for (const j of (jobRes as any).data ?? []) {
      customerName.set(j.id, j.quote?.customer_name ?? 'Customer');
    }

    const referralRows: Row[] = outgoing.map((r) => ({
      kind: 'referral',
      referral: r,
      refereeName: r.referee_id ? refereeName.get(r.referee_id) ?? r.referee_email : r.referee_email,
      customerName: customerName.get(r.job_id) ?? 'Customer',
    }));
    const inviteRows: Row[] = invites.map((i) => ({
      kind: 'invite',
      invite: i,
      customerName: customerName.get(i.job_id) ?? 'Customer',
    }));

    // Newest first — referral.created_at / invite.created_at.
    const all = [...referralRows, ...inviteRows].sort((a, b) => {
      const ad = a.kind === 'referral' ? a.referral.created_at : a.invite.created_at;
      const bd = b.kind === 'referral' ? b.referral.created_at : b.invite.created_at;
      return new Date(bd).getTime() - new Date(ad).getTime();
    });

    setRows(all);
    setEarnings(totals);
    setLoading(false);
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  // SPT-131 — every row on this screen is an OUTGOING referral, so the
  // current user no longer owns the underlying job (electrician_id has been
  // flipped to the referee). RLS therefore blocks them from loading it,
  // and the previous "navigate to JobDetail with {id}" path landed on the
  // "Quote data missing" fallback. Surface the referral status info we
  // already have in memory instead of trying to open a record they can't
  // see.
  const showReferralDetails = (row: Row) => {
    if (row.kind === 'invite') {
      const sent = new Date(row.invite.created_at).toLocaleDateString('en-GB', {
        day: 'numeric', month: 'short', year: 'numeric',
      });
      const expires = new Date(row.invite.expires_at).toLocaleDateString('en-GB', {
        day: 'numeric', month: 'short', year: 'numeric',
      });
      Alert.alert(
        'Invite sent',
        [
          `Customer: ${row.customerName}`,
          `Sent to: ${row.invite.email}`,
          `Sent: ${sent}`,
          `Expires: ${expires}`,
          '',
          "Once they sign up through the magic-link, the lead transfers and you'll earn 10% on payment.",
        ].join('\n'),
        [{ text: 'OK' }],
      );
      return;
    }
    const r = row.referral;
    const sent = new Date(r.created_at).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
    const lines = [
      `Customer: ${row.customerName}`,
      `Referred to: ${row.refereeName}`,
      `Status: ${r.status}`,
      `Sent: ${sent}`,
    ];
    if (r.status === 'paid' && r.payout_amount != null) {
      lines.push(`Payout: ${formatGBP(r.payout_amount)}`);
    } else if (r.status === 'active') {
      lines.push(`Your cut: ${Math.round((r.referrer_commission_rate ?? 0) * 100)}% of net when the customer pays.`);
    }
    Alert.alert(`Referral · ${row.refereeName}`, lines.join('\n'), [{ text: 'OK' }]);
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      {/* SPT-70 — Referrals is now a primary tab. Tab-root header style:
          ProfileAvatarButton top-left + page title, matching JobsList /
          NewQuote / EICRList. */}
      <View style={styles.fixedHeader}>
        <View style={styles.headerTopRow}>
          <ProfileAvatarButton />
        </View>
        <Text style={styles.screenTitle}>Referrals</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
        {...useScrollToHideTabBar()}
      >
        {/* Earnings summary */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryBigLabel}>Paid to you</Text>
          <Text style={styles.summaryBig}>{formatGBP(earnings.paid)}</Text>
          <View style={styles.summarySplit}>
            <View style={styles.summaryHalf}>
              <Text style={styles.summarySmallLabel}>Pending</Text>
              <Text style={styles.summarySmall}>{formatGBP(earnings.pending)}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryHalf}>
              <Text style={styles.summarySmallLabel}>Lifetime</Text>
              <Text style={styles.summarySmall}>{formatGBP(earnings.total)}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionLabel}>Your referrals</Text>

        {loading ? (
          <ActivityIndicator style={{ marginTop: spacing.xxxl }} color={colors.payment} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="people-outline"
            title="No referrals yet"
            subtitle="Pass a lead to another electrician from any job page — they take the job, you earn 10% when the customer pays."
          />
        ) : (
          rows.map((row, index) => (
            <RevealCard key={rowKey(row)} index={index}>
              <RowCard row={row} onPress={() => showReferralDetails(row)} />
            </RevealCard>
          ))
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

function rowKey(row: Row): string {
  return row.kind === 'referral' ? `r-${row.referral.id}` : `i-${row.invite.id}`;
}

function RowCard({ row, onPress }: { row: Row; onPress: () => void }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  if (row.kind === 'invite') {
    return (
      <TouchableOpacity style={styles.rowCard} onPress={onPress} activeOpacity={0.7}>
        <View style={styles.rowHeader}>
          <Ionicons name="mail-outline" size={16} color={colors.text.secondary} />
          <Text style={styles.rowTitle} numberOfLines={1}>{row.invite.email}</Text>
          <View style={[styles.rowPill, { backgroundColor: colors.statusBg.warning }]}>
            <Text style={[styles.rowPillText, { color: colors.status.warning }]}>Invite sent</Text>
          </View>
        </View>
        <Text style={styles.rowSub} numberOfLines={1}>For {row.customerName}</Text>
      </TouchableOpacity>
    );
  }

  const { referral, refereeName, customerName } = row;
  const statusColor = (() => {
    switch (referral.status) {
      case 'paid': return { bg: colors.statusBg.success, fg: colors.status.success, label: 'Paid' };
      case 'active': return { bg: colors.statusBg.info, fg: colors.payment, label: 'Active' };
      case 'cancelled': return { bg: colors.bg.input, fg: colors.text.tertiary, label: 'Cancelled' };
      default: return { bg: colors.statusBg.warning, fg: colors.status.warning, label: referral.status };
    }
  })();

  return (
    <TouchableOpacity style={styles.rowCard} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.rowHeader}>
        <Ionicons name="paper-plane-outline" size={16} color={colors.text.secondary} />
        <Text style={styles.rowTitle} numberOfLines={1}>{refereeName}</Text>
        <View style={[styles.rowPill, { backgroundColor: statusColor.bg }]}>
          <Text style={[styles.rowPillText, { color: statusColor.fg }]}>{statusColor.label}</Text>
        </View>
      </View>
      <View style={styles.rowBottom}>
        <Text style={styles.rowSub} numberOfLines={1}>For {customerName}</Text>
        {referral.payout_amount != null && (
          <Text style={styles.rowPayout}>{formatGBP(referral.payout_amount)}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  // SPT-70 — tab-root header (matches JobsListScreen / EICRListScreen).
  fixedHeader: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  screenTitle: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.lg,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  summaryCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.xl,
    marginBottom: spacing.xl,
    alignItems: 'center',
    ...shadows.sm,
  },
  summaryBigLabel: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginBottom: spacing.xs,
  },
  summaryBig: {
    fontSize: 34,
    fontFamily: 'Inter_500Medium',
    letterSpacing: -1,
    color: colors.text.primary,
    marginBottom: spacing.lg,
  },
  summarySplit: {
    flexDirection: 'row',
    alignItems: 'stretch',
    alignSelf: 'stretch',
  },
  summaryHalf: { flex: 1, alignItems: 'center' },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginHorizontal: spacing.md,
  },
  summarySmallLabel: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginBottom: 2,
  },
  summarySmall: {
    ...typography.label,
    color: colors.text.primary,
    fontSize: 16,
  },
  sectionLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.md,
  },
  rowCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: 4,
  },
  rowTitle: {
    ...typography.label,
    color: colors.text.primary,
    flex: 1,
  },
  rowPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.sm,
  },
  rowPillText: {
    ...typography.tiny,
    fontFamily: 'Inter_600SemiBold',
  },
  rowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowSub: {
    ...typography.caption,
    color: colors.text.secondary,
    flex: 1,
  },
  rowPayout: {
    ...typography.label,
    color: colors.status.success,
  },
});
