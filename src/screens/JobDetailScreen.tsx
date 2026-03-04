import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, Button, Divider } from '../components/ui';
import { Job } from '../types/job';
import { useAuth } from '../contexts/AuthContext';

const urgencyColors: Record<string, { bg: string; text: string }> = {
  urgent: { bg: colors.statusBg.error, text: colors.status.error },
  soon: { bg: colors.statusBg.warning, text: colors.status.warning },
  routine: { bg: colors.statusBg.success, text: colors.status.success },
};

const concernColors: Record<string, string> = {
  none: colors.text.secondary,
  minor: colors.status.warning,
  serious: colors.status.error,
};

const roleLabels: Record<string, { label: string; color: string }> = {
  user: { label: 'Customer', color: colors.text.primary },
  ai: { label: 'AI Assistant', color: colors.text.secondary },
  system: { label: 'System', color: colors.text.tertiary },
};

export default function JobDetailScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const { user } = useAuth();
  const passedJob: Job | undefined = route.params?.job;
  const [job, setJob] = useState<Job | null>(passedJob ?? null);
  const [conversationOpen, setConversationOpen] = useState(false);

  if (!job) {
    return (
      <ScreenContainer scroll={false} edges={['top']}>
        <View style={styles.notFoundContainer}>
          <View style={styles.notFoundIconContainer}>
            <Ionicons name="alert-circle-outline" size={40} color={colors.status.error} />
          </View>
          <Text style={styles.notFoundTitle}>Job Not Found</Text>
          <Text style={styles.notFoundMessage}>
            The job data could not be loaded. Please go back and try again.
          </Text>
          <Button title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </ScreenContainer>
    );
  }

  const urgency = urgencyColors[job.quote.urgency ?? 'routine'] || urgencyColors.routine;
  const isPaid = job.paymentStatus === 'captured';
  const isComplete = job.paymentStatus === 'released';

  const statusLabel: Record<string, { label: string; color: string; bg: string }> = {
    unpaid: { label: 'Unpaid', color: colors.status.warning, bg: colors.statusBg.warning },
    held: { label: 'Deposit Held', color: colors.status.info, bg: colors.statusBg.info },
    captured: { label: 'Deposit Paid', color: colors.status.success, bg: colors.statusBg.success },
    released: { label: 'Completed', color: colors.status.success, bg: colors.statusBg.success },
    refunded: { label: 'Refunded', color: colors.status.error, bg: colors.statusBg.error },
  };
  const ps = statusLabel[job.paymentStatus] || statusLabel.unpaid;

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleRemindCustomer = () => {
    if (!job.customerPhone && !job.customerEmail) {
      Alert.alert('No Contact Info', 'No phone number or email is available for this customer.');
      return;
    }
    navigation.navigate('Reminder', { job });
  };

  const showRemindButton = job.paymentStatus === 'unpaid' || job.paymentStatus === 'held' || job.paymentStatus === 'captured';

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      {/* Header */}
      <View style={styles.screenHeader}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.6}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text.primary} />
          <Text style={styles.backLabel}>Jobs</Text>
        </TouchableOpacity>
        <Text style={styles.headerCustomerName}>{job.quote.customer_name}</Text>
        <Text style={styles.headerDate}>{formatDate(job.createdAt)}</Text>
      </View>

      <ScrollView
        style={styles.scrollFlex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Payment section — moved to TOP (most important) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment</Text>
          <View style={styles.paymentCard}>
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>Status</Text>
              <View style={[styles.statusPill, { backgroundColor: ps.bg }]}>
                <Text style={[styles.statusPillText, { color: ps.color }]}>{ps.label}</Text>
              </View>
            </View>
            {job.amountPaid != null && (
              <View style={styles.paymentRow}>
                <Text style={styles.paymentLabel}>Deposit</Text>
                <Text style={styles.paymentValue}>
                  {'\u00A3'}{job.amountPaid.toLocaleString()}
                </Text>
              </View>
            )}
            {(isPaid || isComplete) && job.commissionAmount != null && (
              <>
                <View style={styles.paymentRow}>
                  <Text style={styles.paymentLabel}>
                    Commission ({Math.round((job.commissionRate ?? 0) * 100)}%)
                  </Text>
                  <Text style={[styles.paymentValue, { color: colors.text.secondary }]}>
                    -{'\u00A3'}{job.commissionAmount.toLocaleString()}
                  </Text>
                </View>
                <Divider />
                <View style={styles.paymentRow}>
                  <Text style={styles.payoutLabel}>Your Payout</Text>
                  <Text style={styles.payoutValue}>
                    {'\u00A3'}{((job.amountPaid ?? 0) - job.commissionAmount).toLocaleString()}
                  </Text>
                </View>
              </>
            )}
            {job.completedAt && (
              <View style={styles.paymentRow}>
                <Text style={styles.paymentLabel}>Completed</Text>
                <Text style={styles.paymentValue}>{formatDate(job.completedAt)}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Badges row */}
        <View style={styles.badgeRow}>
          <View style={[styles.badge, { backgroundColor: urgency.bg }]}>
            <Text style={[styles.badgeText, { color: urgency.text }]}>
              {(job.quote.urgency ?? 'routine').charAt(0).toUpperCase() + (job.quote.urgency ?? 'routine').slice(1)}
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: colors.bg.input }]}>
            <Ionicons
              name={job.source === 'live' ? 'videocam-outline' : job.source === 'voice' ? 'mic-outline' : 'create-outline'}
              size={12}
              color={colors.text.secondary}
            />
            <Text style={[styles.badgeText, { color: colors.text.secondary, marginLeft: spacing.xs }]}>
              {job.source === 'live' ? 'Live Session' : job.source === 'voice' ? 'Voice Quote' : 'Manual'}
            </Text>
          </View>
        </View>

        {/* Total as inline navy pill */}
        <View style={styles.totalPill}>
          <Text style={styles.totalPillLabel}>Estimate</Text>
          <Text style={styles.totalPillRange}>
            {'\u00A3'}{job.quote.total_estimate_low.toLocaleString()} {'\u2013'} {'\u00A3'}{job.quote.total_estimate_high.toLocaleString()}
          </Text>
        </View>

        {/* Quote Breakdown */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quote Breakdown</Text>
          <Text style={styles.jobSummary}>{job.quote.job_summary}</Text>

          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.colDescription]}>Description</Text>
            <Text style={[styles.tableHeaderText, styles.colHours]}>Hours</Text>
            <Text style={[styles.tableHeaderText, styles.colCost]}>Cost</Text>
          </View>
          {job.quote.line_items.map((item, i) => (
            <View key={i} style={[styles.tableRow, i % 2 === 1 && styles.tableRowAlt]}>
              <Text style={[styles.tableCell, styles.colDescription]}>{item.description}</Text>
              <Text style={[styles.tableCell, styles.colHours]}>{item.estimated_hours}h</Text>
              <Text style={[styles.tableCell, styles.colCost]}>
                {'\u00A3'}{item.estimated_cost.toLocaleString()}
              </Text>
            </View>
          ))}

          {job.quote.notes ? (
            <Text style={styles.notesText}>{job.quote.notes}</Text>
          ) : null}
        </View>

        {/* Equipment Identified */}
        {job.equipment.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Equipment Identified</Text>
            {job.equipment.map((eq) => (
              <View key={eq.id} style={styles.equipmentRow}>
                <View style={styles.equipmentInfo}>
                  <Text style={styles.equipmentName}>{eq.equipment_name}</Text>
                  {eq.description && (
                    <Text style={styles.equipmentDesc}>{eq.description}</Text>
                  )}
                </View>
                {eq.concern_level && eq.concern_level !== 'none' && (
                  <View style={[
                    styles.concernBadge,
                    { backgroundColor: eq.concern_level === 'serious' ? colors.statusBg.error : colors.statusBg.warning },
                  ]}>
                    <Text style={[
                      styles.concernText,
                      { color: concernColors[eq.concern_level] },
                    ]}>
                      {eq.concern_level === 'serious' ? 'Safety Concern' : 'Minor'}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Conversation — collapsible, default collapsed */}
        {job.conversation.length > 0 && (
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.collapsibleHeader}
              onPress={() => setConversationOpen(!conversationOpen)}
              activeOpacity={0.7}
            >
              <Text style={styles.sectionTitle}>Conversation</Text>
              <Ionicons
                name={conversationOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.text.tertiary}
              />
            </TouchableOpacity>
            {conversationOpen && (
              <View style={styles.conversationCard}>
                {job.conversation.map((msg) => {
                  const roleInfo = roleLabels[msg.role] || roleLabels.system;
                  return (
                    <View key={msg.id} style={styles.messageRow}>
                      <Text style={[styles.roleLabel, { color: roleInfo.color }]}>
                        {roleInfo.label}
                      </Text>
                      <Text style={styles.messageText}>{msg.text}</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}

        <View style={{ height: showRemindButton ? 200 : 100 }} />
      </ScrollView>

      {/* Floating action card (above tab pill) */}
      {showRemindButton && (
        <View style={styles.floatingCard}>
          <Button
            title="Remind"
            size="sm"
            onPress={handleRemindCustomer}
            iconLeft={<Ionicons name="notifications-outline" size={14} color={colors.white} />}
          />
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  notFoundContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  notFoundIconContainer: {
    width: 80,
    height: 80,
    borderRadius: radii.pill,
    backgroundColor: colors.statusBg.error,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  notFoundTitle: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  notFoundMessage: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: layout.sectionGap,
    lineHeight: 24,
  },

  // Header
  screenHeader: {
    backgroundColor: colors.bg.screen,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
    alignSelf: 'flex-start',
  },
  backLabel: {
    ...typography.label,
    color: colors.text.primary,
    marginLeft: spacing.xs,
  },
  headerCustomerName: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  headerDate: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },

  // Scroll
  scrollFlex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
  },

  // Badges
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
    marginBottom: spacing.lg,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
  },
  badgeText: {
    ...typography.labelSm,
    fontSize: 12,
  },

  // Total navy pill
  totalPill: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
    ...shadows.lg,
  },
  totalPillLabel: {
    ...typography.labelSm,
    color: 'rgba(255,255,255,0.7)',
  },
  totalPillRange: {
    ...typography.h3,
    color: colors.white,
  },

  // Sections
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.lg,
  },
  jobSummary: {
    ...typography.body,
    color: colors.text.primary,
    lineHeight: 24,
    marginBottom: spacing.xl,
  },

  // Status pill
  statusPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
  },
  statusPillText: {
    ...typography.labelSm,
    fontSize: 12,
  },

  // Table
  tableHeader: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.default,
  },
  tableHeaderText: {
    ...typography.overline,
    fontSize: 11,
    color: colors.text.tertiary,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
  },
  tableRowAlt: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
  },
  tableCell: {
    ...typography.body,
    fontSize: 15,
    color: colors.text.primary,
  },
  colDescription: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  colHours: {
    width: 50,
    textAlign: 'center',
  },
  colCost: {
    width: 70,
    textAlign: 'right',
  },
  notesText: {
    ...typography.bodySm,
    color: colors.text.secondary,
    fontStyle: 'italic',
    lineHeight: 21,
    marginTop: spacing.lg,
  },

  // Equipment
  equipmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    padding: spacing.lg,
    marginBottom: spacing.sm,
  },
  equipmentInfo: {
    flex: 1,
    marginRight: spacing.md,
  },
  equipmentName: {
    ...typography.label,
    fontSize: 15,
    color: colors.text.primary,
  },
  equipmentDesc: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  concernBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
  },
  concernText: {
    ...typography.labelSm,
    fontSize: 11,
  },

  // Payment card
  paymentCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    gap: spacing.lg,
    ...shadows.md,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentLabel: {
    ...typography.body,
    fontSize: 15,
    color: colors.text.secondary,
  },
  paymentValue: {
    ...typography.label,
    fontSize: 15,
    color: colors.text.primary,
  },
  payoutLabel: {
    ...typography.h3,
    color: colors.text.primary,
  },
  payoutValue: {
    ...typography.h2,
    color: colors.text.primary,
  },

  // Collapsible conversation
  collapsibleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  conversationCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    gap: spacing.lg,
    marginTop: spacing.md,
    ...shadows.sm,
  },
  messageRow: {
    gap: spacing.xs,
  },
  roleLabel: {
    ...typography.labelSm,
    fontSize: 12,
  },
  messageText: {
    ...typography.body,
    fontSize: 15,
    color: colors.text.primary,
    lineHeight: 22,
  },

  // Floating card (above tab pill)
  floatingCard: {
    position: 'absolute',
    bottom: 108,
    left: 44,
    right: 44,
  },
});
