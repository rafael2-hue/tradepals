import React, { useEffect, useRef, useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { VoiceBars, ShimmerText, StatusPill } from '../components/ui';
import { useEICRSession } from '../hooks/useEICRSession';
import { useAudioSession } from '../hooks/useAudioSession';
import { useAuth } from '../contexts/AuthContext';
import { DEFAULT_VOICE } from '../lib/gemini-config';
import PCMPlayer from '../../modules/pcm-player';

const SECTION_LABELS: Record<string, string> = {
  installation: 'Installation Details',
  client: 'Client Details',
  contractor: 'Contractor Details',
  supply: 'Supply Characteristics',
  earthing: 'Earthing Arrangements',
  main_switch: 'Main Switch & RCD',
  consumer_unit: 'Consumer Unit',
  circuit: 'Circuits',
  inspection_schedule: 'Inspection Schedule',
  observation: 'Observations',
  declaration: 'Declaration',
  overall: 'Overall Assessment',
};

// ── Section Progress Indicator ────────────────────────────────────────

function SectionProgress({
  sectionOrder,
  completedSections,
  currentSection,
}: {
  sectionOrder: string[];
  completedSections: Set<string>;
  currentSection: string;
}) {
  return (
    <View style={styles.progressContainer}>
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
      <Text style={styles.progressLabel}>
        {SECTION_LABELS[currentSection] || currentSection}
      </Text>
      <Text style={styles.progressCount}>
        {completedSections.size} / {sectionOrder.length} sections
      </Text>
    </View>
  );
}

// ── Live Data Display ────────────────────────────────────────────────

function LiveDataPanel({ certificate }: { certificate: any }) {
  const entries: Array<{ label: string; value: string }> = [];

  if (certificate.installationAddress) entries.push({ label: 'Address', value: certificate.installationAddress });
  if (certificate.clientName) entries.push({ label: 'Client', value: certificate.clientName });
  if (certificate.reasonForInspection) entries.push({ label: 'Reason', value: certificate.reasonForInspection });
  if (certificate.supplyType) entries.push({ label: 'Supply', value: certificate.supplyType });
  if (certificate.externalLoopImpedance != null) entries.push({ label: 'Ze', value: `${certificate.externalLoopImpedance} \u03A9` });
  if (certificate.prospectiveFaultCurrent != null) entries.push({ label: 'Ipf', value: `${certificate.prospectiveFaultCurrent} kA` });
  if (certificate.earthingType) entries.push({ label: 'Earthing', value: certificate.earthingType });
  if (certificate.consumerUnitType) entries.push({ label: 'CU Type', value: certificate.consumerUnitType });
  if (certificate.circuits?.length > 0) entries.push({ label: 'Circuits', value: `${certificate.circuits.length} recorded` });
  if (certificate.observations?.length > 0) entries.push({ label: 'Observations', value: `${certificate.observations.length} noted` });
  const scheduleIssues = certificate.inspectionOutcomes ? Object.values(certificate.inspectionOutcomes).filter((v) => String(v) !== '\u2713').length : 0;
  if (scheduleIssues > 0) entries.push({ label: 'Schedule', value: `${scheduleIssues} item${scheduleIssues === 1 ? '' : 's'} flagged` });

  if (entries.length === 0) return null;

  return (
    <ScrollView style={styles.dataPanel} showsVerticalScrollIndicator={false}>
      {entries.map((entry, i) => (
        <View key={i} style={styles.dataRow}>
          <Text style={styles.dataLabel}>{entry.label}</Text>
          <Text style={styles.dataValue} numberOfLines={1}>{entry.value}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────

export default function EICRSessionScreen({ navigation }: { navigation: any }) {
  const { electrician } = useAuth();
  const [permissionsReady, setPermissionsReady] = useState(false);
  const [voiceName] = useState(DEFAULT_VOICE);
  const [aiThinking, setAiThinking] = useState(false);
  const hasNavigatedRef = useRef(false);

  // Hide bottom tab bar
  useEffect(() => {
    const parent = navigation.getParent?.();
    if (parent) {
      parent.setOptions({ tabBarStyle: { display: 'none' } });
      return () => {
        parent.setOptions({
          tabBarStyle: {
            backgroundColor: colors.white,
            borderTopColor: colors.border.light,
            borderTopWidth: StyleSheet.hairlineWidth,
            height: layout.tabBarHeight,
            paddingBottom: 28,
            paddingTop: spacing.sm,
          },
        });
      };
    }
  }, [navigation]);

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
    connect(elec, voiceName);
    return () => {
      disconnect();
    };
  }, []);

  // Navigate to review on complete
  useEffect(() => {
    if (isComplete && !hasNavigatedRef.current && !aiSpeaking && !audioPlaying) {
      hasNavigatedRef.current = true;
      disconnect();
      navigation.replace('EICRReview', {
        certificate: {
          ...certificate,
          transcript: getTranscript(),
          createdAt: certificate.createdAt || Date.now(),
          id: certificate.id || `eicr-${Date.now()}`,
          electricianId: electrician?.id || '',
        },
      });
    }
  }, [isComplete, aiSpeaking, audioPlaying]);

  const handleEnd = useCallback(() => {
    disconnect();
    // If we have some data, go to review. Otherwise go back.
    if (certificate.installationAddress) {
      navigation.replace('EICRReview', {
        certificate: {
          ...certificate,
          status: 'in_progress',
          transcript: getTranscript(),
          createdAt: certificate.createdAt || Date.now(),
          id: certificate.id || `eicr-${Date.now()}`,
          electricianId: electrician?.id || '',
        },
      });
    } else {
      navigation.goBack();
    }
  }, [disconnect, navigation, certificate, getTranscript, electrician]);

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
        <Ionicons name="warning-outline" size={48} color="#EF5350" />
        <Text style={styles.infoText}>{error}</Text>
        <TouchableOpacity style={styles.actionButton} onPress={() => {
          const elec = electrician
            ? { businessName: electrician.business_name, contactName: electrician.contact_name }
            : undefined;
          connect(elec, voiceName);
        }}>
          <Text style={styles.actionButtonText}>Retry Connection</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionButton, styles.secondaryButton]} onPress={() => navigation.goBack()}>
          <Text style={[styles.actionButtonText, styles.secondaryButtonText]}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── Status ──
  let statusDotColor = colors.session.textSecondary;
  let statusLabel = 'Offline';
  let isThinking = false;

  if (connecting) {
    statusDotColor = '#FFB300';
    statusLabel = 'Connecting...';
  } else if (!connected) {
    statusDotColor = '#EF5350';
    statusLabel = 'Disconnected';
  } else if (aiThinking) {
    statusDotColor = colors.session.textSecondary;
    statusLabel = 'Thinking';
    isThinking = true;
  } else if (holdListening) {
    statusDotColor = colors.session.accent;
    statusLabel = 'Hold — Listening';
  } else if (aiSpeaking || audioPlaying) {
    statusDotColor = '#66BB6A';
    statusLabel = 'AI Speaking';
  } else if (muted) {
    statusDotColor = '#EF5350';
    statusLabel = 'Muted';
  } else {
    statusDotColor = '#66BB6A';
    statusLabel = 'Listening';
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.statusPill}>
          <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
          {isThinking ? (
            <ShimmerText text={statusLabel} style={styles.statusLabel} />
          ) : (
            <Text style={styles.statusLabel}>{statusLabel}</Text>
          )}
        </View>
      </View>

      {/* Section Progress */}
      <SectionProgress
        sectionOrder={sectionOrder}
        completedSections={completedSections}
        currentSection={currentSection}
      />

      {/* Current section indicator */}
      <View style={styles.sectionIndicator}>
        <Ionicons name="document-text" size={32} color={colors.session.accent} />
        <Text style={styles.sectionTitle}>
          {SECTION_LABELS[currentSection] || 'EICR'}
        </Text>
      </View>

      {/* Live data panel */}
      <LiveDataPanel certificate={certificate} />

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

      {/* Controls */}
      <View style={styles.controlBar}>
        <TouchableOpacity
          style={[styles.controlButton, muted && styles.controlButtonMuted]}
          onPress={toggleMute}
        >
          <Ionicons
            name={muted ? 'mic-off' : 'mic'}
            size={26}
            color={colors.session.text}
          />
          <Text style={styles.controlLabel}>
            {muted ? 'Unmute' : 'Mute'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.endButton} onPress={handleEnd}>
          <Ionicons name="checkmark" size={28} color={colors.session.text} />
          <Text style={styles.controlLabel}>Done</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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

  // Header
  header: {
    paddingTop: 60,
    paddingHorizontal: layout.screenPadding,
    alignItems: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.session.surface,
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

  // Progress
  progressContainer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xl,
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
  progressLabel: {
    color: colors.session.text,
    ...typography.bodySm,
    fontWeight: '600',
  },
  progressCount: {
    color: colors.session.textSecondary,
    ...typography.caption,
    marginTop: 2,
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

  // Data panel
  dataPanel: {
    flex: 1,
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.xl,
    backgroundColor: colors.session.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    maxHeight: 180,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.session.border,
  },
  dataLabel: {
    color: colors.session.textSecondary,
    ...typography.caption,
    fontWeight: '500',
  },
  dataValue: {
    color: colors.session.text,
    ...typography.caption,
    fontWeight: '600',
    maxWidth: '60%',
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

  // Controls
  controlBar: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xxxl,
  },
  controlButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.session.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButtonMuted: {
    backgroundColor: '#EF5350',
  },
  controlLabel: {
    color: colors.session.text,
    fontSize: 10,
    marginTop: 2,
    fontWeight: '500',
  },
  endButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.status.success,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
