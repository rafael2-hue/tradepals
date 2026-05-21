import React, { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  ScrollView,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { StackActions } from '@react-navigation/native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { VoiceBars, ShimmerText, StatusPill } from '../../components/ui';
import { useEICRSession } from '../../hooks/useEICRSession';
import { useAudioSession } from '../../hooks/useAudioSession';
import { useAuth } from '../../contexts/AuthContext';
import { DEFAULT_VOICE } from '../../lib/gemini-config';
import PCMPlayer from '../../../modules/pcm-player';
import { SECTION_LABELS, SECTION_FIELDS, DYNAMIC_SECTIONS } from '../../constants/eicr-fields';

// ── Labeled Section Progress Segments ────────────────────────────────

function SectionProgress({
  sectionOrder,
  completedSections,
  currentSection,
}: {
  sectionOrder: string[];
  completedSections: Set<string>;
  currentSection: string;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.progressContainer}>
      {/* Segment bar */}
      <View style={styles.progressBar}>
        {sectionOrder.map((section, i) => {
          const isCompleted = completedSections.has(section);
          const isCurrent = section === currentSection;
          return (
            <View
              key={section}
              style={[
                styles.progressSegment,
                isCompleted && styles.progressSegmentCompleted,
                isCurrent && !isCompleted && styles.progressSegmentCurrent,
                i === 0 && { borderTopLeftRadius: radii.xs, borderBottomLeftRadius: radii.xs },
                i === sectionOrder.length - 1 && { borderTopRightRadius: radii.xs, borderBottomRightRadius: radii.xs },
              ]}
            />
          );
        })}
      </View>
      {/* Label row */}
      <View style={styles.progressLabelRow}>
        <Text style={styles.progressLabel}>
          {SECTION_LABELS[currentSection] || currentSection}
        </Text>
        <Text style={styles.progressCount}>
          {completedSections.size} / {sectionOrder.length}
        </Text>
      </View>
    </View>
  );
}

// ── Live Data Display ────────────────────────────────────────────────

// ── Section Fields Checklist ─────────────────────────────────────────────────────

