import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { submitFeedback, QuoteFeedback } from '../lib/feedback';
import { ScreenContainer, Divider, AppTextInput, Button } from '../components/ui';

type AccuracyRating = QuoteFeedback['quote_accuracy_rating'];
type HelpfulnessRating = QuoteFeedback['ai_helpfulness_rating'];

const accuracyOptions: { value: AccuracyRating; label: string; icon: string }[] = [
  { value: 'very_accurate', label: 'Very accurate', icon: 'checkmark-circle' },
  { value: 'somewhat_accurate', label: 'Somewhat', icon: 'remove-circle' },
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
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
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
      <ScreenContainer scroll={false} edges={['top']}>
        <View style={styles.errorContainer}>
          <View style={styles.errorIconCircle}>
            <Ionicons name="alert-circle-outline" size={32} color={colors.status.error} />
          </View>
          <Text style={styles.errorTitle}>Unable to Load Feedback</Text>
          <Text style={styles.errorSub}>
            Missing job or electrician information.{'\n'}Please go back and try again.
          </Text>
          <Button title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </ScreenContainer>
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

  // Success state — full navy bg with white checkmark
  if (submitted) {
    return (
      <SafeAreaView style={styles.successSafeArea} edges={['top', 'bottom']}>
        <View style={styles.successContainer}>
          <View style={styles.successIconCircle}>
            <Ionicons name="checkmark" size={40} color={colors.primary} />
          </View>
          <Text style={styles.successTitle}>Thank you!</Text>
          <Text style={styles.successSub}>
            Your feedback helps us improve{'\n'}the quoting experience.
          </Text>
          <Button
            title="Done"
            onPress={() => navigation.goBack()}
            style={{ backgroundColor: colors.accent, width: '100%' }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <ScreenContainer
      keyboardAvoiding
      edges={['top']}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Navy header strip */}
      <View style={styles.headerStrip}>
        <Text style={styles.headerStripTitle}>Share Your Feedback</Text>
      </View>

      {/* Question 1: Quote Accuracy */}
      <View style={styles.questionSection}>
        <Text style={styles.questionLabel}>Quote accuracy</Text>
        <Text style={styles.questionHint}>How close was the quote to expectations?</Text>
        {/* Horizontal 3-button row */}
        <View style={styles.optionsRow}>
          {accuracyOptions.map((opt) => {
            const selected = accuracy === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[styles.optionButton, selected && styles.optionButtonSelected]}
                onPress={() => setAccuracy(opt.value)}
                activeOpacity={0.7}
               accessibilityRole="button">
                <Ionicons
                  name={opt.icon as any}
                  size={20}
                  color={selected ? colors.white : colors.text.tertiary}
                />
                <Text style={[styles.optionButtonText, selected && styles.optionButtonTextSelected]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <Divider style={{ marginBottom: spacing.xl }} />

      {/* Question 2: AI Helpfulness */}
      <View style={styles.questionSection}>
        <Text style={styles.questionLabel}>AI helpfulness</Text>
        <Text style={styles.questionHint}>Was the AI assistant able to help you?</Text>
        <View style={styles.optionsRow}>
          {helpfulnessOptions.map((opt) => {
            const selected = helpfulness === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[styles.optionButton, selected && styles.optionButtonSelected]}
                onPress={() => setHelpfulness(opt.value)}
                activeOpacity={0.7}
               accessibilityRole="button">
                <Ionicons
                  name={opt.icon as any}
                  size={20}
                  color={selected ? colors.white : colors.text.tertiary}
                />
                <Text style={[styles.optionButtonText, selected && styles.optionButtonTextSelected]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <Divider style={{ marginBottom: spacing.xl }} />

      {/* Question 3: Free text with speech bubble icon */}
      <View style={styles.questionSection}>
        <View style={styles.freeTextHeader}>
          <Ionicons name="chatbubble-outline" size={18} color={colors.text.tertiary} />
          <Text style={styles.questionLabel}>Anything else?</Text>
        </View>
        <Text style={styles.questionHint}>Optional — tell us what could be better</Text>
        <AppTextInput
          value={freeText}
          onChangeText={setFreeText}
          placeholder="Share your thoughts..."
          multiline
          numberOfLines={4}
          containerStyle={{ minHeight: 120 }}
        />
      </View>

      {/* Actions */}
      <View style={styles.actionSection}>
        <Button
          title="Submit Feedback"
          onPress={handleSubmit}
          loading={submitting}
          disabled={!canSubmit}
        />
        <Button
          title="Skip"
          variant="ghost"
          onPress={() => navigation.goBack()}
        />
      </View>

      <View style={{ height: spacing.xxxl }} />
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  scrollContent: {
    paddingTop: 0,
    paddingBottom: spacing.xxxl,
  },

  // Navy header strip
  headerStrip: {
    backgroundColor: colors.primary,
    marginHorizontal: -layout.screenPadding,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.xl,
    marginBottom: spacing.xxl,
  },
  headerStripTitle: {
    ...typography.h2,
    color: colors.white,
  },

  // Questions
  questionSection: {
    marginBottom: spacing.xl,
  },
  questionLabel: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  questionHint: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    marginBottom: spacing.lg,
  },

  // Horizontal 3-button row
  optionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  optionButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.bg.input,
    gap: spacing.sm,
  },
  optionButtonSelected: {
    backgroundColor: colors.primary,
  },
  optionButtonText: {
    ...typography.caption,
    color: colors.text.primary,
    textAlign: 'center',
  },
  optionButtonTextSelected: {
    color: colors.white,
  },

  // Free text header
  freeTextHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },

  // Actions
  actionSection: {
    marginTop: spacing.xl,
    gap: spacing.sm,
  },

  // Success state — full navy bg
  successSafeArea: {
    flex: 1,
    backgroundColor: colors.primary,
  },
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  successIconCircle: {
    width: 80,
    height: 80,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  successTitle: {
    ...typography.display,
    color: colors.white,
    marginBottom: spacing.sm,
  },
  successSub: {
    ...typography.body,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.xxxl,
  },

  // Error state
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  errorIconCircle: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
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
