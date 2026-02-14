import React, { useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
  DimensionValue,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import { colors } from '../constants/colors';
import { useGeminiLive } from '../hooks/useGeminiLive';
import { useCameraFrames } from '../hooks/useCameraFrames';
import { useAudioSession } from '../hooks/useAudioSession';
import { useAuth } from '../contexts/AuthContext';
import { saveJob } from '../lib/storage';
import { ElectricianTraining } from '../lib/gemini-config';
import { EquipmentHighlight } from '../types/detection';
import { Job } from '../types/job';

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

function VoiceBars() {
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

export default function LiveSessionScreen({ navigation }: { navigation: any }) {
  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice('back');
  const { user, electrician, aiTraining } = useAuth();
  const hasNavigatedRef = useRef(false);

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
  const { muted, toggleMute, aiSpeaking } = useAudioSession(client, connected);

  useEffect(() => {
    const training: ElectricianTraining | undefined =
      electrician
        ? {
            businessName: electrician.business_name,
            contactName: electrician.contact_name,
            hourlyRate: aiTraining?.hourly_rate ?? null,
            calloutFee: aiTraining?.callout_fee ?? null,
            services: aiTraining?.services ?? [],
            customInstructions: aiTraining?.custom_instructions ?? null,
          }
        : undefined;
    connect(training);
    return () => {
      disconnect();
    };
  }, []);

  useEffect(() => {
    if (quote && !hasNavigatedRef.current) {
      hasNavigatedRef.current = true;
      const job: Job = {
        id: `job-${Date.now()}`,
        conversation: getTranscript(),
        quote,
        equipment: getConfirmedEquipment(),
        paymentStatus: 'unpaid',
        createdAt: Date.now(),
        source: 'live',
      };
      if (user?.id) saveJob(job, user.id);

      disconnect();
      navigation.replace('QuoteReview', {
        quote,
        transcript: job.conversation,
        equipment: job.equipment,
        source: 'live',
      });
    }
  }, [quote]);

  const handleEnd = useCallback(() => {
    disconnect();
    navigation.goBack();
  }, [disconnect, navigation]);

  if (!device) {
    return (
      <View style={styles.centeredContainer}>
        <Text style={styles.errorText}>No camera device found</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => navigation.goBack()}>
          <Text style={styles.retryText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (connecting) {
    return (
      <View style={styles.centeredContainer}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.connectingText}>Connecting to AI assistant...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centeredContainer}>
        <Ionicons name="warning-outline" size={48} color={colors.status.error} />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => connect()}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={connected}
        photo={true}
      />

      {highlights.map((hl) => (
        <HighlightOverlay
          key={hl.id}
          highlight={hl}
          onConfirm={() => confirmHighlight(hl.id)}
          onDismiss={() => dismissHighlight(hl.id)}
        />
      ))}

      {aiSpeaking && (
        <View style={styles.statusBar}>
          <View style={styles.statusContent}>
            <View style={[styles.statusDot, styles.statusDotSpeaking]} />
            <Text style={styles.statusText}>AI Speaking</Text>
          </View>
        </View>
      )}

      {aiSpeaking && (
        <View style={styles.voiceContainer}>
          <VoiceBars />
        </View>
      )}

      <View style={styles.controlBar}>
        <TouchableOpacity
          style={[styles.controlButton, muted && styles.controlButtonMuted]}
          onPress={toggleMute}
        >
          <Ionicons
            name={muted ? 'mic-off' : 'mic'}
            size={26}
            color={muted ? colors.white : colors.black}
          />
          <Text style={[styles.controlLabel, muted && styles.controlLabelMuted]}>
            {muted ? 'Unmute' : 'Mute'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.endButton} onPress={handleEnd}>
          <Ionicons name="close" size={28} color={colors.white} />
        </TouchableOpacity>
      </View>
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
  connectingText: {
    color: colors.white,
    fontSize: 17,
    marginTop: 16,
    textAlign: 'center',
  },
  errorText: {
    color: colors.white,
    fontSize: 17,
    marginTop: 16,
    textAlign: 'center',
    lineHeight: 24,
  },
  retryButton: {
    marginTop: 24,
    backgroundColor: colors.accent,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 14,
  },
  retryText: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '600',
  },
  statusBar: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  statusContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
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
  statusDotSpeaking: {
    backgroundColor: colors.status.success,
  },
  statusText: {
    color: colors.black,
    fontSize: 14,
    fontWeight: '600',
  },
  voiceContainer: {
    position: 'absolute',
    bottom: 140,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 28,
    gap: 3,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 16,
  },
  bar: {
    width: 3,
    borderRadius: 2,
    backgroundColor: colors.black,
  },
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
  controlBar: {
    position: 'absolute',
    bottom: 50,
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
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButtonMuted: {
    backgroundColor: colors.status.error,
  },
  controlLabel: {
    color: colors.black,
    fontSize: 10,
    marginTop: 2,
    fontWeight: '500',
  },
  controlLabelMuted: {
    color: colors.white,
  },
  endButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.status.error,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
