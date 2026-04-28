import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Animated,
  Dimensions,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../../hooks/useColors';
import { TAB_BAR_DEFAULT_STYLE } from '../../constants/navigation';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { EICRCertificate } from '../../types/eicr';
import { useVoiceCapture } from '../../hooks/useVoiceCapture';
import LiveWaveform from '../../components/ui/LiveWaveform';
import { CarouselDots } from '../../components/ui';

const VOICE_CAPTURE_ONBOARDED_KEY = 'eicr_voice_capture_onboarded';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

const SLIDES = [
  {
    icon: 'mic' as const,
    title: 'Describe the installation',
    subtitle: 'Talk through the property\'s electrical setup — consumer unit, circuits, and condition',
  },
  {
    icon: 'alert-circle' as const,
    title: 'Mention observations',
    subtitle: 'Call out any defects, damage, or areas of concern as you inspect',
  },
  {
    icon: 'checkmark-circle' as const,
    title: 'We\'ll fill the form',
    subtitle: 'Our AI will extract the details and populate your certificate sections automatically',
  },
];

type ScreenState = 'onboarding' | 'idle' | 'recording' | 'processing';

export default function EICRVoiceCaptureScreen({ navigation, route }: { navigation: any; route: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const certificate = route.params?.certificate as EICRCertificate;
  const forceOnboarding = route.params?.forceOnboarding as boolean | undefined;
  const insets = useSafeAreaInsets();
  const [screenState, setScreenState] = useState<ScreenState>('onboarding');
  const [currentSlide, setCurrentSlide] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  // Check if user has already seen the onboarding — skip if so
  useEffect(() => {
    if (forceOnboarding) return; // Always show if explicitly requested
    AsyncStorage.getItem(VOICE_CAPTURE_ONBOARDED_KEY).then((val) => {
      if (val) setScreenState('idle');
    });
  }, [forceOnboarding]);

  // Hide the tab bar when this screen is mounted
  useEffect(() => {
    const parent = navigation.getParent?.();
    if (parent) {
      parent.setOptions({ tabBarStyle: { display: 'none' } });
    }
    return () => {
      if (parent) {
        parent.setOptions({ tabBarStyle: TAB_BAR_DEFAULT_STYLE });
      }
    };
  }, [navigation]);

  const {
    isRecording,
    amplitude,
    transcript,
    partialTranscript,
    isProcessing,
    error,
    duration,
    micReady,
    startRecording,
    finish,
    cancel,
  } = useVoiceCapture({ certificate });

  const handleDone = async () => {
    const mapped = await finish();
    if (Object.keys(mapped).length > 0) {
      navigation.navigate('EICRFieldFill', {
        certificate,
        mode: 'camera',
        cameraResults: mapped,
      });
    }
  };

  const handleCancel = () => {
    cancel();
    navigation.goBack();
  };

  const handleGetStarted = () => {
    AsyncStorage.setItem(VOICE_CAPTURE_ONBOARDED_KEY, 'true');
    setScreenState('idle');
  };

  const prevSlideRef = useRef(0);

  const onMomentumScrollEnd = (e: any) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setCurrentSlide(index);
    if (index !== prevSlideRef.current) {
      Haptics.selectionAsync();
      prevSlideRef.current = index;
    }
  };

  // ── Onboarding carousel ──
  if (screenState === 'onboarding') {
    return (
      <View style={[styles.container, styles.onboardingContainer, { paddingTop: insets.top }]}>
        <StatusBar barStyle="dark-content" />
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.onboardingBackButton}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="chevron-back" size={24} color="#0E0E0C" />
        </TouchableOpacity>

        <View style={styles.carouselContainer}>
          <Animated.ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onMomentumScrollEnd}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { x: scrollX } } }],
              { useNativeDriver: false },
            )}
            scrollEventThrottle={16}
            decelerationRate="fast"
          >
            {SLIDES.map((slide, i) => {
              const opacity = scrollX.interpolate({
                inputRange: [
                  (i - 1) * SCREEN_WIDTH,
                  i * SCREEN_WIDTH,
                  (i + 1) * SCREEN_WIDTH,
                ],
                outputRange: [0, 1, 0],
                extrapolate: 'clamp',
              });
              const translateY = scrollX.interpolate({
                inputRange: [
                  (i - 1) * SCREEN_WIDTH,
                  i * SCREEN_WIDTH,
                  (i + 1) * SCREEN_WIDTH,
                ],
                outputRange: [30, 0, 30],
                extrapolate: 'clamp',
              });
              return (
                <View key={i} style={styles.slide}>
                  <Animated.View style={{ alignItems: 'center', opacity, transform: [{ translateY }] }}>
                    <View style={styles.slideIconContainer}>
                      <Ionicons name={slide.icon} size={48} color={colors.accent} />
                    </View>
                    <Text style={styles.slideTitle}>{slide.title}</Text>
                    <Text style={styles.slideSubtitle}>{slide.subtitle}</Text>
                  </Animated.View>
                </View>
              );
            })}
          </Animated.ScrollView>

          {/* Animated dot indicators */}
          <CarouselDots
            count={SLIDES.length}
            scrollX={scrollX}
            pageWidth={SCREEN_WIDTH}
            style={styles.dotsContainer}
          />
        </View>

        {/* Bottom area */}
        <View style={styles.bottomArea}>
          {currentSlide === SLIDES.length - 1 ? (
            <TouchableOpacity
              style={styles.getStartedButton}
              onPress={handleGetStarted}
              activeOpacity={0.85}
            >
              <Text style={styles.getStartedText}>Get Started</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.swipeHint}>Swipe to continue</Text>
          )}
        </View>
      </View>
    );
  }

  // ── Main voice capture flow ──
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleCancel} style={styles.backBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Ionicons name="chevron-back" size={24} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Voice Capture</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Full-screen centre content */}
      <View style={styles.centre}>
        {!isRecording ? (
          /* ── Idle state: single blue AI mic in the centre ── */
          <>
            <TouchableOpacity
              style={[styles.idleMicButton, !micReady && styles.buttonDisabled]}
              onPress={startRecording}
              disabled={!micReady}
              activeOpacity={0.7}
            >
              <Ionicons name="mic" size={48} color={colors.white} />
            </TouchableOpacity>
            <Text style={styles.hint}>Tap to start recording</Text>
            {error && <Text style={styles.errorText}>{error}</Text>}
          </>
        ) : (
          /* ── Recording state: waveform + timer + done button ── */
          <>
            <LiveWaveform amplitude={amplitude} isActive={isRecording} />

            <Text style={styles.duration}>{formatDuration(duration)}</Text>

            <Text style={styles.hint}>Speak naturally about the installation...</Text>

            {/* Live partial transcript */}
            {(partialTranscript || transcript) && (
              <View style={styles.transcriptBox}>
                <Text style={styles.transcriptText} numberOfLines={4}>
                  {partialTranscript || transcript.slice(-200)}
                </Text>
              </View>
            )}

            {error && <Text style={styles.errorText}>{error}</Text>}

            {/* Stop button — SPT-146: red stop button while recording so
                it reads "tap to stop" rather than "submit". */}
            <View style={styles.doneWrapper}>
              <TouchableOpacity
                style={styles.doneButton}
                onPress={handleDone}
                activeOpacity={0.7}
              >
                <Ionicons name="stop" size={28} color={colors.white} />
              </TouchableOpacity>
              <Text style={styles.doneHint}>Tap to stop</Text>
              <TouchableOpacity onPress={handleCancel} style={styles.cancelTouch}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {/* Processing overlay */}
      {isProcessing && (
        <View style={styles.processingOverlay}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.processingText}>Processing your dictation...</Text>
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },

  // ── Onboarding carousel ──
  onboardingContainer: {
    backgroundColor: colors.bg.screen,
  },
  onboardingBackButton: {
    marginLeft: spacing.lg,
    marginTop: spacing.sm,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  carouselContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  slide: {
    width: SCREEN_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: layout.screenPadding + spacing.lg,
  },
  slideIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.bg.card,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xxl,
    ...shadows.sm,
  },
  slideTitle: {
    ...typography.h1,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  slideSubtitle: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  dotsContainer: {
    marginTop: spacing.xxl,
  },
  bottomArea: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
    alignItems: 'center',
  },
  getStartedButton: {
    backgroundColor: colors.accent,
    borderRadius: radii.lg,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xxxl,
    width: '100%',
    alignItems: 'center',
    ...shadows.sm,
  },
  getStartedText: {
    ...typography.button,
    color: colors.white,
  },
  swipeHint: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    paddingVertical: spacing.lg,
  },

  // ── Voice capture header ──
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerTitle: {
    ...typography.label,
    color: colors.text.primary,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },

  // Centre — everything lives here, no separate bottom area
  centre: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },

  // ── Idle state ──
  // SPT-48 — record button: red (recording convention), no glow, mic icon.
  // Uses the standard shadows.button so it sits consistently with the rest
  // of the app's buttons (see components/ui/IconButton, Button).
  idleMicButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.status.error,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.button,
  },
  buttonDisabled: {
    opacity: 0.4,
  },

  // ── Recording state ──
  duration: {
    ...typography.h1,
    color: colors.text.primary,
    marginTop: spacing.xl,
    fontVariant: ['tabular-nums'],
  },
  hint: {
    ...typography.bodySm,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
  transcriptBox: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    maxHeight: 100,
  },
  transcriptText: {
    ...typography.bodySm,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  errorText: {
    ...typography.bodySm,
    color: '#FF6B6B',
    textAlign: 'center',
    marginTop: spacing.md,
  },

  // Done button area
  doneWrapper: {
    alignItems: 'center',
    marginTop: spacing.xxl,
  },
  doneButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.status.error,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.button,
  },
  doneHint: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: spacing.md,
  },
  cancelTouch: {
    marginTop: spacing.lg,
    padding: spacing.sm,
  },
  cancelText: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },

  // Processing overlay — fully opaque so nothing shows through
  processingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.bg.screen,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xl,
    zIndex: 100,
  },
  processingText: {
    ...typography.label,
    color: colors.text.primary,
  },
});
