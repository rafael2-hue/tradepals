import React, { useState, useMemo } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { Button } from '../components/ui';
import { sendReferral } from '../lib/referrals';
import { useKeyboard } from '../hooks/useKeyboardVisible';
import { DEFAULT_REFERRER_COMMISSION_RATE } from '../types/referral';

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

  const commissionPercent = Math.round(DEFAULT_REFERRER_COMMISSION_RATE * 100);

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
    const result = await sendReferral({ jobId, refereeEmail: trimmed, note });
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
          <View style={styles.summaryCard}>
            <Text style={styles.summaryOverline}>Lead</Text>
            <Text style={styles.summaryName}>{customerName}</Text>
            <Text style={styles.summaryBody} numberOfLines={3}>{jobSummary}</Text>
          </View>

          <Text style={styles.label}>Electrician's email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="them@example.com"
            placeholderTextColor={colors.text.tertiary}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
          />

          <Text style={styles.helper}>
            If they're already on TradePals, this lead lands in their Jobs list instantly. If not, we'll invite them and they'll claim it when they join.
          </Text>

          <Text style={[styles.label, { marginTop: spacing.xl }]}>Note (optional)</Text>
          <TextInput
            style={[styles.input, styles.noteInput]}
            value={note}
            onChangeText={setNote}
            placeholder="e.g. Good first job, fairly straightforward."
            placeholderTextColor={colors.text.tertiary}
            multiline
            textAlignVertical="top"
          />

          <View style={styles.feeCard}>
            <Ionicons name="cash-outline" size={20} color={colors.status.success} />
            <Text style={styles.feeText}>
              You earn <Text style={styles.feeBold}>{commissionPercent}%</Text> of the final invoice when they get paid.
            </Text>
          </View>

          {/* SPT-230 - The footer is position:absolute and overlays the
              bottom of the ScrollView, so the green feeCard above used to
              be partially hidden behind the Send button. This spacer
              reserves footer-clearance and grows by keyboardHeight when
              the keyboard is up (because the footer also lifts that far). */}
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
  summaryCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  summaryOverline: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.xs,
  },
  summaryName: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  summaryBody: {
    ...typography.bodySm,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  label: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.sm,
  },
  input: {
    ...typography.body,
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
    color: colors.text.tertiary,
    lineHeight: 18,
    marginTop: spacing.sm,
  },
  feeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.statusBg.success,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginTop: spacing.xl,
  },
  feeText: {
    ...typography.bodySm,
    color: colors.text.primary,
    flex: 1,
    lineHeight: 20,
  },
  feeBold: {
    fontFamily: 'Inter_700Bold',
    color: colors.status.success,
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
