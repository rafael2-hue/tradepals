import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
// Try to import Stripe (unavailable in Expo Go)
let useStripe: any = () => ({ initPaymentSheet: async () => ({ error: { message: 'Stripe unavailable in Expo Go' } }), presentPaymentSheet: async () => ({ error: { message: 'Stripe unavailable in Expo Go' } }) });
try {
  useStripe = require('@stripe/stripe-react-native').useStripe;
} catch {
  console.log('[QuoteReview] Stripe not available (Expo Go mode)');
}
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { Quote } from '../types/quote';
import { Job, ConversationMessage } from '../types/job';
import { EquipmentHighlight } from '../types/detection';
import { saveJob, updateJobPaymentStatus } from '../lib/storage';
import { generateUUID } from '../lib/utils';
import { useElectricianContext } from '../hooks/useElectricianContext';
import { calculateDeposit, createPaymentIntent } from '../lib/stripe';
import { sendPushNotification } from '../lib/notifications';

const urgencyColors: Record<string, { bg: string; text: string }> = {
  urgent: { bg: colors.statusBg.error, text: colors.status.error },
  soon: { bg: colors.statusBg.warning, text: colors.status.warning },
  routine: { bg: colors.statusBg.success, text: colors.status.success },
};

export default function QuoteReviewScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const quote: Quote | undefined = route.params?.quote;
  const transcript: ConversationMessage[] = route.params?.transcript || [];
  const equipment: EquipmentHighlight[] = route.params?.equipment || [];
  const source: 'live' | 'manual' = route.params?.source || 'live';
  const testMode: boolean = route.params?.testMode === true;
  const [depositHeld, setDepositHeld] = useState(false);
  const [holdLoading, setHoldLoading] = useState(false);
  const jobRef = useRef<Job | null>(null);
  const { electricianId, businessName, isGuestMode, depositType, depositValue } =
    useElectricianContext();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const urgency = quote ? (urgencyColors[quote.urgency ?? 'routine'] || urgencyColors.routine) : urgencyColors.routine;

  const depositAmount = quote
    ? calculateDeposit(quote.total_estimate_low, depositType, depositValue)
    : 0;

  useEffect(() => {
    if (!quote || testMode) return;
    const job: Job = {
      id: generateUUID(),
      conversation: transcript,
      quote,
      equipment,
      paymentStatus: 'unpaid',
      createdAt: Date.now(),
      source,
    };
    jobRef.current = job;
    if (electricianId) saveJob(job, electricianId);
  }, []);

  if (!quote) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.errorContainer}>
          <View style={styles.errorIconCircle}>
            <Ionicons name="alert-circle-outline" size={32} color={colors.status.error} />
          </View>
          <Text style={styles.errorTitle}>Quote Not Found</Text>
          <Text style={styles.errorMessage}>
            The quote data could not be loaded. Please go back and try again.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.primaryButton}
            activeOpacity={0.8}
          >
            <Text style={styles.primaryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleHoldDeposit = async () => {
    if (!jobRef.current || !electricianId) return;

    setHoldLoading(true);
    try {
      // 1. Create a PaymentIntent on the server (authorise only, no charge)
      const { clientSecret, paymentIntentId } = await createPaymentIntent(
        depositAmount,
        jobRef.current.id,
        electricianId,
      );

      // 2. Initialise the Stripe payment sheet
      const { error: initError } = await initPaymentSheet({
        paymentIntentClientSecret: clientSecret,
        merchantDisplayName: businessName || 'QuotePilot',
        defaultBillingDetails: {
          name: quote.customer_name || 'Customer',
        },
      });

      if (initError) {
        Alert.alert('Payment Error', initError.message);
        setHoldLoading(false);
        return;
      }

      // 3. Present the payment sheet to the customer
      const { error: presentError } = await presentPaymentSheet();

      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Alert.alert('Payment Error', presentError.message);
        }
        setHoldLoading(false);
        return;
      }

      // 4. Payment authorised — update job status
      setDepositHeld(true);
      jobRef.current.paymentStatus = 'held';
      jobRef.current.amountPaid = depositAmount;

      // 5. Notify the electrician
      if (electricianId) {
        sendPushNotification(
          electricianId,
          'New Deposit Received',
          `${quote.customer_name} placed a \u00A3${depositAmount.toLocaleString()} deposit for: ${quote.job_summary.slice(0, 60)}`,
          { jobId: jobRef.current.id },
        );
      }

      await updateJobPaymentStatus(
        jobRef.current.id,
        'held',
        paymentIntentId,
        depositAmount,
      );
    } catch (err: any) {
      Alert.alert(
        'Payment Failed',
        err.message || 'Something went wrong. Please try again.',
      );
    } finally {
      setHoldLoading(false);
    }
  };

  const handleNewRequest = () => {
    navigation.popToTop();
  };

  // ─── Success State ─────────────────────────────────────────
  if (depositHeld) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.successContainer}>
          <View style={styles.successCircle}>
            <Ionicons name="checkmark" size={36} color={colors.white} />
          </View>
          <Text style={styles.successTitle}>Deposit Held</Text>
          <Text style={styles.successMessage}>
            Your card has been authorised for the amount below. You won't be
            charged until the work is complete. An electrician will be in touch
            within 24 hours.
          </Text>
          <Text style={styles.successAmount}>
            {'\u00A3'}
            {depositAmount.toLocaleString()}
          </Text>

          <View style={styles.successActions}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() =>
                navigation.navigate('Feedback', {
                  jobId: jobRef.current?.id,
                  electricianId,
                })
              }
              activeOpacity={0.7}
            >
              <Ionicons name="chatbox-ellipses-outline" size={18} color={colors.primary} style={{ marginRight: spacing.sm }} />
              <Text style={styles.secondaryButtonText}>Share Your Experience</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleNewRequest}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryButtonText}>New Request</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ─── Main Quote View ───────────────────────────────────────
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.6}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Your Quote</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Urgency + Timestamp Row */}
        <View style={styles.metaRow}>
          <View style={[styles.urgencyBadge, { backgroundColor: urgency.bg }]}>
            <Text style={[styles.urgencyText, { color: urgency.text }]}>
              {(quote.urgency || 'routine').charAt(0).toUpperCase() + (quote.urgency || 'routine').slice(1)}
            </Text>
          </View>
          <Text style={styles.timestamp}>{quote.timestamp}</Text>
        </View>

        {/* Customer Name */}
        <Text style={styles.customerName}>
          For {quote.customer_name}
        </Text>

        {/* Total Estimate — prominent */}
        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>Estimated Total</Text>
          <Text style={styles.totalRange}>
            {'\u00A3'}
            {quote.total_estimate_low.toLocaleString()} {'\u2013'} {'\u00A3'}
            {quote.total_estimate_high.toLocaleString()}
          </Text>
        </View>

        {/* Assessment */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>ASSESSMENT</Text>
          <Text style={styles.sectionBody}>{quote.job_summary}</Text>
        </View>

        {/* Line Items / Breakdown */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>BREAKDOWN</Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.colDescription]}>
              Description
            </Text>
            <Text style={[styles.tableHeaderText, styles.colHours]}>
              Hours
            </Text>
            <Text style={[styles.tableHeaderText, styles.colCost]}>
              Cost
            </Text>
          </View>
          {quote.line_items.map((item, i) => (
            <View key={i} style={styles.tableRow}>
              <Text style={[styles.tableCell, styles.colDescription]}>
                {item.description}
              </Text>
              <Text style={[styles.tableCellMono, styles.colHours]}>
                {item.estimated_hours}h
              </Text>
              <Text style={[styles.tableCellMono, styles.colCost]}>
                {'\u00A3'}
                {item.estimated_cost.toLocaleString()}
              </Text>
            </View>
          ))}
        </View>

        {/* Notes */}
        {quote.notes ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>NOTES</Text>
            <Text style={styles.sectionBody}>{quote.notes}</Text>
          </View>
        ) : null}

        {/* Disclaimer */}
        <Text style={styles.disclaimer}>
          * This is an estimate based on visual assessment via camera. Final
          pricing may vary following an on-site inspection.
        </Text>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Test Mode Banner or Deposit Hold */}
        {testMode ? (
          <View style={styles.testModeSection}>
            <View style={styles.testModeHeader}>
              <Ionicons name="flask-outline" size={20} color={colors.status.warning} />
              <Text style={styles.testModeTitle}>Test Quote</Text>
            </View>
            <Text style={styles.testModeDesc}>
              This is a preview of what your customers will see. No job was created and no payment will be taken.
            </Text>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => navigation.popToTop()}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryButtonText}>Back to Settings</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.paymentSection}>
            <Text style={styles.depositHeading}>
              Deposit: {'\u00A3'}{depositAmount.toLocaleString()}
            </Text>
            <Text style={styles.paymentNote}>
              Your card will be authorised for {'\u00A3'}
              {depositAmount.toLocaleString()}. You won't be charged
              until the work is complete.
            </Text>

            <TouchableOpacity
              style={[styles.primaryButton, holdLoading && styles.buttonDisabled]}
              onPress={handleHoldDeposit}
              disabled={holdLoading}
              activeOpacity={0.8}
            >
              <View style={styles.buttonInner}>
                <Ionicons name="card" size={20} color={colors.text.inverse} style={{ marginRight: spacing.sm }} />
                <Text style={styles.primaryButtonText}>
                  {holdLoading ? 'Processing...' : `Hold \u00A3${depositAmount.toLocaleString()} Deposit`}
                </Text>
              </View>
            </TouchableOpacity>

            <View style={styles.secureRow}>
              <Ionicons name="lock-closed-outline" size={14} color={colors.text.tertiary} style={{ marginRight: spacing.xs }} />
              <Text style={styles.paymentSecure}>
                Secure payment. The hold will be released if the job is cancelled.
              </Text>
            </View>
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

  // ─── Header ─────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.label,
    color: colors.text.primary,
  },

  // ─── Scroll ─────────────────────────────────────────────
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
  },

  // ─── Meta Row ───────────────────────────────────────────
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  urgencyBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
  },
  urgencyText: {
    ...typography.captionBold,
  },
  timestamp: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
  customerName: {
    ...typography.body,
    color: colors.text.secondary,
    marginBottom: spacing.xl,
  },

  // ─── Total Card ─────────────────────────────────────────
  totalCard: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.lg,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    marginBottom: layout.sectionGap,
  },
  totalLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.sm,
  },
  totalRange: {
    ...typography.display,
    color: colors.text.primary,
  },

  // ─── Sections ───────────────────────────────────────────
  section: {
    marginBottom: layout.sectionGap,
  },
  sectionLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.md,
  },
  sectionBody: {
    ...typography.body,
    color: colors.text.primary,
    lineHeight: 24,
  },

  // ─── Table ──────────────────────────────────────────────
  tableHeader: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.default,
  },
  tableHeaderText: {
    ...typography.labelSm,
    color: colors.text.secondary,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
    alignItems: 'flex-start',
  },
  tableCell: {
    ...typography.bodySm,
    color: colors.text.primary,
  },
  tableCellMono: {
    ...typography.bodySm,
    color: colors.text.secondary,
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

  // ─── Disclaimer ─────────────────────────────────────────
  disclaimer: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
    marginBottom: spacing.xxl,
    lineHeight: 20,
  },

  // ─── Divider ────────────────────────────────────────────
  divider: {
    height: 1,
    backgroundColor: colors.border.light,
    marginBottom: layout.sectionGap,
  },

  // ─── Payment Section ───────────────────────────────────
  paymentSection: {
    alignItems: 'center',
  },
  depositHeading: {
    ...typography.h1,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  paymentNote: {
    ...typography.bodySm,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
    lineHeight: 22,
  },
  secureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  paymentSecure: {
    ...typography.caption,
    color: colors.text.tertiary,
  },

  // ─── Buttons ────────────────────────────────────────────
  primaryButton: {
    backgroundColor: colors.primary,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    paddingHorizontal: spacing.xl,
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
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.white,
    alignSelf: 'stretch',
    paddingHorizontal: spacing.xl,
  },
  secondaryButtonText: {
    ...typography.button,
    color: colors.primary,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // ─── Test Mode ──────────────────────────────────────────
  testModeSection: {
    backgroundColor: colors.statusBg.warning,
    borderRadius: radii.md,
    padding: spacing.xl,
    alignItems: 'center',
  },
  testModeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  testModeTitle: {
    ...typography.h3,
    color: colors.status.warning,
  },
  testModeDesc: {
    ...typography.bodySm,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
    lineHeight: 22,
  },

  // ─── Success State ──────────────────────────────────────
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding + spacing.lg,
  },
  successCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  successTitle: {
    ...typography.displaySm,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  successMessage: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.xl,
  },
  successAmount: {
    ...typography.display,
    color: colors.text.primary,
    marginBottom: spacing.xxxl,
  },
  successActions: {
    alignSelf: 'stretch',
    gap: spacing.md,
  },

  // ─── Error State ────────────────────────────────────────
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding + spacing.lg,
  },
  errorIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.statusBg.error,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  errorTitle: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  errorMessage: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: layout.sectionGap,
    lineHeight: 24,
  },
});