function SectionFieldsList({
  section,
  certificate,
}: {
  section: string;
  certificate: Record<string, any>;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  // Dynamic sections: show a count summary
  if (DYNAMIC_SECTIONS.has(section)) {
    let count = 0;
    let noun = 'item';
    if (section === 'circuit') {
      count = certificate.circuits?.length ?? 0;
      noun = 'circuit';
    } else if (section === 'observation') {
      count = certificate.observations?.length ?? 0;
      noun = 'observation';
    } else if (section === 'inspection_schedule') {
      const outcomes = certificate.inspectionOutcomes ?? {};
      count = Object.keys(outcomes).length;
      noun = 'item';
    }
    return (
      <ScrollView style={styles.fieldsPanel} showsVerticalScrollIndicator={false}>
        <View style={styles.fieldRow}>
          <Ionicons
            name={count > 0 ? 'checkmark-circle' : 'ellipse-outline'}
            size={16}
            color={count > 0 ? colors.session.accent : colors.session.textSecondary}
          />
          <Text style={[styles.fieldLabel, count > 0 && styles.fieldLabelFilled]}>
            {SECTION_LABELS[section]}
          </Text>
          <Text style={styles.fieldValue} numberOfLines={1}>
            {count} {noun}{count !== 1 ? 's' : ''} recorded
          </Text>
        </View>
      </ScrollView>
    );
  }

  const fields = SECTION_FIELDS[section];
  if (!fields) return null;

  return (
    <ScrollView style={styles.fieldsPanel} showsVerticalScrollIndicator={false}>
      {fields.map((f) => {
        const raw = (certificate as any)[f.field];
        const populated = raw != null && raw !== '' && raw !== false;
        const displayValue = populated
          ? typeof raw === 'boolean'
            ? 'Yes'
            : String(raw)
          : '';
        return (
          <View key={f.field} style={styles.fieldRow}>
            <Ionicons
              name={populated ? 'checkmark-circle' : 'ellipse-outline'}
              size={16}
              color={populated ? colors.session.accent : colors.session.textSecondary}
            />
            <Text style={[styles.fieldLabel, populated && styles.fieldLabelFilled]}>
              {f.label}
            </Text>
            {populated ? (
              <Text style={styles.fieldValue} numberOfLines={1}>{displayValue}</Text>
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────

export default function EICRSessionScreen({ route, navigation }: { route: any; navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const certificateType = route?.params?.certificateType ?? 'eicr';
  const { electrician } = useAuth();
  const [permissionsReady, setPermissionsReady] = useState(false);
  const [voiceName] = useState(DEFAULT_VOICE);
  const [aiThinking, setAiThinking] = useState(false);
  const hasNavigatedRef = useRef(false);

  // SPT-218 — pill auto-hides on non-root screens (FloatingTabBar
  // reads nav state). Per-screen parent.setOptions override removed.

  // Request mic permission
  useEffect(() => {
    (async () => {
      await Audio.requestPermissionsAsync();
      setPermissionsReady(true);
    })();
  }, []);

  const {
    client,
    connected,
    connecting,
    error,
    connect,
    disconnect,
    certificate,
    isComplete,
    lastAiText,
    currentSection,
    completedSections,
    sectionOrder,
    getTranscript,
  } = useEICRSession();

  const { muted, toggleMute, aiSpeaking, audioPlaying, holdListening, startHoldListening, endHoldListening } = useAudioSession(client, connected);

  const hasAiSpokenOnce = useRef(false);

  useEffect(() => {
    if (aiSpeaking || audioPlaying) {
      hasAiSpokenOnce.current = true;
    }
  }, [aiSpeaking, audioPlaying]);

  useEffect(() => {
    if (aiSpeaking || audioPlaying) {
      setAiThinking(false);
    }
  }, [aiSpeaking, audioPlaying]);

  useEffect(() => {
    if (!connected || !hasAiSpokenOnce.current) return;
    if (aiSpeaking || audioPlaying) return;
    const timer = setTimeout(() => setAiThinking(true), 2500);
    return () => clearTimeout(timer);
  }, [aiSpeaking, audioPlaying, connected]);

  // Connect on mount
  useEffect(() => {
    hasAiSpokenOnce.current = false;
    const elec = electrician
      ? { businessName: electrician.business_name, contactName: electrician.contact_name }
      : undefined;
    connect(elec, voiceName, { certificateType });
    return () => {
      disconnect();
    };
  }, []);

  // SPT-250 — session completion used to push EICRReview, which would
  // stack a second sheet over the cert hub sheet. Now we land on the
  // cert hub itself (NewCertificate if on the stack, else
  // EICRSectionHub) with the populated cert as updatedCertificate. The
  // sheet then renders the form body inline. If neither hub route is
  // on the stack (live session reached as a top-level entry), fall
  // back to the old EICRReview replace so the user still ends up
  // somewhere sensible.
  const landOnCertHub = useCallback((updatedCert: any) => {
    const state = navigation.getState?.();
    const hub = state?.routes?.find?.(
      (r: any) => r.name === 'EICRSectionHub' || r.name === 'NewCertificate',
    );
    if (hub) {
      navigation.dispatch(
        StackActions.popTo(hub.name, { updatedCertificate: updatedCert }),
      );
      return;
    }
    navigation.replace('EICRReview', { certificate: updatedCert });
  }, [navigation]);

  // Navigate to cert hub on complete
  useEffect(() => {
    if (isComplete && !hasNavigatedRef.current && !aiSpeaking && !audioPlaying) {
      hasNavigatedRef.current = true;
      disconnect();
      landOnCertHub({
        ...certificate,
        transcript: getTranscript(),
        createdAt: certificate.createdAt || Date.now(),
        id: certificate.id || `eicr-${Date.now()}`,
        electricianId: electrician?.id || '',
      });
    }
  }, [isComplete, aiSpeaking, audioPlaying]);

  const handleEnd = useCallback(() => {
    disconnect();
    // If we have some data, route back to the cert hub with it.
    // Otherwise just go back to wherever we came from.
    if (certificate.installationAddress) {
      landOnCertHub({
        ...certificate,
        status: 'in_progress',
        transcript: getTranscript(),
        createdAt: certificate.createdAt || Date.now(),
        id: certificate.id || `eicr-${Date.now()}`,
        electricianId: electrician?.id || '',
      });
    } else {
      navigation.goBack();
    }
  }, [disconnect, navigation, certificate, getTranscript, electrician, landOnCertHub]);

  // ── Status ──
  let statusDotColor = colors.session.textSecondary;
  let statusLabel = 'Offline';
  let isThinking = false;

  if (connecting) {
    statusDotColor = colors.status.warning;
    statusLabel = 'Connecting...';
  } else if (!connected) {
    statusDotColor = colors.status.error;
    statusLabel = 'Disconnected';
  } else if (aiThinking) {
    statusDotColor = colors.session.textSecondary;
    statusLabel = 'Thinking';
    isThinking = true;
  } else if (holdListening) {
    statusDotColor = colors.session.accent;
    statusLabel = 'Hold — Listening';
  } else if (aiSpeaking || audioPlaying) {
    statusDotColor = colors.status.success;
    statusLabel = 'AI Speaking';
  } else if (muted) {
    statusDotColor = colors.status.error;
    statusLabel = 'Muted';
  } else {
    statusDotColor = colors.status.success;
    statusLabel = 'Listening';
  }

  // ── Loading ──
  if (!permissionsReady) {
    return (
      <View style={styles.centeredContainer}>
        <ActivityIndicator size="large" color={colors.session.accent} />
        <Text style={styles.infoText}>Requesting permissions...</Text>
      </View>
    );
  }

  // ── Error ──
  if (error && !connected) {
    return (
      <View style={styles.centeredContainer}>
        <Ionicons name="warning-outline" size={48} color={colors.status.error} />
        <Text style={styles.infoText}>{error}</Text>
        <TouchableOpacity style={styles.actionButton} onPress={() => {
          const elec = electrician
            ? { businessName: electrician.business_name, contactName: electrician.contact_name }
            : undefined;
          connect(elec, voiceName);
        }} accessibilityRole="button">
          <Text style={styles.actionButtonText}>Retry Connection</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionButton, styles.secondaryButton]} onPress={() => navigation.goBack()} accessibilityRole="button">
          <Text style={[styles.actionButtonText, styles.secondaryButtonText]}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      {/* Frosted glass top bar (consolidated) */}
      <View style={styles.topBar}>
        <View style={styles.topBarContent}>
          <View style={styles.statusPill}>
            <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
            {isThinking ? (
              <ShimmerText text={statusLabel} style={styles.statusLabel} />
            ) : (
              <Text style={styles.statusLabel}>{statusLabel}</Text>
            )}
          </View>
          <Text style={styles.topBarSection} numberOfLines={1}>
            {SECTION_LABELS[currentSection] || 'Certificate'}
          </Text>
        </View>
      </View>

      {/* Section Progress with labeled segments */}
      <SectionProgress
        sectionOrder={sectionOrder}
        completedSections={completedSections}
        currentSection={currentSection}
      />

      {/* Current section indicator */}
      <View style={styles.sectionIndicator}>
        <Ionicons name="document-text" size={32} color={colors.session.accent} />
        <Text style={styles.sectionTitle}>
          {SECTION_LABELS[currentSection] || 'Certificate'}
        </Text>
      </View>

      {/* Section fields checklist */}
      <SectionFieldsList section={currentSection} certificate={certificate} />

      {/* AI subtitle */}
      {lastAiText ? (
        <View style={styles.subtitleContainer}>
          <Text style={styles.subtitleText} numberOfLines={3}>
            {lastAiText}
          </Text>
        </View>
      ) : null}

      {/* Voice bars */}
      {(aiSpeaking || audioPlaying) && (
        <View style={styles.voiceContainer}>
          <VoiceBars color={colors.session.accent} />
        </View>
      )}

      {/* Frosted glass control pill at bottom */}
      <View style={styles.controlPillWrapper}>
        <View style={styles.controlPill}>
          <TouchableOpacity
            style={[styles.controlButton, muted && styles.controlButtonMuted]}
            onPress={toggleMute}
           accessibilityRole="button">
            <Ionicons
              name={muted ? 'mic-off' : 'mic'}
              size={24}
              color={colors.session.text}
            />
          </TouchableOpacity>

          <TouchableOpacity style={styles.endButton} onPress={handleEnd} accessibilityRole="button">
            <Ionicons name="checkmark" size={26} color={colors.session.text} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.session.bg,
  },
  centeredContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.session.bg,
    padding: 40,
  },
  infoText: {
    color: colors.session.text,
    ...typography.label,
    marginTop: spacing.lg,
    textAlign: 'center',
    lineHeight: 24,
  },
  actionButton: {
    marginTop: spacing.xl,
    backgroundColor: colors.session.accent,
    paddingHorizontal: spacing.xxxl,
    height: layout.buttonHeight,
    justifyContent: 'center',
    borderRadius: radii.md,
    minWidth: 200,
    alignItems: 'center',
  },
  actionButtonText: {
    color: colors.session.text,
    ...typography.button,
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.session.border,
  },
  secondaryButtonText: {
    color: colors.session.textSecondary,
  },

  // ── Frosted glass top bar ──
  topBar: {
    position: 'absolute',
    top: 44,
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 11,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  topBarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: spacing.sm,
  },
  statusLabel: {
    color: colors.session.text,
    ...typography.bodySm,
    fontWeight: '600',
  },
  topBarSection: {
    color: colors.session.textSecondary,
    ...typography.caption,
    maxWidth: '50%',
  },

  // Progress
  progressContainer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: 100,
  },
  progressBar: {
    flexDirection: 'row',
    height: 6,
    gap: 2,
    marginBottom: spacing.sm,
  },
  progressSegment: {
    flex: 1,
    backgroundColor: colors.session.border,
    borderRadius: 1,
  },
  progressSegmentCompleted: {
    backgroundColor: colors.status.success,
  },
  progressSegmentCurrent: {
    backgroundColor: colors.session.accent,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    color: colors.session.text,
    ...typography.bodySm,
    fontWeight: '600',
  },
  progressCount: {
    color: colors.session.textSecondary,
    ...typography.caption,
  },

  // Section indicator
  sectionIndicator: {
    alignItems: 'center',
    paddingTop: spacing.xxxl,
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.session.text,
    ...typography.h1,
  },

  // Fields checklist
  fieldsPanel: {
    flex: 1,
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.lg,
    backgroundColor: colors.session.surface,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    maxHeight: 260,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: spacing.sm,
  },
  fieldLabel: {
    color: colors.session.textSecondary,
    ...typography.bodySm,
    flex: 1,
  },
  fieldLabelFilled: {
    color: colors.session.text,
  },
  fieldValue: {
    color: colors.session.textSecondary,
    ...typography.caption,
    maxWidth: '45%',
    textAlign: 'right',
  },

  // Subtitle
  subtitleContainer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    alignItems: 'center',
  },
  subtitleText: {
    color: colors.session.textSecondary,
    ...typography.bodySm,
    textAlign: 'center',
    lineHeight: 22,
  },

  // Voice bars
  voiceContainer: {
    alignItems: 'center',
    paddingTop: spacing.lg,
  },

  // ── Frosted glass control pill ──
  controlPillWrapper: {
    position: 'absolute',
    bottom: 44,
    left: spacing.xxl,
    right: spacing.xxl,
    zIndex: 10,
    alignItems: 'center',
  },
  controlPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.lg,
  },
  controlButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButtonMuted: {
    backgroundColor: colors.status.error,
  },
  endButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.status.success,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
