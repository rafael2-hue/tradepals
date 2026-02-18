import React, { useEffect, useRef, useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Animated,
  ActivityIndicator,
  DimensionValue,
  Modal,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Audio } from 'expo-av';
import { colors } from '../constants/colors';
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

const NUM_BARS = 24;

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

// ── Shimmer Text (for "Thinking" state) ──────────────────────────────

function ShimmerText({ text, style }: { text: string; style?: any }) {
  const chars = text.split('');
  const anims = useRef(chars.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const loop = () => {
      // Reset all to 0
      anims.forEach((a) => a.setValue(0));
      // Stagger: each character lights up in sequence
      const stagger = Animated.stagger(
        60,
        anims.map((anim) =>
          Animated.sequence([
            Animated.timing(anim, {
              toValue: 1,
              duration: 300,
              useNativeDriver: false,
            }),
            Animated.timing(anim, {
              toValue: 0,
              duration: 400,
              useNativeDriver: false,
            }),
          ])
        )
      );
      stagger.start(() => {
        // Brief pause then repeat
        setTimeout(loop, 200);
      });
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

// ── Status Pill ────────────────────────────────────────────────────────

function StatusPill({
  connected,
  connecting,
  aiSpeaking,
  audioPlaying,
  holdListening,
  aiThinking,
  muted,
}: {
  connected: boolean;
  connecting: boolean;
  aiSpeaking: boolean;
  audioPlaying: boolean;
  holdListening: boolean;
  aiThinking: boolean;
  muted: boolean;
}) {
  let dotColor = '#999';
  let label = 'Offline';
  let bgColor = 'rgba(0,0,0,0.6)';
  let isThinking = false;

  if (connecting) {
    dotColor = '#FFB300';
    label = 'Connecting...';
  } else if (!connected) {
    dotColor = '#EF5350';
    label = 'Disconnected';
  } else if (aiThinking) {
    dotColor = '#999';
    label = 'Thinking';
    isThinking = true;
    bgColor = 'rgba(0,0,0,0.7)';
  } else if (holdListening) {
    dotColor = colors.accent;
    label = 'Hold — Listening';
    bgColor = 'rgba(0,0,0,0.7)';
  } else if (aiSpeaking || audioPlaying) {
    dotColor = '#66BB6A';
    label = 'AI Speaking';
    bgColor = 'rgba(0,0,0,0.7)';
  } else if (muted) {
    dotColor = '#EF5350';
    label = 'Muted';
  } else {
    dotColor = '#66BB6A';
    label = 'Listening';
  }

  return (
    <View style={styles.statusBar}>
      <View style={[styles.statusPill, { backgroundColor: bgColor }]}>
        <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
        {isThinking ? (
          <ShimmerText text={label} style={styles.statusLabel} />
        ) : (
          <Text style={styles.statusLabel}>{label}</Text>
        )}
      </View>
    </View>
  );
}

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
          <Ionicons name="checkmark" size={22} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.dismissBtn} onPress={onDismiss}>
          <Ionicons name="close" size={22} color="#fff" />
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
              <Ionicons name="close" size={24} color={colors.text.secondary} />
            </TouchableOpacity>
            <Text style={modalStyles.title}>Session settings</Text>
            <View style={{ width: 36 }} />
          </View>
          <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>

          {/* Voice */}
          <Text style={modalStyles.sectionLabel}>AI Voice</Text>
          {AVAILABLE_VOICES.map((voice) => (
            <TouchableOpacity
              key={voice.id}
              style={[
                modalStyles.optionRow,
                voiceName === voice.id && modalStyles.optionRowSelected,
              ]}
              onPress={() => onChangeVoice(voice.id)}
              activeOpacity={0.7}
            >
              <View style={modalStyles.optionText}>
                <Text style={modalStyles.optionTitle}>{voice.label}</Text>
                <Text style={modalStyles.optionDesc}>{voice.desc}</Text>
              </View>
              {voiceName === voice.id && (
                <Ionicons name="checkmark" size={22} color={colors.accent} />
              )}
            </TouchableOpacity>
          ))}

          {/* Activation */}
          <Text style={[modalStyles.sectionLabel, { marginTop: 20 }]}>Activation</Text>
          <TouchableOpacity
            style={[
              modalStyles.optionRow,
              activationMode === 'hands_free' && modalStyles.optionRowSelected,
            ]}
            onPress={() => onChangeActivation('hands_free')}
            activeOpacity={0.7}
          >
            <View style={modalStyles.optionText}>
              <Text style={modalStyles.optionTitle}>Hands free</Text>
              <Text style={modalStyles.optionDesc}>Best for quiet environments</Text>
            </View>
            {activationMode === 'hands_free' && (
              <Ionicons name="checkmark" size={22} color={colors.accent} />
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
              <Text style={modalStyles.optionTitle}>Push to talk</Text>
              <Text style={modalStyles.optionDesc}>Hold to speak, release to send</Text>
            </View>
            {activationMode === 'push_to_talk' && (
              <Ionicons name="checkmark" size={22} color={colors.accent} />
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
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.infoText}>Requesting permissions...</Text>
      </View>
    );
  }

  // ── Camera permission denied ──
  if (!cameraPermission?.granted) {
    return (
      <View style={styles.centeredContainer}>
        <Ionicons name="camera-outline" size={48} color={colors.white} />
        <Text style={styles.infoText}>Camera access is required for the AI assistant</Text>
        <TouchableOpacity style={styles.actionButton} onPress={requestCameraPermission}>
          <Text style={styles.actionButtonText}>Grant Camera Access</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionButton, styles.secondaryButton]} onPress={() => navigation.goBack()}>
          <Text style={[styles.actionButtonText, styles.secondaryButtonText]}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── Error state (overlay on camera instead of replacing it) ──
  if (error && !connected) {
    return (
      <View style={styles.centeredContainer}>
        <Ionicons name="warning-outline" size={48} color="#EF5350" />
        <Text style={styles.infoText}>{error}</Text>
        <TouchableOpacity style={styles.actionButton} onPress={() => connect(geminiTraining, learningData ?? undefined)}>
          <Text style={styles.actionButtonText}>Retry Connection</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionButton, styles.secondaryButton]} onPress={() => navigation.goBack()}>
          <Text style={[styles.actionButtonText, styles.secondaryButtonText]}>Go Back</Text>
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
          <Ionicons name="flask-outline" size={14} color={colors.white} />
          <Text style={styles.testBannerText}>TEST MODE — This session won't be saved</Text>
        </View>
      )}

      {/* Settings gear button */}
      <TouchableOpacity
        style={styles.settingsButton}
        onPress={() => setShowSettings(true)}
      >
        <Ionicons name="settings-outline" size={22} color={colors.white} />
      </TouchableOpacity>

      {/* Voice visualizer — shown while AI audio is playing */}
      {(aiSpeaking || audioPlaying) && (
        <View style={styles.voiceContainer}>
          <VoiceBars color={colors.white} />
        </View>
      )}

      {/* Hold-to-listen indicator */}
      {holdListening && (
        <View style={styles.holdIndicator}>
          <View style={styles.holdPill}>
            <Ionicons name="ear-outline" size={18} color={colors.white} />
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
            size={26}
            color={colors.white}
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
              size={26}
              color={colors.white}
            />
            <Text style={[styles.controlLabel, holdListening && styles.controlLabelMuted]}>
              Hold
            </Text>
          </Pressable>
        )}

        <TouchableOpacity style={styles.endButton} onPress={handleEnd}>
          <Ionicons name="close" size={28} color={colors.white} />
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
    backgroundColor: colors.black,
  },
  centeredContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.black,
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

  // ── Status pill ──
  statusBar: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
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

  // ── Voice bars ──
  voiceContainer: {
    position: 'absolute',
    bottom: 190,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 20,
  },
  bar: {
    width: 3,
    borderRadius: 2,
  },

  // ── Detection boxes ──
  detectionBox: {
    position: 'absolute',
    width: '50%',
    height: '30%',
    borderWidth: 2,
    borderRadius: 8,
    backgroundColor: 'rgba(128, 128, 128, 0.1)',
  },
  detectionLabel: {
    position: 'absolute',
    bottom: -1,
    left: -1,
    right: -1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
  },
  detectionLabelText: {
    color: 'rgba(255, 255, 255, 0.95)',
    fontSize: 14,
    fontWeight: '600',
  },
  detectionDescription: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 11,
    marginTop: 2,
  },
  detectionConfirmedText: {
    color: 'rgba(80, 200, 120, 0.95)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  detectionActions: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    gap: 8,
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
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 32,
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
    color: colors.white,
    fontSize: 10,
    marginTop: 2,
    fontWeight: '500',
  },
  controlLabelMuted: {
    color: colors.white,
  },
  holdButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  holdButtonActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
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
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 8,
  },
  holdLabel: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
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
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 11,
  },
  testBanner: {
    position: 'absolute',
    top: 110,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 149, 0, 0.85)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    zIndex: 12,
  },
  testBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: 0.3,
  },
});

const modalStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 40,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
    marginBottom: 8,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.bg.grouped,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    color: colors.text.primary,
    fontSize: 17,
    fontWeight: '600',
  },
  sectionLabel: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 12,
    marginBottom: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bg.grouped,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 6,
  },
  optionRowSelected: {
    backgroundColor: 'rgba(0,122,255,0.08)',
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  optionText: {
    flex: 1,
  },
  optionTitle: {
    color: colors.text.primary,
    fontSize: 16,
    fontWeight: '500',
  },
  optionDesc: {
    color: colors.text.secondary,
    fontSize: 13,
    marginTop: 2,
  },
});
