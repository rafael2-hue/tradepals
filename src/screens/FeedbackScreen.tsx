import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { submitFeedback, QuoteFeedback } from '../lib/feedback';

type AccuracyRating = QuoteFeedback['quote_accuracy_rating'];
type HelpfulnessRating = QuoteFeedback['ai_helpfulness_rating'];

const accuracyOptions: { value: AccuracyRating; label: string; icon: string }[] = [
  { value: 'very_accurate', label: 'Very accurate', icon: 'checkmark-circle' },
  { value: 'somewhat_accurate', label: 'Somewhat accurate', icon: 'remove-circle' },
  { value: 'not_accurate', label: 'Not accurate', icon: 'close-circle' },
];

const helpfulnessOptions: { value: HelpfulnessRating; label: string; icon: string }[] = [
  { value: 'yes', label: 'Yes', icon: 'thumbs-up' },
  { value: 'partially', label: 'Partially', icon: 'hand-right' },
  { value: 'no', label: 'No', icon: 'thumbs-down' },
];

export default function FeedbackScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const params = route.params as { jobId?: string; electricianId?: string } | undefined;
  const jobId = params?.jobId;
  const electricianId = params?.electricianId;

  const [accuracy, setAccuracy] = useState<AccuracyRating | null>(null);
  const [helpfulness, setHelpfulness] = useState<HelpfulnessRating | null>(null);
  const [freeText, setFreeText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const canSubmit = accuracy !== null && helpfulness !== null && !!jobId && !!electricianId;

  if (!jobId || !electricianId) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.errorContainer}>
          <View style={styles.errorIconCircle}>
            <Ionicons name="alert-circle-outline" size={32} color={colors.status.error} />
          </View>
          <Text style={styles.errorTitle}>Unable to Load Feedback</Text>
          <Text style={styles.errorSub}>
            Missing job or electrician information.{'\n'}Please go back and try again.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    const result = await submitFeedback({
      job_id: jobId,
      electrician_id: electricianId,
      quote_accuracy_rating: accuracy!,
      ai_helpfulness_rating: helpfulness!,
      free_text_feedback: freeText.trim() || undefined,
    });
    setSubmitting(false);

    if (result.success) {
      setSubmitted(true);
    } else {
      Alert.alert('Error', 'Failed to submit feedback. Please try again.');
    }
  };

  if (submitted) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.successContainer}>
          <View style={styles.successIconCircle}>
            <Ionicons name="checkmark" size={36} color={colors.text.inverse} />
          </View>
          <Text style={styles.successTitle}>Thank you!</Text>
          <Text style={styles.successSub}>
            Your feedback helps us improve{'\n'}the quoting experience.
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.primaryButtonText}>Done</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.headerSection}>
            <Text style={styles.overline}>FEEDBACK</Text>
            <Text style={styles.title}>How was your{'\n'}experience?</Text>
            <Text style={styles.subtitle}>
              Quick feedback helps us improve quotes for everyone.
            </Text>
          </View>

          {/* Question 1: Quote Accuracy */}
          <View style={styles.questionSection}>
            <Text style={styles.questionLabel}>Quote accuracy</Text>
            <Text style={styles.questionHint}>How close was the quote to expectations?</Text>
            <View style={styles.optionsColumn}>
              {accuracyOptions.map((opt) => {
                const selected = accuracy === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.optionCard,
                      selected && styles.optionCardSelected,
                    ]}
                    onPress={() => setAccuracy(opt.value)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.optionIconCircle, selected && styles.optionIconCircleSelected]}>
                      <Ionicons
                        name={opt.icon as any}
                        size={20}
                        color={selected ? colors.text.inverse : colors.text.tertiary}
                      />
                    </View>
                    <Text
                      style={[
                        styles.optionLabel,
                        selected && styles.optionLabelSelected,
                      ]}
                    >
                      {opt.label}
                    </Text>
                    {selected && (
                      <View style={styles.selectedCheck}>
                        <Ionicons name="checkmark" size={16} color={colors.text.inverse} />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Divider */}
          <View style={styles.divider} />

          {/* Question 2: AI Helpfulness */}
          <View style={styles.questionSection}>
            <Text style={styles.questionLabel}>AI helpfulness</Text>
            <Text style={styles.questionHint}>Was the AI assistant able to help you?</Text>
            <View style={styles.optionsColumn}>
              {helpfulnessOptions.map((opt) => {
                const selected = helpfulness === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.optionCard,
                      selected && styles.optionCardSelected,
                    ]}
                    onPress={() => setHelpfulness(opt.value)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.optionIconCircle, selected && styles.optionIconCircleSelected]}>
                      <Ionicons
                        name={opt.icon as any}
                        size={20}
                        color={selected ? colors.text.inverse : colors.text.tertiary}
                      />
                    </View>
                    <Text
                      style={[
                        styles.optionLabel,
                        selected && styles.optionLabelSelected,
                      ]}
                    >
                      {opt.label}
                    </Text>
                    {selected && (
                      <View style={styles.selectedCheck}>
                        <Ionicons name="checkmark" size={16} color={colors.text.inverse} />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Divider */}
          <View style={styles.divider} />

          {/* Question 3: Free text */}
          <View style={styles.questionSection}>
            <Text style={styles.questionLabel}>Anything else?</Text>
            <Text style={styles.questionHint}>Optional -- tell us what could be better</Text>
            <TextInput
              style={styles.textInput}
              value={freeText}
              onChangeText={setFreeText}
              placeholder="Share your thoughts..."
              placeholderTextColor={colors.text.tertiary}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          {/* Actions */}
          <View style={styles.actionSection}>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                styles.submitButton,
                (!canSubmit || submitting) && styles.buttonDisabled,
              ]}
              onPress={handleSubmit}
              disabled={!canSubmit || submitting}
            >
              <Text style={styles.primaryButtonText}>
                {submitting ? 'Submitting...' : 'Submit Feedback'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.ghostButton}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.ghostButtonText}>Skip</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: spacing.xxxl }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },

  // ── Header ──
  headerSection: {
    marginBottom: spacing.xxxl,
  },
  overline: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.md,
  },
  title: {
    ...typography.display,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    lineHeight: 24,
  },

  // ── Questions ──
  questionSection: {
    marginBottom: spacing.xxl,
  },
  questionLabel: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  questionHint: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    marginBottom: spacing.lg,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border.light,
    marginBottom: spacing.xxl,
  },

  // ── Option cards ──
  optionsColumn: {
    gap: spacing.sm,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.bg.input,
    borderWidth: 1.5,
    borderColor: 'transparent',
    gap: spacing.md,
  },
  optionCardSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  optionIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.border.default,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionIconCircleSelected: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  optionLabel: {
    ...typography.label,
    color: colors.text.primary,
    flex: 1,
  },
  optionLabelSelected: {
    color: colors.text.inverse,
  },
  selectedCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Text input ──
  textInput: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    ...typography.body,
    color: colors.text.primary,
    minHeight: 120,
    borderWidth: 1.5,
    borderColor: colors.border.default,
  },

  // ── Actions ──
  actionSection: {
    marginTop: spacing.xl,
    gap: spacing.sm,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  submitButton: {
    width: '100%',
  },
  primaryButtonText: {
    ...typography.button,
    color: colors.text.inverse,
  },
  buttonDisabled: {
    opacity: 0.35,
  },
  ghostButton: {
    height: layout.buttonHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostButtonText: {
    ...typography.button,
    color: colors.text.tertiary,
  },

  // ── Success state ──
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  successIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  successTitle: {
    ...typography.display,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  successSub: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.xxxl,
  },

  // ── Error state ──
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  errorIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.statusBg.error,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  errorTitle: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  errorSub: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.xxxl,
  },
});
