import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
import { shadows } from '../constants/shadows';
import { Quote } from '../types/quote';
import { Job, ConversationMessage } from '../types/job';
import { EquipmentHighlight } from '../types/detection';
import { saveJob, updateJobPaymentStatus } from '../lib/storage';
import { generateUUID } from '../lib/utils';
import { useElectricianContext } from '../hooks/useElectricianContext';
import { createPaymentIntent } from '../lib/stripe';
import { sendPushNotification } from '../lib/notifications';
import { ScreenContainer, ScreenHeader, Button, Divider } from '../components/ui';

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
  const source: 'live' | 'manual' | 'voice' = route.params?.source || 'live';
  const testMode: boolean = route.params?.testMode === true;
  const customerPhone: string | undefined = route.params?.customerPhone;
  const customerEmail: string | undefined = route.params?.customerEmail;
  const [depositHeld, setDepositHeld] = useState(false);
  const [holdLoading, setHoldLoading] = useState(false);
  const jobRef = useRef<Job | null>(null);
  const { electricianId, businessName, isGuestMode, calloutFee } =
    useElectricianContext();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const urgency = quote ? (urgencyColors[quote.urgency ?? 'routine'] || urgencyColors.routine) : urgencyColors.routine;

  const depositAmount = calloutFee;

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
      customerPhone,
      customerEmail,
    };
    jobRef.current = job;
    console.log('[QuoteReview] Saving job | electricianId:', electricianId, '| guest:', isGuestMode, '| id:', job.id);
    if (electricianId) {
      saveJob(job, electricianId).then((ok) => {
        if (!ok) {
          console.error('[QuoteReview] saveJob FAILED for job:', job.id);
          return;
        }
        console.log('[QuoteReview] Job saved successfully');

        // Notify electrician that a new quote was generated
        const sourceLabel = source === 'live' ? 'Live Session' : source === 'voice' ? 'Voice Quote' : 'Manual Quote';
        sendPushNotification(
          electricianId,
          'New Quote Generated',
          `${quote.customer_name} requested a quote via ${sourceLabel}: ${quote.job_summary.slice(0, 80)}`,
          { jobId: job.id, source },
        );
      });
    } else {
      console.warn('[QuoteReview] No electricianId — job NOT saved');
    }
  }, []);

  if (!quote) {
    return (
      <ScreenContainer scroll={false} edges={['top']}>
        <View style={styles.errorContainer}>
          <View style={styles.errorIconCircle}>
            <Ionicons name="alert-circle-outline" size={32} color={colors.status.error} />
          </View>
          <Text style={styles.errorTitle}>Quote Not Found</Text>
          <Text style={styles.errorMessage}>
            The quote data could not be loaded. Please go back and try again.
          </Text>
          <Button title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </ScreenContainer>
    );
  }

  const handlePayDeposit = async () => {
    if (!jobRef.current || !electricianId) return;

    setHoldLoading(true);
    try {
      const { clientSecret, paymentIntentId, commissionAmount, commissionRate } =
        await createPaymentIntent(
          depositAmount,
          jobRef.current.id,
          electricianId,
        );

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

      const { error: presentError } = await presentPaymentSheet();

      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Alert.alert('Payment Error', presentError.message);
        }
        setHoldLoading(false);
        return;
      }

      setDepositHeld(true);
      jobRef.current.paymentStatus = 'captured';
      jobRef.current.amountPaid = depositAmount;
      jobRef.current.commissionAmount = commissionAmount;
      jobRef.current.commissionRate = commissionRate;

      if (electricianId) {
        sendPushNotification(
          electricianId,
          'Callout Fee Paid',
          `${quote.customer_name} paid a \u00A3${depositAmount.toLocaleString()} callout fee for: ${quote.job_summary.slice(0, 60)}`,
          { jobId: jobRef.current.id },
        );
      }

      await updateJobPaymentStatus(
        jobRef.current.id,
        'captured',
        paymentIntentId,
        depositAmount,
        commissionAmount,
        commissionRate,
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
      <ScreenContainer scroll={false} edges={['top']}>
        <View style={styles.successContainer}>
          <View style={styles.successCircle}>
            <Ionicons name="checkmark" size={36} color={colors.white} />
          </View>
          <Text style={styles.successTitle}>Callout Fee Paid</Text>
          <Text style={styles.successMessage}>
            Your callout fee has been paid successfully. An electrician will be in
            touch within 24 hours to arrange the work.
          </Text>
          <Text style={styles.successAmount}>
            {'\u00A3'}
            {depositAmount.toLocaleString()}
          </Text>

          <View style={styles.successActions}>
            <Button
              variant="outline"
              title="Share Your Experience"
              onPress={() =>
                navigation.navigate('Feedback', {
                  jobId: jobRef.current?.id,
                  electricianId,
                })
              }
              iconLeft={
                <Ionicons name="chatbox-ellipses-outline" size={18} color={colors.primary} />
              }
            />
            <Button title="New Request" onPress={handleNewRequest} />
          </View>
        </View>
      </ScreenContainer>
    );
  }

  // ─── Main Quote View ─── Navy total hero + sticky deposit bar
  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader title="Your Quote" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.scrollFlex}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollPadded}
      >
        {/* Navy hero card with total */}
        <View style={styles.totalHero}>
          <View style={styles.totalHeroMeta}>
            <View style={[styles.urgencyBadge, { backgroundColor: urgency.bg }]}>
              <Text style={[styles.urgencyText, { color: urgency.text }]}>
                {(quote.urgency || 'routine').charAt(0).toUpperCase() + (quote.urgency || 'routine').slice(1)}
              </Text>
            </View>
            <Text style={styles.timestampWhite}>{quote.timestamp}</Text>
          </View>
          <Text style={styles.customerNameWhite}>For {quote.customer_name}</Text>
          <Text style={styles.totalLabel}>Estimated Total</Text>
          <Text style={styles.totalRange}>
            {'\u00A3'}{quote.total_estimate_low.toLocaleString()} {'\u2013'} {'\u00A3'}{quote.total_estimate_high.toLocaleString()}
          </Text>
        </View>

        {/* Assessment card with left amber border */}
        <View style={styles.assessmentCard}>
          <Text style={styles.assessmentLabel}>ASSESSMENT</Text>
          <Text style={styles.assessmentBody}>{quote.job_summary}</Text>
        </View>

        {/* Breakdown table with alternating row colors */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>BREAKDOWN</Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.colDescription]}>Description</Text>
            <Text style={[styles.tableHeaderText, styles.colHours]}>Hours</Text>
            <Text style={[styles.tableHeaderText, styles.colCost]}>Cost</Text>
          </View>
          {quote.line_items.map((item, i) => (
            <View key={i} style={[styles.tableRow, i % 2 === 1 && styles.tableRowAlt]}>
              <Text style={[styles.tableCell, styles.colDescription]}>{item.description}</Text>
              <Text style={[styles.tableCellMono, styles.colHours]}>{item.estimated_hours}h</Text>
              <Text style={[styles.tableCellMono, styles.colCost]}>{'\u00A3'}{item.estimated_cost.toLocaleString()}</Text>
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

        {/* Test Mode Banner */}
        {testMode && (
          <View style={styles.testModeSection}>
            <View style={styles.testModeHeader}>
              <Ionicons name="flask-outline" size={20} color={colors.status.warning} />
              <Text style={styles.testModeTitle}>Test Quote</Text>
            </View>
            <Text style={styles.testModeDesc}>
              This is a preview of what your customers will see. No job was created and no payment will be taken.
            </Text>
            <Button title="Back to Settings" onPress={() => navigation.popToTop()} />
          </View>
        )}

        {/* Space for floating callout bar + tab pill */}
        <View style={{ height: !testMode ? 200 : 100 }} />
      </ScrollView>

      {/* Callout fee extension — grows out of the tab pill */}
      {!testMode && (
        <View style={styles.calloutExtension}>
          <Text style={styles.calloutFeeText} numberOfLines={1}>
            Callout Fee{' '}
            <Text style={styles.calloutFeeAmount}>{'\u00A3'}{depositAmount.toLocaleString()}</Text>
          </Text>
          <Button
            title={holdLoading ? '...' : 'Pay'}
            onPress={handlePayDeposit}
            disabled={holdLoading}
            loading={holdLoading}
            size="sm"
            fullWidth={false}
            style={{ paddingHorizontal: 36 }}
            iconLeft={
              !holdLoading ? (
                <Ionicons name="card" size={14} color={colors.text.inverse} />
              ) : undefined
            }
            iconRight={
              !holdLoading ? (
                <Ionicons name="chevron-forward" size={14} color={colors.text.inverse} />
              ) : undefined
            }
          />
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollFlex: {
    flex: 1,
  },
  scrollPadded: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },

  // ─── Navy hero card ──────────────────────────────────────
  totalHero: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginBottom: spacing.xl,
    alignItems: 'center',
    ...shadows.lg,
  },
  totalHeroMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: spacing.md,
  },
  urgencyBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
  },
  urgencyText: {
    ...typography.captionBold,
  },
  timestampWhite: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.7)',
  },
  customerNameWhite: {
    ...typography.body,
    color: 'rgba(255,255,255,0.7)',
    marginBottom: spacing.lg,
  },
  totalLabel: {
    ...typography.overline,
    color: 'rgba(255,255,255,0.7)',
    marginBottom: spacing.sm,
  },
  totalRange: {
    ...typography.display,
    color: colors.white,
  },

  // ─── Assessment card with amber border ──────────────────
  assessmentCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.md,
    padding: layout.cardPadding,
    borderLeftWidth: 4,
    borderLeftColor: colors.accent,
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  assessmentLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.sm,
  },
  assessmentBody: {
    ...typography.body,
    color: colors.text.primary,
    lineHeight: 24,
  },

  // ─── Sections ────────────────────────────────────────────
  section: {
    marginBottom: spacing.xl,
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

  // ─── Table with alternating rows ─────────────────────────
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
    alignItems: 'flex-start',
  },
  tableRowAlt: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.xs,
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

  // ─── Disclaimer ──────────────────────────────────────────
  disclaimer: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
    marginBottom: spacing.xxl,
    lineHeight: 20,
  },

  // ─── Callout fee bar (detached, above tab pill) ────────
  calloutExtension: {
    position: 'absolute',
    bottom: 108,
    left: 44,
    right: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.sm,
    ...shadows.md,
  },
  calloutFeeText: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
  calloutFeeAmount: {
    ...typography.labelSm,
    color: colors.text.primary,
    fontWeight: '700',
  },

  // ─── Test Mode ────────────────────────────────────────────
  testModeSection: {
    backgroundColor: colors.statusBg.warning,
    borderRadius: radii.md,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.xl,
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

  // ─── Success State ────────────────────────────────────────
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding + spacing.lg,
  },
  successCircle: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    backgroundColor: colors.status.success,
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

  // ─── Error State ──────────────────────────────────────────
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding + spacing.lg,
  },
  errorIconCircle: {
    width: 64,
    height: 64,
    borderRadius: radii.pill,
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
