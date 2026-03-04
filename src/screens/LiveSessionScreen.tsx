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
  StatusBar,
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
import { TAB_BAR_DEFAULT_STYLE } from '../constants/navigation';
import { EquipmentHighlight } from '../types/detection';
import PCMPlayer from '../../modules/pcm-player';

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
        {/* Frosted glass label */}
        <View style={styles.detectionLabelFrost}>
          <Text style={styles.detectionLabelText}>{highlight.equipment_name}</Text>
          <Text style={styles.detectionConfirmedText}>Confirmed</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.detectionBox, pos, { borderColor }]}>
      <View style={styles.detectionLabelFrost}>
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
          <View style={modalStyles.header}>
            <TouchableOpacity onPress={onClose} style={modalStyles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.text.primary} />
            </TouchableOpacity>
            <Text style={modalStyles.title}>Settings</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
            <Text style={modalStyles.sectionLabel}>AI VOICE</Text>
            {AVAILABLE_VOICES.map((voice) => {
              const selected = voiceName === voice.id;
              return (
                <TouchableOpacity
                  key={voice.id}
                  style={[modalStyles.optionRow, selected && modalStyles.optionRowSelected]}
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

            <Text style={[modalStyles.sectionLabel, { marginTop: spacing.xxl }]}>ACTIVATION</Text>
            <TouchableOpacity
              style={[modalStyles.optionRow, activationMode === 'hands_free' && modalStyles.optionRowSelected]}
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
              style={[modalStyles.optionRow, activationMode === 'push_to_talk' && modalStyles.optionRowSelected]}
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

  useEffect(() => {
    const parent = navigation.getParent?.();
    if (parent) {
      parent.setOptions({ tabBarStyle: { display: 'none' } });
      return () => {
        parent.setOptions({ tabBarStyle: TAB_BAR_DEFAULT_STYLE });
      };
    }
  }, [navigation]);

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
    if (activationMode !== 'hands_free') return;
    if (!connected || !hasAiSpokenOnce.current) return;
    if (aiSpeaking || audioPlaying) return;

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

  const handleVoiceChange = useCallback((newVoice: string) => {
    setVoiceName(newVoice);
    setShowSettings(false);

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

  // ── Error state ──
  if (error && !connected) {
    return (
      <View style={styles.centeredContainer}>
        <View style={styles.errorIconCircle}>
          <Ionicons name="warning-outline" size={32} color={colors.status.error} />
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
      <StatusBar barStyle="light-content" />
      {/* Camera */}
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
      />

      {/* Bottom gradient overlay for contrast */}
      <View style={styles.bottomGradient} pointerEvents="none" />

      {/* Equipment highlights */}
      {highlights.map((hl) => (
        <HighlightOverlay
          key={hl.id}
          highlight={hl}
          onConfirm={() => confirmHighlight(hl.id)}
          onDismiss={() => dismissHighlight(hl.id)}
        />
      ))}

      {/* Frosted glass top bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarContent}>
          <StatusPill
            connected={connected}
            connecting={connecting}
            aiSpeaking={aiSpeaking}
            audioPlaying={audioPlaying}
            holdListening={holdListening}
            aiThinking={aiThinking}
            muted={muted}
          />
          <TouchableOpacity
            style={styles.settingsGear}
            onPress={() => setShowSettings(true)}
          >
            <Ionicons name="settings-outline" size={20} color={colors.session.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Test mode banner */}
      {testMode && (
        <View style={styles.testBanner}>
          <Ionicons name="flask-outline" size={14} color={colors.session.bg} />
          <Text style={styles.testBannerText}>TEST MODE</Text>
        </View>
      )}

      {/* Voice visualizer */}
      {(aiSpeaking || audioPlaying) && (
        <View style={styles.voiceContainer}>
          <VoiceBars color={colors.session.accent} />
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

      {/* Frosted glass control pill at bottom */}
      <View style={styles.controlPillWrapper}>
        <View style={styles.controlPill}>
          <TouchableOpacity
            style={[styles.controlButton, muted && styles.controlButtonMuted]}
            onPress={toggleMute}
          >
            <Ionicons
              name={muted ? 'mic-off' : 'mic'}
              size={24}
              color={colors.session.text}
            />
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
            </Pressable>
          )}

          <TouchableOpacity style={styles.endButton} onPress={handleEnd}>
            <Ionicons name="close" size={26} color={colors.session.text} />
          </TouchableOpacity>
        </View>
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

  // ── Bottom gradient ──
  bottomGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 200,
    backgroundColor: 'transparent',
    // Simulated gradient with shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -60 },
    shadowOpacity: 0.6,
    shadowRadius: 60,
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

  // ── Detection boxes with frosted labels ──
  detectionBox: {
    position: 'absolute',
    width: '50%',
    height: '30%',
    borderWidth: 2,
    borderRadius: radii.md,
    backgroundColor: 'rgba(128, 128, 128, 0.1)',
  },
  detectionLabelFrost: {
    position: 'absolute',
    bottom: -1,
    left: -1,
    right: -1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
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
    fontFamily: typography.captionBold.fontFamily,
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
  settingsGear: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Test banner ──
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

  // ── Voice container ──
  voiceContainer: {
    position: 'absolute',
    bottom: 190,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },

  // ── Hold indicator ──
  holdIndicator: {
    position: 'absolute',
    bottom: 170,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  holdPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
    gap: spacing.sm,
  },
  holdLabel: {
    color: colors.session.text,
    ...typography.buttonSm,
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
  holdButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  holdButtonActive: {
    backgroundColor: colors.session.accent,
  },
  endButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.status.error,
    justifyContent: 'center',
    alignItems: 'center',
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
    backgroundColor: colors.selectedLight,
    borderColor: colors.selected,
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
