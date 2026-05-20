import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator,
  Platform,
  PanResponder,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import type { TextStyle } from 'react-native';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { Button } from '../components/ui';
import { sendReferral } from '../lib/referrals';
import { useKeyboard } from '../hooks/useKeyboardVisible';
import { DEFAULT_REFERRER_COMMISSION_RATE } from '../types/referral';

// SPT-293 polish — pilot of the SF Pro switch on this one screen. The
// app-wide sweep (Inter -> SF Pro across every screen) lives in its
// own backlog ticket. `fontFamily: 'System'` resolves to SF on iOS +
// Roboto on Android — both are the platform-native defaults, which is
// the canonical 'system font' pattern.
const sf = (weight: TextStyle['fontWeight'] = '400'): TextStyle => ({
  fontFamily: 'System',
  fontWeight: weight,
});

/**
 * SPT-41 — pass a lead to another electrician by email.
 *
 * Opened from JobDetailScreen's menu. Two post-success paths:
 * - MATCH: toast "Referred to Dave Sparks. They'll get a notification."
 * - INVITE: toast "Invite sent to dave@example.com. They'll claim this
 *   lead when they join TradePals."
 *
 * Validation is minimal on purpose — the edge function is the source of
 * truth for self-referral, double-referral and paid-job guards.
 */
