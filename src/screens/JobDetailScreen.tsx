import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { Job } from '../types/job';
import { capturePayment } from '../lib/stripe';
import { updateLearningFromJob } from '../lib/learning';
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
  const [releasing, setReleasing] = useState(false);

  if (!job) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.notFoundContainer}>
          <View style={styles.notFoundIconContainer}>
            <Ionicons name="alert-circle-outline" size={40} color={colors.status.error} />
          </View>
          <Text style={styles.notFoundTitle}>Job Not Found</Text>
          <Text style={styles.notFoundMessage}>
            The job data could not be loaded. Please go back and try again.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.notFoundButton}
            activeOpacity={0.8}
          >
            <Text style={styles.notFoundButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const urgency = urgencyColors[job.quote.urgency ?? 'routine'] || urgencyColors.routine;
  const isHeld = job.paymentStatus === 'held';
  const isReleased = job.paymentStatus === 'released';

  const statusLabel: Record<string, { label: string; color: string; bg: string }> = {
    unpaid: { label: 'Unpaid', color: colors.status.warning, bg: colors.statusBg.warning },
    held: { label: 'Deposit Held', color: colors.status.info, bg: colors.statusBg.info },
    captured: { label: 'Paid', color: colors.status.success, bg: colors.statusBg.success },
    released: { label: 'Funds Released', color: colors.status.success, bg: colors.statusBg.success },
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

  const handleReleaseFunds = () => {
    if (!job.paymentIntentId) {
      Alert.alert('Error', 'No payment intent found for this job.');
      return;
    }

    Alert.alert(
      'Release Funds',
      `This will charge the customer's card for \u00A3${job.amountPaid?.toLocaleString() ?? '0'}. A commission fee will be deducted from your payout.\n\nAre you sure the job is complete?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Release Funds',
          style: 'default',
          onPress: async () => {
            setReleasing(true);
            try {
              const result = await capturePayment(
                job.paymentIntentId!,
                job.id,
              );
              const updatedJob: Job = {
                ...job,
                paymentStatus: 'released',
                commissionAmount: result.commissionAmount,
                commissionRate: result.commissionRate,
                completedAt: Date.now(),
              };
              setJob(updatedJob);

              // Update AI learning data from this completed job
              if (user?.id) {
                updateLearningFromJob(user.id, updatedJob).catch((err) =>
                  console.warn('Learning update failed:', err),
                );
              }

              Alert.alert(
                'Funds Released',
                `\u00A3${result.amountCaptured.toLocaleString()} has been charged.\nCommission: \u00A3${result.commissionAmount.toLocaleString()}\nYour payout: \u00A3${result.electricianPayout.toLocaleString()}`,
              );
            } catch (err: any) {
              Alert.alert(
                'Release Failed',
                err.message || 'Something went wrong. Please try again.',
              );
            } finally {
              setReleasing(false);
            }
          },
        },
      ],
    );
  };

  const handleRemindCustomer = () => {
    const name = job.quote.customer_name?.split(' ')[0] || 'there';
    const message = `Hi ${name}, just a friendly reminder about your electrical quote from QuotePilot. Please take a moment to review and pay your deposit if you'd like to proceed. Thanks!`;

    const options: Array<{ text: string; onPress?: () => void; style?: 'cancel' | 'default' }> = [];

    if (job.customerPhone) {
      options.push({
        text: 'Send SMS',
        onPress: () => {
          const smsUrl = `sms:${job.customerPhone}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(message)}`;
          Linking.openURL(smsUrl);
        },
      });
    }

    if (job.customerEmail) {
      options.push({
        text: 'Send Email',
        onPress: () => {
          const subject = encodeURIComponent('Reminder: Your Electrical Quote');
          const body = encodeURIComponent(message);
          Linking.openURL(`mailto:${job.customerEmail}?subject=${subject}&body=${body}`);
        },
      });
    }

    if (options.length === 0) {
      Alert.alert('No Contact Info', 'No phone number or email is available for this customer.');
      return;
    }

    options.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert('Remind Customer', 'How would you like to contact the customer?', options);
  };

  const showRemindButton = job.paymentStatus === 'unpaid' || job.paymentStatus === 'held';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header Navigation */}
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.6}
        >
          <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
          <Text style={styles.backLabel}>Jobs</Text>
        </TouchableOpacity>

        {/* Job Header */}
        <View style={styles.jobHeader}>
          <Text style={styles.customerName}>{job.quote.customer_name}</Text>
          <Text style={styles.dateText}>{formatDate(job.createdAt)}</Text>
          <View style={styles.badgeRow}>
            <View style={[styles.badge, { backgroundColor: urgency.bg }]}>
              <Text style={[styles.badgeText, { color: urgency.text }]}>
                {(job.quote.urgency ?? 'routine').charAt(0).toUpperCase() + (job.quote.urgency ?? 'routine').slice(1)}
              </Text>
            </View>
            <View style={[styles.badge, { backgroundColor: ps.bg }]}>
              <Text style={[styles.badgeText, { color: ps.color }]}>
                {ps.label}
              </Text>
            </View>
            <View style={[styles.badge, { backgroundColor: colors.bg.input }]}>
              <Ionicons
                name={job.source === 'live' ? 'videocam-outline' : 'create-outline'}
                size={12}
                color={colors.text.secondary}
              />
              <Text style={[styles.badgeText, { color: colors.text.secondary, marginLeft: spacing.xs }]}>
                {job.source === 'live' ? 'Live Session' : 'Manual'}
              </Text>
            </View>
          </View>
        </View>

        {/* Conversation */}
        {job.conversation.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Conversation</Text>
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
          </View>
        )}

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
            <View key={i} style={styles.tableRow}>
              <Text style={[styles.tableCell, styles.colDescription]}>{item.description}</Text>
              <Text style={[styles.tableCell, styles.colHours]}>{item.estimated_hours}h</Text>
              <Text style={[styles.tableCell, styles.colCost]}>
                {'\u00A3'}{item.estimated_cost.toLocaleString()}
              </Text>
            </View>
          ))}

          <View style={styles.totalCard}>
            <Text style={styles.totalLabel}>Estimated Total</Text>
            <Text style={styles.totalRange}>
              {'\u00A3'}{job.quote.total_estimate_low.toLocaleString()} {'\u2013'} {'\u00A3'}{job.quote.total_estimate_high.toLocaleString()}
            </Text>
          </View>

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

        {/* Payment */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment</Text>
          <View style={styles.paymentCard}>
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>Status</Text>
              <Text style={[styles.paymentValue, { color: ps.color }]}>
                {ps.label}
              </Text>
            </View>
            {job.amountPaid != null && (
              <View style={styles.paymentRow}>
                <Text style={styles.paymentLabel}>
                  {isReleased ? 'Amount Charged' : isHeld ? 'Amount Held' : 'Amount'}
                </Text>
                <Text style={styles.paymentValue}>
                  {'\u00A3'}{job.amountPaid.toLocaleString()}
                </Text>
              </View>
            )}
            {isReleased && job.commissionAmount != null && (
              <>
                <View style={styles.paymentRow}>
                  <Text style={styles.paymentLabel}>
                    Commission ({Math.round((job.commissionRate ?? 0) * 100)}%)
                  </Text>
                  <Text style={[styles.paymentValue, { color: colors.text.secondary }]}>
                    -{'\u00A3'}{job.commissionAmount.toLocaleString()}
                  </Text>
                </View>
                <View style={styles.paymentDivider} />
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

        {/* Release Funds Action */}
        {isHeld && job.paymentIntentId && (
          <View style={styles.actionSection}>
            <Text style={styles.actionNote}>
              The customer's deposit of {'\u00A3'}{job.amountPaid?.toLocaleString() ?? '0'} is
              currently held. Once the job is complete, release the funds to
              finalise payment.
            </Text>
            <TouchableOpacity
              style={[styles.primaryButton, releasing && { opacity: 0.5 }]}
              onPress={handleReleaseFunds}
              disabled={releasing}
              activeOpacity={0.8}
            >
              <Ionicons name="checkmark-circle" size={20} color={colors.white} style={{ marginRight: spacing.sm }} />
              <Text style={styles.primaryButtonText}>
                {releasing ? 'Releasing...' : 'Mark Complete & Release Funds'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Remind Customer */}
        {showRemindButton && (
          <View style={styles.actionSection}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={handleRemindCustomer}
              activeOpacity={0.8}
            >
              <Ionicons name="notifications-outline" size={20} color={colors.primary} style={{ marginRight: spacing.sm }} />
              <Text style={styles.secondaryButtonText}>Remind Customer</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: spacing.xxxl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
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
  notFoundButton: {
    backgroundColor: colors.primary,
    height: layout.buttonHeight,
    paddingHorizontal: spacing.xxxl,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundButtonText: {
    ...typography.button,
    color: colors.text.inverse,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xl,
    alignSelf: 'flex-start',
  },
  backLabel: {
    ...typography.label,
    color: colors.text.primary,
    marginLeft: spacing.xs,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: layout.screenPadding,
  },
  jobHeader: {
    marginBottom: layout.sectionGap,
  },
  customerName: {
    ...typography.displaySm,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  dateText: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    marginBottom: spacing.lg,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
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
  section: {
    marginBottom: layout.sectionGap,
  },
  sectionTitle: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.lg,
  },
  conversationCard: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    gap: spacing.lg,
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
  jobSummary: {
    ...typography.body,
    color: colors.text.primary,
    lineHeight: 24,
    marginBottom: spacing.xl,
  },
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
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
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
  totalCard: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    padding: layout.screenPadding,
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  totalLabel: {
    ...typography.bodySm,
    color: colors.text.inverse,
    opacity: 0.7,
    marginBottom: spacing.xs,
  },
  totalRange: {
    ...typography.displaySm,
    color: colors.text.inverse,
  },
  notesText: {
    ...typography.bodySm,
    color: colors.text.secondary,
    fontStyle: 'italic',
    lineHeight: 21,
  },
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
  paymentCard: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    gap: spacing.lg,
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
  paymentDivider: {
    height: 1,
    backgroundColor: colors.border.default,
  },
  payoutLabel: {
    ...typography.h3,
    color: colors.text.primary,
  },
  payoutValue: {
    ...typography.h2,
    color: colors.text.primary,
  },
  actionSection: {
    marginBottom: spacing.lg,
  },
  actionNote: {
    ...typography.bodySm,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: spacing.lg,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  primaryButtonText: {
    ...typography.button,
    color: colors.text.inverse,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: layout.buttonHeight,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.white,
  },
  secondaryButtonText: {
    ...typography.button,
    color: colors.primary,
  },
});
