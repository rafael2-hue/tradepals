import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { Quote } from '../types/quote';
import { Job, ConversationMessage } from '../types/job';
import { EquipmentHighlight } from '../types/detection';
import { saveJob, saveCustomerPushToken } from '../lib/storage';
import { generateUUID, formatGBP } from '../lib/utils';
import { useElectricianContext } from '../hooks/useElectricianContext';
import { sendPushNotification, getDevicePushToken } from '../lib/notifications';
import { ScreenContainer, ScreenHeader, Button, EstimateRangeBar } from '../components/ui';
import { useKeyboard } from '../hooks/useKeyboardVisible';
import { usePostHog } from 'posthog-react-native';
import { trackQuoteCreated, trackJobBooked } from '../lib/analytics';

// SPT-183 — factory takes the live palette so urgency badges swap
// when the user toggles theme.
const buildUrgencyColors = (
  colors: ReturnType<typeof useColors>,
): Record<string, { bg: string; text: string }> => ({
  urgent: { bg: colors.statusBg.error, text: colors.status.error },
  soon: { bg: colors.statusBg.warning, text: colors.status.warning },
  routine: { bg: colors.statusBg.success, text: colors.status.success },
});

export default function QuoteReviewScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const quote: Quote | undefined = route.params?.quote;
  const transcript: ConversationMessage[] = route.params?.transcript || [];
  const equipment: EquipmentHighlight[] = route.params?.equipment || [];
  const source: 'live' | 'manual' | 'voice' = route.params?.source || 'live';
  const customerPhone: string | undefined = route.params?.customerPhone;
  const customerEmail: string | undefined = route.params?.customerEmail;
  // SPT-120 — verified coords from the AddressAutocomplete picker (only
  // set when the customer actually tapped a suggestion in ManualQuote).
  // Threaded onto the Job so saveJob can persist them via set_job_coords.
  const customerLat: number | undefined = route.params?.customerLat;
  const customerLng: number | undefined = route.params?.customerLng;
  const customerAddressVerified: boolean = route.params?.customerAddressVerified === true;
  const [booked, setBooked] = useState(false);
  const [bookLoading, setBookLoading] = useState(false);
  const posthog = usePostHog();
  // SPT-295 — landing on this screen means an AI quote has been
  // generated (voice/manual/live converge here). Fire the funnel event
  // once per mount; the savedRef-style guards below prevent double-save
  // but quote_created is a per-screen-instance metric.
  useEffect(() => {
    trackQuoteCreated(posthog, source);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const jobRef = useRef<Job | null>(null);
  // SPT-65 — guard against React StrictMode double-invocation and any
  // re-mount path that would otherwise insert a fresh `jobs` row each
  // time this screen mounts (was producing 4× / 3× duplicates).
  const savedRef = useRef(false);
  const { electricianId, businessName, contactName, isGuestMode } =
    useElectricianContext();
  const { visible: keyboardUp, height: keyboardHeight } = useKeyboard();

  const urgencyColors = useMemo(() => buildUrgencyColors(colors), [colors]);
  const urgency = quote ? (urgencyColors[quote.urgency ?? 'routine'] || urgencyColors.routine) : urgencyColors.routine;

  // SPT-100 — Build the job locally on mount but do NOT persist it yet.
  // Previously we called saveJob here, which dropped a row into the
  // electrician's Jobs list as soon as the customer reached this screen
  // — leaving them staring at orphan quotes whenever the customer backed
  // out without booking. The save now happens in handleBookJob, so only
  // committed bookings ever hit the database.
  useEffect(() => {
    if (!quote) return;
    if (savedRef.current) return;
    savedRef.current = true;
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
      // SPT-120 — verified address coords (undefined unless the user
      // picked a suggestion).
      customerLat,
      customerLng,
      customerAddressVerified,
    };
    jobRef.current = job;
    console.log('[QuoteReview] Job built (not yet saved) | electricianId:', electricianId, '| guest:', isGuestMode, '| id:', job.id);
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
      // SPT-100 — first persist the job (this is the moment of commit),
      // then register the customer's push token, then notify the
      // electrician. The status is set to 'requested' on the in-memory
      // Job before save so the row lands in the right state in one write
      // — no more dual save+update.
      jobRef.current.paymentStatus = 'requested';
      const ok = await saveJob(jobRef.current, electricianId);
      if (!ok) {
        console.error('[QuoteReview] saveJob FAILED for job:', jobRef.current.id);
        Alert.alert(
          'Booking Failed',
          "Couldn't save your booking. Please try again.",
        );
        return;
      }
      // SPT-295 — customer confirmed the quote and the row is now in
      // the DB with status='requested'. That's the funnel "booked" event.
      trackJobBooked(posthog);

      const customerToken = await getDevicePushToken();
      if (customerToken) {
        saveCustomerPushToken(jobRef.current.id, customerToken);
      }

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
          <Text style={styles.successTitle}>{isGuestMode ? 'Request Sent' : 'Estimate Saved'}</Text>
          <Text style={styles.successMessage}>
            {isGuestMode
              ? `${contactName || 'The electrician'} will review your request and arrange a site visit.`
              : `The estimate is saved on this job. Send it to ${quote.customer_name || 'the customer'} when you're ready.`}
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
                <Ionicons name="chatbox-ellipses-outline" size={18} color={colors.text.primary} />
              }
            />
            <Button variant="payment" title="New Request" onPress={handleNewRequest} />
          </View>
        </View>
      </ScreenContainer>
    );
  }

  // ─── Main Quote View ───
  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader
        title={isGuestMode ? 'Your Quote' : `${quote.customer_name || "Customer"}'s Quote`}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.scrollFlex}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollPadded}
      >
        {/* Total hero — compact. SPT-60: the price range is rendered as a
            green→amber→red threshold bar rather than plain "£low – £high"
            text so the customer reads the spectrum at a glance. */}
        <View style={styles.totalHero}>
          <Text style={styles.totalLabel}>Estimated Total</Text>
          <EstimateRangeBar
            low={quote.total_estimate_low}
            high={quote.total_estimate_high}
            style={styles.totalRangeBar}
          />
          <Text style={styles.customerNameWhite}>{quote.customer_name}</Text>
        </View>

        {/* SPT-168 — customer's own description verbatim. Only present
            on quotes generated via the customer-side flow (the
            electrician's public link). Rendered in speech marks so it
            reads as the customer's own words to the electrician. */}
        {quote.customer_description ? (
          <Text style={styles.customerQuote}>
            “{quote.customer_description}”
          </Text>
        ) : null}

        {/* Estimate badge */}
        <View style={styles.estimateNotice}>
          <Ionicons name="information-circle-outline" size={16} color={colors.text.secondary} />
          <Text style={styles.estimateNoticeText}>
            Estimate only — final price after site visit.
          </Text>
        </View>

        {/* AI-generated summary — same card treatment as the hero, with a
            small grey "AI Quote" label so the customer knows the text was
            drafted by the assistant, not a human. */}
        <View style={styles.aiQuoteCard}>
          <Text style={styles.aiQuoteLabel}>AI Quote</Text>
          <Text style={styles.assessmentBody}>{quote.job_summary}</Text>
        </View>

        {/* Flex spacer — pushes the notes fine-print down to sit just above
            the Book This Job bar so notes reads as a footer caveat. */}
        <View style={{ flex: 1 }} />

        {/* Notes — fine-print footer */}
        {quote.notes ? (
          <Text style={styles.notesCompact}>{quote.notes}</Text>
        ) : null}

        {/* Space for the Book This Job bar */}
        <View style={{ height: 110 }} />
      </ScrollView>

      {/* Book This Job bar — money-moving action, uses payment (blue) variant.
          SPT-56: absolute-positioned; when keyboard is up, shift bottom by
          keyboardHeight so it sits flush on top of the keyboard. */}
      {(
        <View
          style={[
            styles.bookExtension,
            keyboardUp && { bottom: keyboardHeight, paddingBottom: spacing.sm },
          ]}
        >
          <Button
            variant="payment"
            title={
              bookLoading
                ? (isGuestMode ? 'Booking...' : 'Saving...')
                : (isGuestMode ? 'Book This Job' : 'Save Estimate')
            }
            onPress={handleBookJob}
            disabled={bookLoading}
            loading={bookLoading}
            size="lg"
            fullWidth
          />
        </View>
      )}
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  scrollFlex: {
    flex: 1,
  },
  scrollPadded: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },

  // ─── Total hero — compact white card ────────────────────────────────
  totalHero: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.xl,
    marginBottom: spacing.md,
    alignItems: 'center',
    ...shadows.sm,
  },
  totalLabel: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginBottom: spacing.xs,
  },
  // SPT-60 — threshold bar replaces the £low–£high text; spacing matches
  // what the old totalRange text used to claim.
  totalRangeBar: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  customerNameWhite: {
    ...typography.bodySm,
    color: colors.text.secondary,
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

  // SPT-168 — customer's own words, italicised under the price.
  customerQuote: {
    ...typography.body,
    color: colors.text.secondary,
    fontStyle: 'italic',
    lineHeight: 22,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.sm,
  },

  // ─── AI Quote card — same shell as the total hero ──────────
  aiQuoteCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.xl,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  aiQuoteLabel: {
    ...typography.tiny,
    color: colors.text.tertiary,
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  // ─── Assessment ──────────────────────────────────────────
  assessmentBody: {
    ...typography.body,
    color: colors.text.primary,
    lineHeight: 22,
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

  // ─── Notes — fine print above Book bar (SPT-58) ─────────────
  notesCompact: {
    ...typography.tiny,
    color: colors.text.tertiary,
    fontStyle: 'italic',
    lineHeight: 15,
    marginBottom: spacing.sm,
  },

  // ─── Book job bar (above tab pill) ───────────────────────
  bookExtension: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
    backgroundColor: colors.bg.screen,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  bookExtensionKeyboard: {
    paddingBottom: spacing.sm,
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
