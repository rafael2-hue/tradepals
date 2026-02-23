import React, { useEffect, useRef, useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  DimensionValue,
  Modal,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Audio } from 'expo-av';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { VoiceBars, ShimmerText, StatusPill } from '../components/ui';
import { useGeminiLive } from '../hooks/useGeminiLive';
import { useCameraFrames } from '../hooks/useCameraFrames';
import { useAudioSession } from '../hooks/useAudioSession';
import { useElectricianContext } from '../hooks/useElectricianContext';
import { AVAILABLE_VOICES, DEFAULT_VOICE } from '../lib/gemini-config';
import { EquipmentHighlight } from '../types/detection';
import PCMPlayer from '../../modules/pcm-player';

// We use expo-camera's CameraView for frame capture because it supports
// quality + base64 natively. VisionCamera's takePhoto produces full-res images
// (~3.7MB) with no compression option, and takeSnapshot is unreliable.

const regionPositions: Record<string, { top?: DimensionValue; bottom?: DimensionValue; left?: DimensionValue; right?: DimensionValue }> = {
  'centre':       { top: '25%', left: '15%' },
  'top':          { top: '5%',  left: '15%' },
  'bottom':       { top: '55%', left: '15%' },
  'left':         { top: '25%', left: '2%' },
  'right':        { top: '25%', left: '45%' },
  'top-left':     { top: '5%',  left: '2%' },
  'top-right':    { top: '5%',  left: '45%' },
  'bottom-left':  { top: '55%', left: '2%' },
  'bottom-right': { top: '55%', left: '45%' },
};

// ── Equipment Highlight ────────────────────────────────────────────────

