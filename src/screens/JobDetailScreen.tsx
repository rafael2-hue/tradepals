import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  FlatList,
  Modal,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, Button, Divider } from '../components/ui';
import PartCard from '../components/ui/PartCard';
import { Job, QuoteStage } from '../types/job';
import { Quote } from '../types/quote';
import { useAuth } from '../contexts/AuthContext';
import { updateJobPaymentStatus } from '../lib/storage';
import { sendInvoice } from '../lib/stripe';
import { sendPushNotification } from '../lib/notifications';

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

const statusLabel: Record<string, { label: string; color: string; bg: string }> = {
  unpaid: { label: 'Estimate Sent', color: colors.text.tertiary, bg: colors.bg.input },
  requested: { label: 'Requested', color: colors.status.info, bg: colors.statusBg.info },
  accepted: { label: 'Accepted', color: colors.status.success, bg: colors.statusBg.success },
  invoiced: { label: 'Invoice Sent', color: colors.status.warning, bg: colors.statusBg.warning },
  paid: { label: 'Paid', color: colors.status.success, bg: colors.statusBg.success },
  held: { label: 'Deposit Held', color: colors.status.info, bg: colors.statusBg.info },
  captured: { label: 'Deposit Paid', color: colors.status.success, bg: colors.statusBg.success },
  released: { label: 'Completed', color: colors.status.success, bg: colors.statusBg.success },
  refunded: { label: 'Refunded', color: colors.status.error, bg: colors.statusBg.error },
};