export default function ReferJobScreen({ route, navigation }: { route: any; navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const jobId: string = route.params?.jobId;
  const jobSummary: string = route.params?.jobSummary ?? 'this lead';
  const customerName: string = route.params?.customerName ?? 'the customer';

  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { visible: keyboardUp, height: keyboardHeight } = useKeyboard();

  // SPT-293 — sender picks the % cut they earn if the lead converts.
  // Default is the legacy 10%; slider + text input both clamp to 1..30.
  const RATE_MIN = 1;
  const RATE_MAX = 30;
  const [commissionPercent, setCommissionPercent] = useState(
    Math.round(DEFAULT_REFERRER_COMMISSION_RATE * 100),
  );
  // Local string buffer for the text input so typing '1' on the way to
  // '10' doesn't immediately clamp + revert. Sync to commissionPercent
  // on blur and on slider drag.
  const [percentInput, setPercentInput] = useState(String(commissionPercent));

  // Slider geometry — track width measured on layout; pageX captured
  // so PanResponder can translate gesture coords into track-relative.
  const [trackWidth, setTrackWidth] = useState(1);
  const trackPageX = useRef(0);
  const trackRef = useRef<View>(null);

  const setPercentFromTrackX = (xWithinTrack: number) => {
    const clamped = Math.max(0, Math.min(trackWidth, xWithinTrack));
    const value = Math.round(RATE_MIN + (clamped / trackWidth) * (RATE_MAX - RATE_MIN));
    setCommissionPercent(value);
    setPercentInput(String(value));
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          setPercentFromTrackX(evt.nativeEvent.pageX - trackPageX.current);
        },
        onPanResponderMove: (evt) => {
          setPercentFromTrackX(evt.nativeEvent.pageX - trackPageX.current);
        },
      }),
    // setPercentFromTrackX closes over state setters which are stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trackWidth],
  );

  const commitPercentInput = () => {
    const parsed = parseInt(percentInput, 10);
    if (!Number.isFinite(parsed)) {
      setPercentInput(String(commissionPercent));
      return;
    }
    const clamped = Math.max(RATE_MIN, Math.min(RATE_MAX, parsed));
    setCommissionPercent(clamped);
    setPercentInput(String(clamped));
  };

  // Thumb position in pixels along the track (0..trackWidth).
  const thumbX = ((commissionPercent - RATE_MIN) / (RATE_MAX - RATE_MIN)) * trackWidth;

  // SPT-293 polish — initials for the lead card avatar (matches the
  // initials-circle pattern used in JobsList rows).
  const initials = customerName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';

  const handleSubmit = async () => {
    const trimmed = email.trim();
    if (!trimmed || !/^\S+@\S+\.\S+$/.test(trimmed)) {
      Alert.alert('Check the email', 'Please enter a valid email address.');
      return;
    }
    if (!jobId) {
      Alert.alert('Missing job', 'Something went wrong — try again from the lead page.');
      return;
    }
    setSubmitting(true);
    const result = await sendReferral({
      jobId,
      refereeEmail: trimmed,
      note,
      commissionRate: commissionPercent / 100,
    });
    setSubmitting(false);

    if (!result.ok) {
      Alert.alert("Couldn't send referral", result.error);
      return;
    }

    if (result.kind === 'assigned') {
      Alert.alert(
        'Referred',
        `${result.referee_name} now has this lead in their Jobs list. We've sent them a notification.`,
        [{ text: 'Done', onPress: () => navigation.goBack() }],
      );
    } else {
      Alert.alert(
        'Invite sent',
        `We've emailed ${result.email} a link. When they sign up for TradePals, this lead will drop straight into their Jobs list — and you'll earn ${commissionPercent}% when they get paid.`,
        [{ text: 'Done', onPress: () => navigation.goBack() }],
      );
    }
  };

  return (
    <View style={styles.root}>
      {/* SPT-206 — sheet-style header. Matches LinkJobPicker / EditCustomer. */}
      <View style={styles.sheetHeader}>
        <Text style={styles.sheetTitle}>Pass to an electrician</Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={10}
          style={styles.closeBtn}
        >
          <Ionicons name="close" size={18} color={colors.text.secondary} />
        </TouchableOpacity>
      </View>

      <View style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* SPT-293 polish — lead card mirrors the JobsList row
              pattern: initials avatar on the left + name and one-line
              job summary on the right. Keeps the visual language
              consistent with where the user just came from. */}
          <View style={styles.leadCard}>
            <View style={styles.leadAvatar}>
              <Text style={styles.leadAvatarText}>{initials}</Text>
            </View>
            <View style={styles.leadBody}>
              <Text style={styles.leadName} numberOfLines={1}>{customerName}</Text>
              <Text style={styles.leadSummary} numberOfLines={2}>{jobSummary}</Text>
            </View>
          </View>

          {/* SPT-293 — sender picks the referrer commission %.
              Promoted above the email + note so it's the first decision
              the user makes (the cut amount drives the conversation
              they'll have outside the app). Centered hero treatment:
              big tappable % up top, slider below, consequence footnote
              underneath. All three live in the same section so the
              cause→effect reads as one unit. */}
          <View style={styles.rateSection}>
            <View style={styles.rateLabelRow}>
              <Text style={styles.rateLabel}>YOUR COMMISSION</Text>
              <Text style={styles.rateLabelHint}>MAX 30%</Text>
            </View>
            <View style={styles.rateHero}>
              <TextInput
                style={styles.rateHeroValue}
                value={percentInput}
                onChangeText={(v) => setPercentInput(v.replace(/[^\d]/g, '').slice(0, 2))}
                onBlur={commitPercentInput}
                onSubmitEditing={commitPercentInput}
                keyboardType="number-pad"
                maxLength={2}
                returnKeyType="done"
                selectTextOnFocus
              />
              <Text style={styles.rateHeroPercent}>%</Text>
            </View>
            <View
              ref={trackRef}
              onLayout={(e) => {
                setTrackWidth(e.nativeEvent.layout.width);
                trackRef.current?.measureInWindow((x) => {
                  trackPageX.current = x;
                });
              }}
              style={styles.sliderTrack}
              {...panResponder.panHandlers}
            >
              <View style={styles.sliderTrackBg} />
              <View style={[styles.sliderFill, { width: thumbX }]} />
              <View style={[styles.sliderThumb, { left: thumbX - 14 }]} />
            </View>
            <Text style={styles.rateFootnote}>
              You'll earn <Text style={styles.rateFootnoteBold}>{commissionPercent}%</Text> when the customer pays.
            </Text>
          </View>

          <Text style={[styles.label, { marginTop: spacing.xl }]}>ELECTRICIAN'S EMAIL</Text>
          <View style={styles.inputWrap}>
            <Ionicons
              name="mail-outline"
              size={18}
              color={colors.text.tertiary}
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.inputWithIcon}
              value={email}
              onChangeText={setEmail}
              placeholder="them@example.com"
              placeholderTextColor={colors.text.tertiary}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <Text style={styles.helper}>
            On TradePals already? Lead lands instantly. New? We invite them.
          </Text>

          <Text style={[styles.label, { marginTop: spacing.xl }]}>NOTE</Text>
          <TextInput
            style={[styles.input, styles.noteInput]}
            value={note}
            onChangeText={setNote}
            placeholder="Optional — e.g. fairly straightforward, customer is in on Tuesdays."
            placeholderTextColor={colors.text.tertiary}
            multiline
            textAlignVertical="top"
          />

          {/* SPT-230 - The footer is position:absolute and overlays the
              bottom of the ScrollView. This spacer reserves footer
              clearance and grows by keyboardHeight when the keyboard
              is up (because the footer also lifts that far). */}
          <View style={{ height: keyboardUp ? keyboardHeight + 120 : 120 }} />
        </ScrollView>

        <View
          style={[
            styles.footer,
            keyboardUp && { paddingBottom: keyboardHeight + spacing.sm },
          ]}
        >
          <Button
            title={submitting ? 'Sending…' : 'Send referral'}
            variant="payment"
            size="lg"
            fullWidth
            onPress={handleSubmit}
            loading={submitting}
            disabled={submitting}
            iconLeft={submitting ? undefined : <Ionicons name="arrow-forward" size={18} color={colors.white} />}
          />
        </View>
      </View>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg.card,
  },
  // SPT-206 — sheet-style header. Mirrors LinkJobPicker / EditCustomer.
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  sheetTitle: {
    ...typography.h3,
    ...sf('600'),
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
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
  },
  // SPT-293 polish — lead card matches the JobsList row pattern so the
  // user reads it as "this is the lead being passed" without thinking.
  leadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  leadAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leadAvatarText: {
    ...typography.label,
    ...sf('600'),
    color: colors.text.secondary,
    fontSize: 15,
  },
  leadBody: {
    flex: 1,
  },
  leadName: {
    ...typography.h3,
    ...sf('600'),
    color: colors.text.primary,
    marginBottom: 2,
  },
  leadSummary: {
    ...typography.bodySm,
    ...sf('400'),
    color: colors.text.secondary,
  },
  label: {
    ...typography.overline,
    ...sf('600'),
    color: colors.text.tertiary,
    marginBottom: spacing.sm,
    letterSpacing: 1.2,
  },
  // SPT-293 polish — email field gets an icon prefix so it visually
  // matches iOS form patterns. Note input stays plain since it's a
  // multiline body with placeholder text doing the labelling.
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    minHeight: layout.inputHeight,
  },
  inputIcon: {
    marginRight: spacing.sm,
  },
  inputWithIcon: {
    ...typography.body,
    ...sf('400'),
    color: colors.text.primary,
    flex: 1,
    paddingVertical: spacing.md + 2,
  },
  input: {
    ...typography.body,
    ...sf('400'),
    color: colors.text.primary,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
    minHeight: layout.inputHeight,
  },
  noteInput: {
    minHeight: 96,
    paddingTop: spacing.md,
  },
  helper: {
    ...typography.caption,
    ...sf('400'),
    color: colors.text.tertiary,
    lineHeight: 18,
    marginTop: spacing.sm,
  },
  // SPT-293 — referrer commission % picker. Centered hero layout: big
  // tappable % on top, slider full-width below. Blue fill marks this
  // as a money-moving control (per colors.payment design rule).
  rateSection: {
    marginTop: spacing.xl,
    alignItems: 'center',
  },
  // SPT-293 polish — label row spans the full section width so the
  // 'MAX 30%' hint can sit right-aligned, balancing the left-aligned
  // section title.
  rateLabelRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  rateLabel: {
    ...typography.overline,
    ...sf('600'),
    color: colors.text.tertiary,
    letterSpacing: 1.2,
  },
  rateLabelHint: {
    ...typography.overline,
    color: colors.text.tertiary,
    letterSpacing: 1.2,
    opacity: 0.55,
  },
  // SPT-293 polish — vertical balance: marginTop matches the gap below
  // (marginBottom + the slider track's 14pt internal top padding so
  // the number sits visually equidistant between the label row above
  // and the blue line below.
  rateHero: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  rateHeroValue: {
    fontSize: 56,
    ...sf('700'),
    color: colors.text.primary,
    letterSpacing: -1.5,
    // Sized to comfortably fit '30' (the cap). Explicit height so the
    // glyph has room (iOS clips tall TextInputs without one). Centered
    // so the cursor sits middle when empty + selectTextOnFocus
    // replaces the value on tap. Subtle bg.input background signals
    // 'tap to type' — the static % label sits outside the box.
    minWidth: 110,
    height: 76,
    textAlign: 'center',
    padding: 0,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
  },
  rateHeroPercent: {
    fontSize: 32,
    ...sf('500'),
    color: colors.text.tertiary,
    letterSpacing: -0.5,
    marginLeft: spacing.xs,
  },
  sliderTrack: {
    alignSelf: 'stretch',
    height: 32,
    justifyContent: 'center',
  },
  sliderTrackBg: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border.light,
  },
  sliderFill: {
    position: 'absolute',
    left: 0,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.payment,
  },
  // Heavier drop shadow so the thumb lifts off the white sheet bg
  // — the prior shadows.button (opacity 0.08) was disappearing.
  sliderThumb: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.bg.card,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 4,
  },
  // SPT-293 polish — green fee card swapped for a subtle inline caption
  // sitting just under the slider. The % is the same colour as the
  // slider fill (payment blue) so eye flows: hero number -> slider ->
  // confirmation sentence without a heavy banner breaking the rhythm.
  rateFootnote: {
    ...typography.caption,
    ...sf('400'),
    color: colors.text.tertiary,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  rateFootnoteBold: {
    ...sf('600'),
    color: colors.payment,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 34,
    backgroundColor: colors.bg.screen,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
});
