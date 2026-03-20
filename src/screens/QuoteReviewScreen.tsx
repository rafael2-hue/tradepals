import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { Quote } from '../types/quote';
import { Job, ConversationMessage } from '../types/job';
import { EquipmentHighlight } from '../types/detection';
import { saveJob, updateJobPaymentStatus, saveCustomerPushToken } from '../lib/storage';
import { generateUUID } from '../lib/utils';
import { useElectricianContext } from '../hooks/useElectricianContext';
import { sendPushNotification, getDevicePushToken } from '../lib/notifications';
import { ScreenContainer, ScreenHeader, Button } from '../components/ui';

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
  const [booked, setBooked] = useState(false);
  const [bookLoading, setBookLoading] = useState(false);
  const jobRef = useRef<Job | null>(null);
  const { electricianId, businessName, contactName, isGuestMode } =
    useElectricianContext();

  const urgency = quote ? (urgencyColors[quote.urgency ?? 'routine'] || urgencyColors.routine) : urgencyColors.routine;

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
      quoteStage: 'estimate',
      invoiceStatus: 'none',
    };
    jobRef.current = job;
    console.log('[QuoteReview] Saving job | electricianId:', electricianId, '| guest:', isGuestMode, '| id:', job.id);
    if (electricianId) {
      saveJob(job, electricianId).then(async (ok) => {
        if (!ok) {
          console.error('[QuoteReview] saveJob FAILED for job:', job.id);
          return;
        }
        console.log('[QuoteReview] Job saved successfully');

        // Register customer's push token on the job for in-app notifications
        const customerToken = await getDevicePushToken();
        if (customerToken) {
          saveCustomerPushToken(job.id, customerToken);
          console.log('[QuoteReview] Customer push token saved');
        }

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

  const handleBookJob = async () => {
    if (!jobRef.current || !electricianId) return;

    setBookLoading(true);
    try {
      jobRef.current.paymentStatus = 'requested';
      await updateJobPaymentStatus(jobRef.current.id, 'requested');

      sendPushNotification(
        electricianId,
        'Job Booking Request',
        `${quote.customer_name} wants to book: ${quote.job_summary.slice(0, 60)}`,
        { jobId: jobRef.current.id },
      );

      setBooked(true);
    } catch (err: any) {
      Alert.alert(
        'Booking Failed',
        err.message || 'Something went wrong. Please try again.',
      );
    } finally {
      setBookLoading(false);
    }
  };

  const handleNewRequest = () => {
    navigation.popToTop();
  };

  // ─── Success State ─────────────────────────────────────────
  if (booked) {
    return (
      <ScreenContainer scroll={false} edges={['top']}>
        <View style={styles.successContainer}>
          <View style={styles.successCircle}>
            <Ionicons name="checkmark" size={36} color={colors.white} />
          </View>
          <Text style={styles.successTitle}>Request Sent</Text>
          <Text style={styles.successMessage}>
            {contactName || 'The electrician'} will review your request and arrange a site visit.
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

  // ─── Main Quote View ───
  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader title="Your Quote" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.scrollFlex}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollPadded}
      >
        {/* Total hero — compact */}
        <View style={styles.totalHero}>
          <Text style={styles.totalLabel}>Estimated Total</Text>
          <Text style={styles.totalRange}>
            {'\u00A3'}{quote.total_estimate_low.toLocaleString()} {'\u2013'} {'\u00A3'}{quote.total_estimate_high.toLocaleString()}
          </Text>
          <Text style={styles.customerNameWhite}>{quote.customer_name}</Text>
        </View>

        {/* Estimate badge */}
        <View style={styles.estimateNotice}>
          <Ionicons name="information-circle-outline" size={16} color={colors.text.secondary} />
          <Text style={styles.estimateNoticeText}>
            Estimate only — final price after site visit.
          </Text>
        </View>

        {/* What's needed — compact summary */}
        <Text style={styles.assessmentBody}>{quote.job_summary}</Text>

        {/* Line items — clean list */}
        {quote.line_items.map((item, i) => (
          <View key={i} style={styles.lineItemRow}>
            <Text style={styles.lineItemDesc} numberOfLines={1}>{item.description}</Text>
            <Text style={styles.lineItemCost}>{'\u00A3'}{item.estimated_cost.toLocaleString()}</Text>
          </View>
        ))}

        {/* Notes — only if short */}
        {quote.notes ? (
          <Text style={styles.notesCompact}>{quote.notes}</Text>
        ) : null}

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

        {/* Space for floating bar + tab pill */}
        <View style={{ height: !testMode ? 200 : 100 }} />
      </ScrollView>

      {/* Book This Job bar */}
      {!testMode && (
        <View style={styles.bookExtension}>
          <Button
            title={bookLoading ? 'Booking...' : 'Book This Job'}
            onPress={handleBookJob}
            disabled={bookLoading}
            loading={bookLoading}
            size="sm"
            fullWidth
            iconLeft={
              !bookLoading ? (
                <Ionicons name="calendar-outline" size={14} color={colors.text.inverse} />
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

  // ─── Total hero — compact ────────────────────────────────
  totalHero: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    padding: spacing.xl,
    marginBottom: spacing.md,
    alignItems: 'center',
    ...shadows.lg,
  },
  totalLabel: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: spacing.xs,
  },
  totalRange: {
    ...typography.display,
    color: colors.white,
    marginBottom: spacing.xs,
  },
  customerNameWhite: {
    ...typography.bodySm,
    color: 'rgba(255,255,255,0.5)',
  },

  // ─── Estimate notice ───────────────────────────────────────
  estimateNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.statusBg.info,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.lg,
  },
  estimateNoticeText: {
    ...typography.caption,
    color: colors.text.secondary,
    flex: 1,
  },

  // ─── Assessment ──────────────────────────────────────────
  assessmentBody: {
    ...typography.body,
    color: colors.text.primary,
    lineHeight: 22,
    marginBottom: spacing.lg,
  },

  // ─── Line items — clean rows ──────────────────────────────
  lineItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  lineItemDesc: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.md,
  },
  lineItemCost: {
    ...typography.label,
    color: colors.text.primary,
  },

  // ─── Notes compact ────────────────────────────────────────
  notesCompact: {
    ...typography.caption,
    color: colors.text.secondary,
    fontStyle: 'italic',
    marginTop: spacing.lg,
    lineHeight: 20,
  },

  // ─── Book job bar (above tab pill) ───────────────────────
  bookExtension: {
    position: 'absolute',
    bottom: 108,
    left: 44,
    right: 44,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.sm,
    ...shadows.md,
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
