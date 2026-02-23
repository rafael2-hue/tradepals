import React, { useEffect, useRef, useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Audio } from 'expo-av';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { VoiceBars, ShimmerText, StatusPill } from '../components/ui';
import { useEICRSession } from '../hooks/useEICRSession';
import { useCameraFrames } from '../hooks/useCameraFrames';
import { useAudioSession } from '../hooks/useAudioSession';
import { useElectricianContext } from '../hooks/useElectricianContext';
import { EICRCertificate } from '../types/eicr';

// Section key to human-readable label
const SECTION_LABELS: Record<string, string> = {
  contractor: 'Contractor',
  client: 'Client',
  installation: 'Installation',
  supply: 'Supply',
  earthing: 'Earthing',
  consumer_unit: 'Consumer Unit',
  main_switch: 'Main Switch & RCD',
  circuit: 'Circuits',
  observation: 'Observations',
  inspection_schedule: 'Inspection Schedule',
  declaration: 'Declaration',
  overall: 'Overall Assessment',
};

// ── Main Screen ────────────────────────────────────────────────────────

export default function EICRCameraScanScreen({
  navigation,
  route,
}: {
  navigation: any;
  route: any;
}) {
  const cameraRef = useRef<any>(null);
  const initialCertificate = route.params?.certificate as EICRCertificate;
  const targetSection = route.params?.targetSection as string | undefined;

  const { geminiTraining } = useElectricianContext();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [permissionsReady, setPermissionsReady] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);

  // Extract electrician info for EICR config
  const electricianInfo = geminiTraining
    ? {
        businessName: geminiTraining.businessName,
        contactName: geminiTraining.contactName,
      }
    : undefined;

  // Hide the bottom tab bar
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

  // Request permissions on mount
  useEffect(() => {
    (async () => {
      await requestCameraPermission();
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
    lastAiText,
    currentSection,
    completedSections,
    sectionOrder,
  } = useEICRSession();

  // Camera frames — send every 5s to Gemini
  useCameraFrames(cameraRef, client, connected);

  // Audio session — mic input + AI audio output
  const { muted, toggleMute, aiSpeaking, audioPlaying } = useAudioSession(
    client,
    connected,
  );

  const hasAiSpokenOnce = useRef(false);

  // Track when AI has spoken
  useEffect(() => {
    if (aiSpeaking || audioPlaying) {
      hasAiSpokenOnce.current = true;
    }
  }, [aiSpeaking, audioPlaying]);

  // Clear thinking when AI speaks
  useEffect(() => {
    if (aiSpeaking || audioPlaying) {
      setAiThinking(false);
    }
  }, [aiSpeaking, audioPlaying]);

  // Show "Thinking" after AI finishes speaking
  useEffect(() => {
    if (!connected || !hasAiSpokenOnce.current) return;
    if (aiSpeaking || audioPlaying) return;

    const timer = setTimeout(() => {
      setAiThinking(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, [aiSpeaking, audioPlaying, connected]);

  // Connect on mount with camera mode
  useEffect(() => {
    hasAiSpokenOnce.current = false;
    connect(electricianInfo, undefined, {
      cameraMode: true,
      targetSection,
      initialCertificate,
    });
    return () => {
      disconnect();
    };
  }, []);

  const handleDone = useCallback(() => {
    disconnect();
    // Navigate back to SectionHub with the updated certificate
    navigation.navigate('EICRSectionHub', { updatedCertificate: certificate });
  }, [disconnect, navigation, certificate]);

  // Compute progress
  const totalSections = sectionOrder.length;
  const completedCount = completedSections.size;
  const sectionLabel = targetSection
    ? SECTION_LABELS[targetSection] || targetSection
    : SECTION_LABELS[currentSection] || currentSection;

  // ── Loading: waiting for permissions ──
  if (!permissionsReady) {
    return (
      <View style={styles.centeredContainer}>
        <ActivityIndicator size="large" color={colors.session.accent} />
        <Text style={styles.infoText}>Requesting permissions...</Text>
      </View>
    );
  }

  // ── Camera permission denied ──
  if (!cameraPermission?.granted) {
    return (
      <View style={styles.centeredContainer}>
        <Ionicons name="camera-outline" size={48} color={colors.session.text} />
        <Text style={styles.infoText}>
          Camera access is required to scan the installation
        </Text>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={requestCameraPermission}
        >
          <Text style={styles.actionButtonText}>Grant Camera Access</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.secondaryButton]}
          onPress={() => navigation.goBack()}
        >
          <Text style={[styles.actionButtonText, styles.secondaryButtonText]}>
            Go Back
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── Error state ──
  if (error && !connected) {
    return (
      <View style={styles.centeredContainer}>
        <Ionicons name="warning-outline" size={48} color="#EF5350" />
        <Text style={styles.infoText}>{error}</Text>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() =>
            connect(electricianInfo, undefined, {
              cameraMode: true,
              targetSection,
              initialCertificate,
            })
          }
        >
          <Text style={styles.actionButtonText}>Retry Connection</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.secondaryButton]}
          onPress={() => navigation.goBack()}
        >
          <Text style={[styles.actionButtonText, styles.secondaryButtonText]}>
            Go Back
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Camera */}
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
      />

      {/* Status pill */}
      <StatusPill
        connected={connected}
        connecting={connecting}
        aiSpeaking={aiSpeaking}
        audioPlaying={audioPlaying}
        aiThinking={aiThinking}
        muted={muted}
      />

      {/* Section focus label */}
      <View style={styles.sectionBadge}>
        <Ionicons name="scan-outline" size={14} color={colors.session.text} />
        <Text style={styles.sectionBadgeText}>{sectionLabel}</Text>
      </View>

      {/* Progress bar */}
      {completedCount > 0 && (
        <View style={styles.progressContainer}>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${(completedCount / totalSections) * 100}%` },
              ]}
            />
          </View>
          <Text style={styles.progressLabel}>
            {completedCount}/{totalSections} sections
          </Text>
        </View>
      )}

      {/* AI subtitle text */}
      {lastAiText ? (
        <View style={styles.subtitleContainer}>
          <Text style={styles.subtitleText} numberOfLines={3}>
            {lastAiText}
          </Text>
        </View>
      ) : null}

      {/* Voice visualizer */}
      {(aiSpeaking || audioPlaying) && (
        <View style={styles.voiceContainer}>
          <VoiceBars color={colors.session.text} />
        </View>
      )}

      {/* Bottom controls */}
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

        <TouchableOpacity style={styles.doneButton} onPress={handleDone}>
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

  // ── Status pill ──
  // StatusPill is now an imported component; these styles kept for local overrides if needed

  // ── Section badge ──
  sectionBadge: {
    position: 'absolute',
    top: 100,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    zIndex: 10,
  },
  sectionBadgeText: {
    color: colors.session.text,
    ...typography.captionBold,
  },

  // ── Progress ──
  progressContainer: {
    position: 'absolute',
    top: 136,
    left: 40,
    right: 40,
    alignItems: 'center',
    zIndex: 10,
  },
  progressTrack: {
    width: '100%',
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    backgroundColor: colors.status.success,
    borderRadius: 2,
  },
  progressLabel: {
    color: colors.session.textSecondary,
    fontSize: 11,
    marginTop: spacing.xs,
  },

  // ── Subtitle ──
  subtitleContainer: {
    position: 'absolute',
    bottom: 200,
    left: layout.screenPadding,
    right: layout.screenPadding,
    alignItems: 'center',
    zIndex: 10,
  },
  subtitleText: {
    color: colors.session.text,
    ...typography.bodySm,
    fontWeight: '500',
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    overflow: 'hidden',
    lineHeight: 21,
  },

  // ── Voice bars ──
  voiceContainer: {
    position: 'absolute',
    bottom: 160,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },

  // ── Controls ──
  controlBar: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xxxl,
    zIndex: 10,
  },
  controlButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(0,0,0,0.5)',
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
  doneButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.status.success,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