function HighlightOverlay({
  highlight,
  onConfirm,
  onDismiss,
}: {
  highlight: EquipmentHighlight;
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  const pos = regionPositions[highlight.region] || regionPositions['centre'];
  const borderColor =
    highlight.concern_level === 'serious'
      ? 'rgba(255, 60, 60, 0.8)'
      : highlight.concern_level === 'minor'
      ? 'rgba(255, 150, 0, 0.8)'
      : 'rgba(255, 255, 255, 0.7)';

  if (highlight.confirmed) {
    return (
      <View style={[styles.detectionBox, pos, { borderColor: 'rgba(80, 200, 120, 0.8)' }]}>
        <View style={styles.detectionLabel}>
          <Text style={styles.detectionLabelText}>{highlight.equipment_name}</Text>
          <Text style={styles.detectionConfirmedText}>Confirmed</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.detectionBox, pos, { borderColor }]}>
      <View style={styles.detectionLabel}>
        <Text style={styles.detectionLabelText}>{highlight.equipment_name}</Text>
        {highlight.description && (
          <Text style={styles.detectionDescription}>{highlight.description}</Text>
        )}
      </View>
      <View style={styles.detectionActions}>
        <TouchableOpacity style={styles.confirmBtn} onPress={onConfirm}>
          <Ionicons name="checkmark" size={22} color={colors.session.text} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.dismissBtn} onPress={onDismiss}>
          <Ionicons name="close" size={22} color={colors.session.text} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Settings Modal ────────────────────────────────────────────────────

type ActivationMode = 'push_to_talk' | 'hands_free';

function SettingsModal({
  visible,
  onClose,
  activationMode,
  onChangeActivation,
  voiceName,
  onChangeVoice,
}: {
  visible: boolean;
  onClose: () => void;
  activationMode: ActivationMode;
  onChangeActivation: (mode: ActivationMode) => void;
  voiceName: string;
  onChangeVoice: (voice: string) => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={modalStyles.backdrop}>
        <View style={modalStyles.sheet}>
          {/* Header */}
          <View style={modalStyles.header}>
            <TouchableOpacity onPress={onClose} style={modalStyles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.text.primary} />
            </TouchableOpacity>
            <Text style={modalStyles.title}>Settings</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
            {/* Voice */}
            <Text style={modalStyles.sectionLabel}>AI VOICE</Text>
            {AVAILABLE_VOICES.map((voice) => {
              const selected = voiceName === voice.id;
              return (
                <TouchableOpacity
                  key={voice.id}
                  style={[
                    modalStyles.optionRow,
                    selected && modalStyles.optionRowSelected,
                  ]}
                  onPress={() => onChangeVoice(voice.id)}
                  activeOpacity={0.7}
                >
                  <View style={modalStyles.optionText}>
                    <Text style={[modalStyles.optionTitle, selected && modalStyles.optionTitleSelected]}>
                      {voice.label}
                    </Text>
                    <Text style={modalStyles.optionDesc}>{voice.desc}</Text>
                  </View>
                  {selected && (
                    <View style={modalStyles.checkCircle}>
                      <Ionicons name="checkmark" size={14} color={colors.text.inverse} />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}

            {/* Activation */}
            <Text style={[modalStyles.sectionLabel, { marginTop: spacing.xxl }]}>ACTIVATION</Text>
            <TouchableOpacity
              style={[
                modalStyles.optionRow,
                activationMode === 'hands_free' && modalStyles.optionRowSelected,
              ]}
              onPress={() => onChangeActivation('hands_free')}
              activeOpacity={0.7}
            >
              <View style={modalStyles.optionText}>
                <Text style={[modalStyles.optionTitle, activationMode === 'hands_free' && modalStyles.optionTitleSelected]}>
                  Hands free
                </Text>
                <Text style={modalStyles.optionDesc}>Best for quiet environments</Text>
              </View>
              {activationMode === 'hands_free' && (
                <View style={modalStyles.checkCircle}>
                  <Ionicons name="checkmark" size={14} color={colors.text.inverse} />
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                modalStyles.optionRow,
                activationMode === 'push_to_talk' && modalStyles.optionRowSelected,
              ]}
              onPress={() => onChangeActivation('push_to_talk')}
              activeOpacity={0.7}
            >
              <View style={modalStyles.optionText}>
                <Text style={[modalStyles.optionTitle, activationMode === 'push_to_talk' && modalStyles.optionTitleSelected]}>
                  Push to talk
                </Text>
                <Text style={modalStyles.optionDesc}>Hold to speak, release to send</Text>
              </View>
              {activationMode === 'push_to_talk' && (
                <View style={modalStyles.checkCircle}>
                  <Ionicons name="checkmark" size={14} color={colors.text.inverse} />
                </View>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────

export default function LiveSessionScreen({ navigation, route }: { navigation: any; route?: any }) {
  const cameraRef = useRef<any>(null);
  const testMode = route?.params?.testMode === true;
  const { electricianId, geminiTraining, learningData, isGuestMode } = useElectricianContext();
  const hasNavigatedRef = useRef(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [permissionsReady, setPermissionsReady] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [activationMode, setActivationMode] = useState<ActivationMode>('hands_free');
  const [voiceName, setVoiceName] = useState(DEFAULT_VOICE);
  const [aiThinking, setAiThinking] = useState(false);

  // Hide the bottom tab bar when this screen is active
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

  // Request camera + microphone permissions on mount
  useEffect(() => {
    (async () => {
      const camResult = await requestCameraPermission();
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
    quote,
    highlights,
    confirmHighlight,
    dismissHighlight,
    clearStaleHighlights,
    getTranscript,
    getConfirmedEquipment,
  } = useGeminiLive();

  useCameraFrames(cameraRef, client, connected, clearStaleHighlights);
  const { muted, toggleMute, aiSpeaking, audioPlaying, holdListening, startHoldListening, endHoldListening } = useAudioSession(client, connected);

  const hasAiSpokenOnce = useRef(false);

  // Track when AI has spoken at least once (for hands-free thinking detection)
  useEffect(() => {
    if (aiSpeaking || audioPlaying) {
      hasAiSpokenOnce.current = true;
    }
  }, [aiSpeaking, audioPlaying]);

  // Clear thinking state when AI starts speaking
  useEffect(() => {
    if (aiSpeaking || audioPlaying) {
      setAiThinking(false);
    }
  }, [aiSpeaking, audioPlaying]);

  // Hands-free mode: show "Thinking" after AI finishes speaking and a brief silence
  useEffect(() => {
    if (activationMode !== 'hands_free') return;
    if (!connected || !hasAiSpokenOnce.current) return;
    if (aiSpeaking || audioPlaying) return;

    // After AI finishes, give ~2.5s for user to speak, then show "Thinking"
    const timer = setTimeout(() => {
      setAiThinking(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, [aiSpeaking, audioPlaying, activationMode, connected]);

  const handleEndHold = useCallback(() => {
    endHoldListening();
    setAiThinking(true);
  }, [endHoldListening]);

  useEffect(() => {
    hasAiSpokenOnce.current = false;
    connect(geminiTraining, learningData ?? undefined, voiceName);
    return () => {
      disconnect();
    };
  }, []);

  // Reconnect with new voice when changed
  const handleVoiceChange = useCallback((newVoice: string) => {
    setVoiceName(newVoice);
    setShowSettings(false);

    // Immediately flush any buffered audio from the old voice
    // so it doesn't keep playing during/after the reconnect.
    if (PCMPlayer) {
      try {
        PCMPlayer.stopPlayer();
      } catch {}
    }

    disconnect();
    hasAiSpokenOnce.current = false;
    setTimeout(() => {
      connect(geminiTraining, learningData ?? undefined, newVoice);
    }, 500);
  }, [disconnect, connect, geminiTraining, learningData]);

  useEffect(() => {
    if (quote && !hasNavigatedRef.current && !aiSpeaking && !audioPlaying) {
      hasNavigatedRef.current = true;
      disconnect();
      navigation.replace('QuoteReview', {
        quote,
        transcript: getTranscript(),
        equipment: getConfirmedEquipment(),
        source: 'live',
        testMode,
      });
    }
  }, [quote, aiSpeaking, audioPlaying]);

  const handleEnd = useCallback(() => {
    disconnect();
    navigation.goBack();
  }, [disconnect, navigation]);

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
        <View style={styles.permissionIconCircle}>
          <Ionicons name="camera-outline" size={32} color={colors.session.text} />
        </View>
        <Text style={styles.infoTitle}>Camera Access Required</Text>
        <Text style={styles.infoText}>The AI assistant needs your camera to inspect electrical work.</Text>
        <TouchableOpacity style={styles.actionButton} onPress={requestCameraPermission}>
          <Text style={styles.actionButtonText}>Grant Camera Access</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.goBack()}>
          <Text style={styles.secondaryButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── Error state (overlay on camera instead of replacing it) ──
  if (error && !connected) {
    return (
      <View style={styles.centeredContainer}>
        <View style={styles.errorIconCircle}>
          <Ionicons name="warning-outline" size={32} color="#EF5350" />
        </View>
        <Text style={styles.infoTitle}>Connection Error</Text>
        <Text style={styles.infoText}>{error}</Text>
        <TouchableOpacity style={styles.actionButton} onPress={() => connect(geminiTraining, learningData ?? undefined)}>
          <Text style={styles.actionButtonText}>Retry Connection</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.goBack()}>
          <Text style={styles.secondaryButtonText}>Go Back</Text>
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

      {/* Subtle vignette overlay for UI contrast */}
      <View style={styles.vignette} pointerEvents="none" />

      {/* Equipment highlights */}
      {highlights.map((hl) => (
        <HighlightOverlay
          key={hl.id}
          highlight={hl}
          onConfirm={() => confirmHighlight(hl.id)}
          onDismiss={() => dismissHighlight(hl.id)}
        />
      ))}

      {/* Top bar: status pill + settings gear */}
      <StatusPill
        connected={connected}
        connecting={connecting}
        aiSpeaking={aiSpeaking}
        audioPlaying={audioPlaying}
        holdListening={holdListening}
        aiThinking={aiThinking}
        muted={muted}
      />

      {/* Test mode banner */}
      {testMode && (
        <View style={styles.testBanner}>
          <Ionicons name="flask-outline" size={14} color={colors.session.bg} />
          <Text style={styles.testBannerText}>TEST MODE</Text>
        </View>
      )}

      {/* Settings gear button */}
      <TouchableOpacity
        style={styles.settingsButton}
        onPress={() => setShowSettings(true)}
      >
        <Ionicons name="settings-outline" size={22} color={colors.session.text} />
      </TouchableOpacity>

      {/* Voice visualizer -- shown while AI audio is playing */}
      {(aiSpeaking || audioPlaying) && (
        <View style={styles.voiceContainer}>
          <VoiceBars color={colors.session.text} />
        </View>
      )}

      {/* Hold-to-listen indicator */}
      {holdListening && (
        <View style={styles.holdIndicator}>
          <View style={styles.holdPill}>
            <Ionicons name="ear-outline" size={18} color={colors.session.text} />
            <Text style={styles.holdLabel}>Listening... release when done</Text>
          </View>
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
            size={24}
            color={colors.session.text}
          />
          <Text style={[styles.controlLabel, muted && styles.controlLabelMuted]}>
            {muted ? 'Unmute' : 'Mute'}
          </Text>
        </TouchableOpacity>

        {activationMode === 'push_to_talk' && (
          <Pressable
            style={({ pressed }) => [
              styles.holdButton,
              (pressed || holdListening) && styles.holdButtonActive,
            ]}
            onPressIn={startHoldListening}
            onPressOut={handleEndHold}
          >
            <Ionicons
              name="hand-left"
              size={24}
              color={colors.session.text}
            />
            <Text style={[styles.controlLabel, holdListening && styles.controlLabelMuted]}>
              Hold
            </Text>
          </Pressable>
        )}

        <TouchableOpacity style={styles.endButton} onPress={handleEnd}>
          <Ionicons name="close" size={26} color={colors.session.text} />
        </TouchableOpacity>
      </View>

      {/* Settings modal */}
      <SettingsModal
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        activationMode={activationMode}
        onChangeActivation={setActivationMode}
        voiceName={voiceName}
        onChangeVoice={handleVoiceChange}
      />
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
    paddingHorizontal: spacing.xxxl,
  },
  vignette: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    borderWidth: 0,
    // Subtle darkening around edges for UI legibility
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 80,
  },

  // ── Permission / error states ──
  permissionIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.session.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  errorIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(239, 83, 80, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  infoTitle: {
    ...typography.h1,
    color: colors.session.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  infoText: {
    color: colors.session.textSecondary,
    ...typography.body,
    textAlign: 'center',
    lineHeight: 24,
  },
  actionButton: {
    marginTop: spacing.xxl,
    backgroundColor: colors.session.accent,
    paddingHorizontal: spacing.xxxl,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    minWidth: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonText: {
    color: colors.session.bg,
    ...typography.button,
  },
  secondaryButton: {
    marginTop: spacing.md,
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.session.border,
    paddingHorizontal: spacing.xxxl,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    minWidth: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: colors.session.textSecondary,
    ...typography.button,
  },

  // ── Detection boxes ──
  detectionBox: {
    position: 'absolute',
    width: '50%',
    height: '30%',
    borderWidth: 2,
    borderRadius: radii.md,
    backgroundColor: 'rgba(128, 128, 128, 0.1)',
  },
  detectionLabel: {
    position: 'absolute',
    bottom: -1,
    left: -1,
    right: -1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomLeftRadius: radii.md - 2,
    borderBottomRightRadius: radii.md - 2,
  },
  detectionLabelText: {
    color: 'rgba(255, 255, 255, 0.95)',
    ...typography.buttonSm,
  },
  detectionDescription: {
    color: 'rgba(255, 255, 255, 0.5)',
    ...typography.tiny,
    marginTop: 2,
  },
  detectionConfirmedText: {
    color: 'rgba(80, 200, 120, 0.95)',
    ...typography.tiny,
    fontFamily: 'Mulish_600SemiBold',
    marginTop: 2,
  },
  detectionActions: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  confirmBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(80, 200, 120, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dismissBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(180, 60, 60, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Controls ──
  controlBar: {
    position: 'absolute',
    bottom: 48,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xxl,
    zIndex: 10,
  },
  controlButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  controlButtonMuted: {
    backgroundColor: '#EF5350',
    borderColor: '#EF5350',
  },
  controlLabel: {
    color: colors.session.text,
    ...typography.tiny,
    marginTop: 2,
    fontFamily: 'Mulish_500Medium',
  },
  controlLabelMuted: {
    color: colors.session.text,
  },
  holdButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  holdButtonActive: {
    backgroundColor: colors.session.accent,
    borderColor: colors.session.accent,
  },
  holdIndicator: {
    position: 'absolute',
    bottom: 140,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  holdPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  holdLabel: {
    color: colors.session.text,
    ...typography.buttonSm,
  },
  endButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EF5350',
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingsButton: {
    position: 'absolute',
    top: 62,
    right: layout.screenPadding,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 11,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  testBanner: {
    position: 'absolute',
    top: 110,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.session.accent,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    zIndex: 12,
  },
  testBannerText: {
    ...typography.overline,
    fontSize: 11,
    color: colors.session.bg,
    letterSpacing: 1,
  },
  voiceContainer: {
    position: 'absolute',
    bottom: 190,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
});

const modalStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    backgroundColor: colors.bg.card,
    borderTopLeftRadius: radii.lg + 4,
    borderTopRightRadius: radii.lg + 4,
    paddingBottom: 44,
    paddingHorizontal: layout.screenPadding,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
    marginBottom: spacing.lg,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg.input,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...typography.h2,
    color: colors.text.primary,
  },
  sectionLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bg.input,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderRadius: radii.md,
    marginBottom: spacing.sm,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  optionRowSelected: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  optionText: {
    flex: 1,
  },
  optionTitle: {
    ...typography.label,
    color: colors.text.primary,
  },
  optionTitleSelected: {
    color: colors.primary,
  },
  optionDesc: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
