import React, { useEffect, useRef, useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Animated,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { colors } from '../constants/colors';
import { useEICRSession } from '../hooks/useEICRSession';
import { useAudioSession } from '../hooks/useAudioSession';
import { useAuth } from '../contexts/AuthContext';
import { DEFAULT_VOICE } from '../lib/gemini-config';
import PCMPlayer from '../../modules/pcm-player';

const NUM_BARS = 24;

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

// ── Voice Bars Visualizer ──────────────────────────────────────────────

function VoiceBars({ color = colors.accent }: { color?: string }) {
  const anims = useRef(
    Array.from({ length: NUM_BARS }, () => new Animated.Value(0.2))
  ).current;

  useEffect(() => {
    const animations = anims.map((anim) => {
      const duration = 300 + Math.random() * 400;
      return Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: 0.3 + Math.random() * 0.7,
            duration,
            useNativeDriver: false,
          }),
          Animated.timing(anim, {
            toValue: 0.15 + Math.random() * 0.25,
            duration: duration * 0.8,
            useNativeDriver: false,
          }),
        ])
      );
    });
    Animated.stagger(40, animations).start();
    return () => animations.forEach((a) => a.stop());
  }, []);

  return (
    <View style={styles.barsContainer}>
      {anims.map((anim, i) => (
        <Animated.View
          key={i}
          style={[
            styles.bar,
            {
              backgroundColor: color,
              height: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [3, 22],
              }),
            },
          ]}
        />
      ))}
    </View>
  );
}

// ── Shimmer Text ──────────────────────────────────────────────────────

function ShimmerText({ text, style }: { text: string; style?: any }) {
  const chars = text.split('');
  const anims = useRef(chars.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const loop = () => {
      anims.forEach((a) => a.setValue(0));
      const stagger = Animated.stagger(
        60,
        anims.map((anim) =>
          Animated.sequence([
            Animated.timing(anim, { toValue: 1, duration: 300, useNativeDriver: false }),
            Animated.timing(anim, { toValue: 0, duration: 400, useNativeDriver: false }),
          ])
        )
      );
      stagger.start(() => setTimeout(loop, 200));
    };
    loop();
    return () => anims.forEach((a) => a.stopAnimation());
  }, []);

  return (
    <View style={{ flexDirection: 'row' }}>
      {chars.map((char, i) => (
        <Animated.Text
          key={i}
          style={[
            style,
            {
              color: anims[i].interpolate({
                inputRange: [0, 1],
                outputRange: ['#999999', '#FFFFFF'],
              }),
            },
          ]}
        >
          {char}
        </Animated.Text>
      ))}
    </View>
  );
}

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
                i === 0 && { borderTopLeftRadius: 4, borderBottomLeftRadius: 4 },
                i === sectionOrder.length - 1 && { borderTopRightRadius: 4, borderBottomRightRadius: 4 },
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
            height: 84,
            paddingBottom: 28,
            paddingTop: 8,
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
        <ActivityIndicator size="large" color={colors.accent} />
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
  let statusDotColor = '#999';
  let statusLabel = 'Offline';
  let isThinking = false;

  if (connecting) {
    statusDotColor = '#FFB300';
    statusLabel = 'Connecting...';
  } else if (!connected) {
    statusDotColor = '#EF5350';
    statusLabel = 'Disconnected';
  } else if (aiThinking) {
    statusDotColor = '#999';
    statusLabel = 'Thinking';
    isThinking = true;
  } else if (holdListening) {
    statusDotColor = colors.accent;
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
        <Ionicons name="document-text" size={32} color={colors.accent} />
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
          <VoiceBars color={colors.accent} />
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
            color={colors.white}
          />
          <Text style={styles.controlLabel}>
            {muted ? 'Unmute' : 'Mute'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.endButton} onPress={handleEnd}>
          <Ionicons name="checkmark" size={28} color={colors.white} />
          <Text style={styles.controlLabel}>Done</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A2E',
  },
  centeredContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1A1A2E',
    padding: 40,
  },
  infoText: {
    color: colors.white,
    fontSize: 17,
    marginTop: 16,
    textAlign: 'center',
    lineHeight: 24,
  },
  actionButton: {
    marginTop: 20,
    backgroundColor: colors.accent,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 14,
    minWidth: 200,
    alignItems: 'center',
  },
  actionButtonText: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  secondaryButtonText: {
    color: 'rgba(255,255,255,0.7)',
  },

  // Header
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  statusLabel: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },

  // Progress
  progressContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  progressBar: {
    flexDirection: 'row',
    height: 6,
    gap: 2,
    marginBottom: 8,
  },
  progressSegment: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 1,
  },
  progressSegmentCompleted: {
    backgroundColor: colors.status.success,
  },
  progressSegmentCurrent: {
    backgroundColor: colors.accent,
  },
  progressLabel: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  progressCount: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    marginTop: 2,
  },

  // Section indicator
  sectionIndicator: {
    alignItems: 'center',
    paddingTop: 28,
    gap: 8,
  },
  sectionTitle: {
    color: colors.white,
    fontSize: 22,
    fontWeight: '700',
  },

  // Data panel
  dataPanel: {
    flex: 1,
    marginHorizontal: 20,
    marginTop: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    padding: 12,
    maxHeight: 180,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  dataLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    fontWeight: '500',
  },
  dataValue: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '600',
    maxWidth: '60%',
    textAlign: 'right',
  },

  // Subtitle
  subtitleContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    alignItems: 'center',
  },
  subtitleText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },

  // Voice bars
  voiceContainer: {
    alignItems: 'center',
    paddingTop: 16,
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    gap: 3,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 20,
  },
  bar: {
    width: 3,
    borderRadius: 2,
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
    gap: 32,
  },
  controlButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButtonMuted: {
    backgroundColor: '#EF5350',
  },
  controlLabel: {
    color: colors.white,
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
