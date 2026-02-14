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
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 }}>
          <Ionicons name="alert-circle-outline" size={48} color="#C62828" />
          <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text.primary, marginTop: 16, marginBottom: 8 }}>
            Unable to Load Feedback
          </Text>
          <Text style={{ fontSize: 15, color: colors.text.secondary, textAlign: 'center', marginBottom: 24 }}>
            Missing job or electrician information. Please go back and try again.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={{ backgroundColor: colors.accent, paddingVertical: 14, paddingHorizontal: 32, borderRadius: 12 }}
          >
            <Text style={{ fontSize: 17, fontWeight: '600', color: colors.white }}>Go Back</Text>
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
        <View style={styles.thankYou}>
          <Ionicons name="heart" size={48} color={colors.status.success} />
          <Text style={styles.thankYouTitle}>Thank you!</Text>
          <Text style={styles.thankYouSub}>
            Your feedback helps us improve the quoting experience.
          </Text>
          <TouchableOpacity
            style={styles.doneButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.doneButtonText}>Done</Text>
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
        >
          <Text style={styles.title}>How was your experience?</Text>
          <Text style={styles.subtitle}>
            Quick feedback helps us improve quotes for everyone.
          </Text>

          {/* Question 1: Quote Accuracy */}
          <View style={styles.questionSection}>
            <Text style={styles.questionText}>
              How accurate was the quote?
            </Text>
            <View style={styles.optionsRow}>
              {accuracyOptions.map((opt) => {
                const selected = accuracy === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.optionChip,
                      selected && styles.optionChipSelected,
                    ]}
                    onPress={() => setAccuracy(opt.value)}
                  >
                    <Ionicons
                      name={opt.icon as any}
                      size={20}
                      color={selected ? colors.white : colors.text.secondary}
                    />
                    <Text
                      style={[
                        styles.optionLabel,
                        selected && styles.optionLabelSelected,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Question 2: AI Helpfulness */}
          <View style={styles.questionSection}>
            <Text style={styles.questionText}>
              Was the AI able to assist you?
            </Text>
            <View style={styles.optionsRow}>
              {helpfulnessOptions.map((opt) => {
                const selected = helpfulness === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.optionChip,
                      selected && styles.optionChipSelected,
                    ]}
                    onPress={() => setHelpfulness(opt.value)}
                  >
                    <Ionicons
                      name={opt.icon as any}
                      size={20}
                      color={selected ? colors.white : colors.text.secondary}
                    />
                    <Text
                      style={[
                        styles.optionLabel,
                        selected && styles.optionLabelSelected,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Question 3: Free text */}
          <View style={styles.questionSection}>
            <Text style={styles.questionText}>
              Anything we could improve? (optional)
            </Text>
            <TextInput
              style={styles.textInput}
              value={freeText}
              onChangeText={setFreeText}
              placeholder="Tell us what could be better..."
              placeholderTextColor={colors.text.tertiary}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          {/* Submit */}
          <TouchableOpacity
            style={[
              styles.submitButton,
              (!canSubmit || submitting) && styles.submitButtonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={!canSubmit || submitting}
          >
            <Text style={styles.submitButtonText}>
              {submitting ? 'Submitting...' : 'Submit Feedback'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.skipButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.primary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: colors.text.secondary,
    lineHeight: 22,
    marginBottom: 32,
  },
  questionSection: {
    marginBottom: 28,
  },
  questionText: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: 12,
  },
  optionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  optionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.bg.grouped,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  optionChipSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.text.primary,
  },
  optionLabelSelected: {
    color: colors.white,
  },
  textInput: {
    backgroundColor: colors.bg.grouped,
    borderRadius: 12,
    padding: 16,
    fontSize: 15,
    color: colors.text.primary,
    minHeight: 100,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  submitButton: {
    backgroundColor: colors.accent,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.white,
  },
  skipButton: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  skipText: {
    fontSize: 15,
    color: colors.text.secondary,
  },
  thankYou: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  thankYouTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text.primary,
    marginTop: 16,
    marginBottom: 8,
  },
  thankYouSub: {
    fontSize: 15,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  doneButton: {
    backgroundColor: colors.accent,
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 12,
  },
  doneButtonText: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.white,
  },
});
