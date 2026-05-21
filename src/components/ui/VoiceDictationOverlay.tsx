import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import LiveWaveform from './LiveWaveform';

// SPT-161 — single source of truth for the voice dictation surface used
// by OfficialQuoteScreen (invoice voice mode), the standalone Voice
// Quote flow, and the new manual quote authoring screen. Visual spec
// matches the reference screenshot the user shared: "Listening..."
// headline, subtitle, waveform, white transcript card, MM:SS timer,
// big green Done pill. Keeping the layout in one place so the three
// surfaces never drift visually.

type VoiceState = {
  isRecording: boolean;
  isProcessing: boolean;
  amplitude: number;
  transcript: string;
  partialTranscript: string;
  duration: number;
  error: string | null;
  startRecording: () => void | Promise<void>;
  finish: () => void | Promise<unknown>;
};

type Props = {
  voice: VoiceState;
  // Subtitle under the "Listening..." headline. Defaults to the invoice copy
  // because that's the most-used surface; voice-quote screens can override.
  hint?: string;
  // Optional offset from the top of the parent. OfficialQuoteScreen sits
  // below a 52-pt header; standalone screens render the overlay full-bleed.
  topOffset?: number;
  // Hide the bottom Done button — for screens that have their own action
  // bar (e.g. paired with a Cancel link).
  hideDoneButton?: boolean;
};

export default function VoiceDictationOverlay({
  voice,
  hint,
  topOffset = 0,
  hideDoneButton = false,
}: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const headline = voice.isProcessing
    ? 'Processing...'
    : voice.isRecording
      ? 'Listening...'
      : 'Tap to start dictating';

  const subtitle =
    hint ??
    (voice.isRecording
      ? 'Describe the job, tasks, costs, and materials'
      : voice.isProcessing
        ? 'Parsing your dictation'
        : 'Press the mic button below to begin');

  const transcriptText = voice.transcript
    + (voice.partialTranscript ? ` ${voice.partialTranscript}` : '');

  return (
    <View style={[styles.overlay, { top: topOffset }]}>
      <View style={styles.content}>
        <Text style={styles.title}>{headline}</Text>
        <Text style={styles.hint}>{subtitle}</Text>

        {voice.isRecording && (
          <LiveWaveform amplitude={voice.amplitude} isActive={voice.isRecording} />
        )}

        {voice.isProcessing && (
          <ActivityIndicator
            size="large"
            color={colors.payment}
            style={{ marginVertical: spacing.xl }}
          />
        )}

        {transcriptText.trim().length > 0 && (
          <View style={styles.transcriptCard}>
            <Text style={styles.transcriptText}>{transcriptText}</Text>
          </View>
        )}

        {voice.error && <Text style={styles.errorText}>{voice.error}</Text>}

        {voice.isRecording && (
          <Text style={styles.duration}>
            {Math.floor(voice.duration / 60).toString().padStart(2, '0')}:
            {(voice.duration % 60).toString().padStart(2, '0')}
          </Text>
        )}
      </View>

      {!hideDoneButton && (
        <View style={styles.actions}>
          {!voice.isRecording && !voice.isProcessing && (
            <TouchableOpacity
              style={styles.micButton}
              onPress={voice.startRecording}
              activeOpacity={0.7}
             accessibilityRole="button">
              <Ionicons name="mic" size={32} color={colors.white} />
            </TouchableOpacity>
          )}
          {voice.isRecording && (
            <TouchableOpacity
              style={styles.doneButton}
              onPress={voice.finish}
              activeOpacity={0.7}
             accessibilityRole="button">
              <Ionicons name="checkmark" size={24} color={colors.white} />
              <Text style={styles.doneText}>Done</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.bg.screen,
    zIndex: 10,
    justifyContent: 'space-between',
    paddingBottom: 140,
  },
  content: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xxxl,
    alignItems: 'center',
  },
  title: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  hint: {
    ...typography.bodySm,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
    lineHeight: 20,
  },
  transcriptCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginTop: spacing.xl,
    width: '100%',
    maxHeight: 200,
    ...shadows.sm,
  },
  transcriptText: {
    ...typography.body,
    color: colors.text.primary,
    lineHeight: 24,
  },
  errorText: {
    ...typography.bodySm,
    color: colors.status.error,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  duration: {
    ...typography.h3,
    color: colors.text.tertiary,
    marginTop: spacing.lg,
  },
  actions: {
    alignItems: 'center',
    paddingBottom: spacing.xl,
  },
  // Red record button — matches OfficialQuoteScreen's voice mode and the
  // standalone voice quote screen so the affordance reads consistently.
  micButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.status.error,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.button,
  },
  doneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.status.success,
    paddingHorizontal: spacing.xxxl,
    paddingVertical: spacing.lg,
    borderRadius: radii.pill,
    ...shadows.md,
  },
  doneText: {
    ...typography.label,
    color: colors.white,
  },
});