export default function JobDetailScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const { user, aiTraining } = useAuth();
  const passedJob: Job | undefined = route.params?.job;
  const [job, setJob] = useState<Job | null>(passedJob ?? null);
  const [conversationOpen, setConversationOpen] = useState(false);
  const [invoiceModalVisible, setInvoiceModalVisible] = useState(false);
  const [invoiceAmount, setInvoiceAmount] = useState('');
  const [invoiceSending, setInvoiceSending] = useState(false);

  const preferredSupplier = aiTraining?.preferred_supplier ?? undefined;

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
  const ps = statusLabel[job.paymentStatus] || statusLabel.unpaid;
  const hasOfficialQuote = !!job.officialQuote;
  const activeQuote: Quote = job.officialQuote ?? job.quote;

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const handleAcceptJob = async () => {
    await updateJobPaymentStatus(job.id, 'accepted');
    setJob({ ...job, paymentStatus: 'accepted' });
  };

  const handleCreateOfficialQuote = () => {
    navigation.navigate('OfficialQuote', { job });
  };

  const handleSendInvoice = async () => {
    if (!invoiceAmount || !user?.id) return;
    const amount = parseFloat(invoiceAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid invoice amount.');
      return;
    }
    setInvoiceSending(true);
    try {
      const result = await sendInvoice(
        job.id,
        user.id,
        amount,
        job.quote.customer_name,
        job.customerEmail,
        job.customerPhone,
        (job.officialQuote ?? job.quote).job_summary,
      );
      setJob({
        ...job,
        paymentStatus: 'invoiced',
        invoiceAmount: amount,
        invoiceStatus: 'sent',
        commissionRate: result.commissionRate,
        commissionAmount: result.commissionAmount,
      });
      setInvoiceModalVisible(false);
      Alert.alert(
        'Invoice Sent',
        `Invoice for \u00A3${amount.toLocaleString()} sent.\nPayment link created for the customer.`,
      );
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to send invoice. Please try again.');
    }
    setInvoiceSending(false);
  };

  const handleRemindCustomer = () => {
    if (!job.customerPhone && !job.customerEmail) {
      Alert.alert('No Contact Info', 'No phone number or email is available for this customer.');
      return;
    }
    navigation.navigate('Reminder', { job });
  };

  // Button logic
  const showAcceptButton = job.paymentStatus === 'requested';
  const showCreateOfficialButton = !hasOfficialQuote && (job.paymentStatus === 'accepted' || job.paymentStatus === 'requested');
  const showInvoiceButton = hasOfficialQuote && job.invoiceStatus === 'none' && (job.paymentStatus === 'accepted' || job.paymentStatus === 'requested');
  const showRemindButton = job.paymentStatus === 'invoiced';

  const renderQuoteSection = (quote: Quote, label: string, isOfficial: boolean) => (
    <View style={styles.section}>
      <View style={styles.quoteLabelRow}>
        <Text style={styles.sectionTitle}>{label}</Text>
        {isOfficial && (
          <View style={styles.officialBadge}>
            <Ionicons name="checkmark-circle" size={12} color={colors.status.success} />
            <Text style={styles.officialBadgeText}>Official</Text>
          </View>
        )}
      </View>

      {/* AI Description */}
      {quote.ai_description && (
        <View style={styles.aiDescCard}>
          <Text style={styles.aiDescLabel}>AI INTERPRETATION</Text>
          <Text style={styles.aiDescText}>{quote.ai_description}</Text>
        </View>
      )}

      <Text style={styles.jobSummary}>{quote.job_summary}</Text>

      {/* Breakdown table */}
      <View style={styles.tableHeader}>
        <Text style={[styles.tableHeaderText, styles.colDescription]}>Description</Text>
        <Text style={[styles.tableHeaderText, styles.colHours]}>Hours</Text>
        <Text style={[styles.tableHeaderText, styles.colCost]}>Cost</Text>
      </View>
      {quote.line_items.map((item, i) => (
        <View key={i} style={[styles.tableRow, i % 2 === 1 && styles.tableRowAlt]}>
          <Text style={[styles.tableCell, styles.colDescription]}>{item.description}</Text>
          <Text style={[styles.tableCell, styles.colHours]}>{item.estimated_hours}h</Text>
          <Text style={[styles.tableCell, styles.colCost]}>
            {'\u00A3'}{item.estimated_cost.toLocaleString()}
          </Text>
        </View>
      ))}

      {quote.notes ? (
        <Text style={styles.notesText}>{quote.notes}</Text>
      ) : null}
    </View>
  );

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
        {/* Payment Status Card */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment</Text>
          <View style={styles.paymentCard}>
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>Status</Text>
              <View style={[styles.statusPill, { backgroundColor: ps.bg }]}>
                <Text style={[styles.statusPillText, { color: ps.color }]}>{ps.label}</Text>
              </View>
            </View>
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>Quote Stage</Text>
              <Text style={styles.paymentValue}>
                {hasOfficialQuote ? 'Official Quote' : 'Estimate Only'}
              </Text>
            </View>
            {job.invoiceAmount != null && (
              <View style={styles.paymentRow}>
                <Text style={styles.paymentLabel}>Invoice Amount</Text>
                <Text style={styles.paymentValue}>
                  {'\u00A3'}{job.invoiceAmount.toLocaleString()}
                </Text>
              </View>
            )}
            {job.invoiceStatus === 'paid' && job.commissionAmount != null && (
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
                    {'\u00A3'}{((job.invoiceAmount ?? 0) - job.commissionAmount).toLocaleString()}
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

        {/* Total pill — shows official or estimate */}
        <View style={styles.totalPill}>
          <Text style={styles.totalPillLabel}>
            {hasOfficialQuote ? 'Official Total' : 'Estimate'}
          </Text>
          <Text style={styles.totalPillRange}>
            {hasOfficialQuote
              ? `\u00A3${activeQuote.total_estimate_high.toLocaleString()}`
              : `\u00A3${job.quote.total_estimate_low.toLocaleString()} \u2013 \u00A3${job.quote.total_estimate_high.toLocaleString()}`}
          </Text>
        </View>

        {/* Create Official Quote CTA */}
        {showCreateOfficialButton && (
          <TouchableOpacity
            style={styles.createOfficialCta}
            onPress={handleCreateOfficialQuote}
            activeOpacity={0.7}
          >
            <View style={styles.ctaIconCircle}>
              <Ionicons name="create-outline" size={24} color={colors.accent} />
            </View>
            <View style={styles.ctaTextBlock}>
              <Text style={styles.ctaTitle}>Create Official Quote</Text>
              <Text style={styles.ctaDesc}>
                You've visited the site. Finalise the quote with accurate pricing, tasks, and parts.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.text.tertiary} />
          </TouchableOpacity>
        )}

        {/* Official Quote (if exists) — shown first */}
        {hasOfficialQuote && renderQuoteSection(job.officialQuote!, 'Official Quote', true)}

        {/* Original Estimate — always shown */}
        {renderQuoteSection(job.quote, hasOfficialQuote ? 'Original Estimate' : 'Quote Breakdown', false)}

        {/* Parts / Materials from active quote */}
        {activeQuote.materials && activeQuote.materials.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Parts Needed</Text>
            <FlatList
              data={activeQuote.materials}
              keyExtractor={(_, i) => `mat-${i}`}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.md }}
              renderItem={({ item }) => (
                <PartCard
                  material={item}
                  preferredSupplier={preferredSupplier}
                  allocationLabel={
                    job.partsAllocation?.[item.name] === 'electrician'
                      ? 'You absorb'
                      : 'Customer pays'
                  }
                />
              )}
            />
          </View>
        )}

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

        {/* Conversation — collapsible */}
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

        <View style={{ height: 200 }} />
      </ScrollView>

      {/* Floating action buttons */}
      {showAcceptButton && (
        <View style={styles.floatingCard}>
          <Button
            title="Accept Job"
            size="sm"
            onPress={handleAcceptJob}
            iconLeft={<Ionicons name="checkmark-circle-outline" size={14} color={colors.white} />}
          />
        </View>
      )}
      {showInvoiceButton && (
        <View style={styles.floatingCard}>
          <Button
            title="Send Invoice + Payment Link"
            size="sm"
            onPress={() => {
              const defaultAmount = job.officialQuote?.total_estimate_high ?? job.quote.total_estimate_high;
              setInvoiceAmount(defaultAmount ? defaultAmount.toString() : '');
              setInvoiceModalVisible(true);
            }}
            iconLeft={<Ionicons name="receipt-outline" size={14} color={colors.white} />}
          />
        </View>
      )}
      {showRemindButton && (
        <View style={styles.floatingCard}>
          <Button
            title="Remind Customer"
            size="sm"
            onPress={handleRemindCustomer}
            iconLeft={<Ionicons name="notifications-outline" size={14} color={colors.white} />}
          />
        </View>
      )}

      {/* Invoice Modal */}
      <Modal
        visible={invoiceModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setInvoiceModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Send Invoice</Text>
            <Text style={styles.modalSubtitle}>
              {job.quote.customer_name} — {(job.officialQuote ?? job.quote).job_summary.slice(0, 60)}
            </Text>
            <Text style={styles.modalHint}>
              Customer will receive the invoice + payment link via email & SMS.
            </Text>
            <View style={styles.modalInputRow}>
              <Text style={styles.modalCurrency}>{'\u00A3'}</Text>
              <TextInput
                style={styles.modalInput}
                value={invoiceAmount}
                onChangeText={setInvoiceAmount}
                keyboardType="decimal-pad"
                placeholder="Amount"
                placeholderTextColor={colors.text.tertiary}
                autoFocus
              />
            </View>
            <View style={styles.modalActions}>
              <Button
                variant="outline"
                title="Cancel"
                onPress={() => setInvoiceModalVisible(false)}
                size="sm"
              />
              <Button
                title={invoiceSending ? 'Sending...' : 'Send Invoice'}
                onPress={handleSendInvoice}
                loading={invoiceSending}
                size="sm"
              />
            </View>
          </View>
        </View>
      </Modal>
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
  scrollFlex: { flex: 1 },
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

  // Total pill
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

  // Create Official Quote CTA
  createOfficialCta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.statusBg.warning,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  ctaIconCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  ctaTextBlock: { flex: 1 },
  ctaTitle: {
    ...typography.label,
    color: colors.text.primary,
    marginBottom: 2,
  },
  ctaDesc: {
    ...typography.caption,
    color: colors.text.secondary,
    lineHeight: 18,
  },

  // Quote label row
  quoteLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  officialBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.statusBg.success,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  officialBadgeText: {
    ...typography.captionBold,
    color: colors.status.success,
    fontSize: 10,
  },

  // AI description
  aiDescCard: {
    backgroundColor: colors.bg.card,
    borderLeftWidth: 4,
    borderLeftColor: colors.accent,
    borderRadius: radii.md,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  aiDescLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.xs,
    fontSize: 10,
  },
  aiDescText: {
    ...typography.bodySm,
    color: colors.text.secondary,
    lineHeight: 20,
    fontStyle: 'italic',
  },

  // Sections
  section: { marginBottom: spacing.xl },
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
  colDescription: { flex: 1, paddingRight: spacing.sm },
  colHours: { width: 50, textAlign: 'center' },
  colCost: { width: 70, textAlign: 'right' },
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
  equipmentInfo: { flex: 1, marginRight: spacing.md },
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
  messageRow: { gap: spacing.xs },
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

  // Floating card
  floatingCard: {
    position: 'absolute',
    bottom: 108,
    left: 44,
    right: 44,
  },

  // Invoice Modal
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    backgroundColor: colors.bg.card,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: layout.cardPadding + spacing.md,
    paddingBottom: spacing.xxxl,
  },
  modalTitle: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  modalSubtitle: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  modalHint: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginBottom: spacing.xl,
    lineHeight: 18,
  },
  modalInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xl,
    height: 56,
  },
  modalCurrency: {
    ...typography.h2,
    color: colors.text.secondary,
    marginRight: spacing.sm,
  },
  modalInput: {
    ...typography.h2,
    color: colors.text.primary,
    flex: 1,
    paddingVertical: 0,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
});
