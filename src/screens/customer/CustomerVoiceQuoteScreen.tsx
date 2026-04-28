import React, { useState, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  TextInput,
  Dimensions,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { useVoiceCapture } from '../../hooks/useVoiceCapture';
import { generateManualQuote } from '../../lib/gemini-manual';
import LiveWaveform from '../../components/ui/LiveWaveform';
import { Quote } from '../../types/quote';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

type ScreenState = 'onboarding' | 'idle' | 'recording' | 'processing' | 'contact';

const SLIDES = [
  {
    icon: 'mic' as const,
    title: 'Describe the work',
    subtitle: 'Tell us what electrical work you need done',
  },
  {
    icon: 'location' as const,
    title: 'Mention the details',
    subtitle: 'Include the room, number of items, and any issues',
  },
  {
    icon: 'checkmark-circle' as const,
    title: "We'll handle the rest",
    subtitle: 'Our AI will generate a detailed quote in seconds',
  },
];

export default function CustomerVoiceQuoteScreen({
  navigation,
}: {
  navigation: any;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const [screenState, setScreenState] = useState<ScreenState>('idle');
  const [currentSlide, setCurrentSlide] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const [pendingQuote, setPendingQuote] = useState<Quote | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  const onProcess = useCallback(async (transcript: string) => {
    const quote = await generateManualQuote({
      name: 'Customer',
      phone: '',
      email: '',
      address: '',
      description: transcript,
      photos: [],
    });
    return quote;
  }, []);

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
  } = useVoiceCapture({ onProcess });

  const handleGetStarted = () => {
    setScreenState('idle');
  };

  const handleStartRecording = async () => {
    setScreenState('recording');
    await startRecording();
  };

  const handleDone = async () => {
    setScreenState('processing');
    try {
      const quote = await finish();
      if (quote && quote.job_summary) {
        setPendingQuote(quote);
        setScreenState('contact');
      } else {
        setScreenState('idle');
        Alert.alert(
          'Could not generate quote',
          'Please try again and describe the work in more detail.',
        );
      }
    } catch (e: any) {
      setScreenState('idle');
      Alert.alert('Error', e?.message || 'Something went wrong. Please try again.');
    }
  };

  const handleContinueToQuote = () => {
    if (!pendingQuote) return;

    // Update the quote with the customer's name if provided
    const finalQuote = customerName.trim()
      ? { ...pendingQuote, customer_name: customerName.trim() }
      : pendingQuote;

    navigation.replace('QuoteReview', {
      quote: finalQuote,
      transcript: [],
      equipment: [],
      source: 'voice',
      customerPhone: customerPhone.trim() || undefined,
    });
  };

  const handleCancel = () => {
    if (isRecording) {
      cancel();
    }
    if (screenState === 'recording') {
      setScreenState('idle');
    } else {
      navigation.goBack();
    }
  };

  const handleBack = () => {
    if (screenState === 'idle') {
      navigation.goBack();
    } else if (screenState === 'recording') {
      cancel();
      setScreenState('idle');
    }
  };

  const onMomentumScrollEnd = (e: any) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setCurrentSlide(index);
  };

  // ── Onboarding carousel ──
  if (screenState === 'onboarding') {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text.primary} />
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
            {SLIDES.map((slide, i) => (
              <View key={i} style={styles.slide}>
                <View style={styles.slideIconContainer}>
                  <Ionicons name={slide.icon} size={48} color={colors.payment} />
                </View>
                <Text style={styles.slideTitle}>{slide.title}</Text>
                <Text style={styles.slideSubtitle}>{slide.subtitle}</Text>
              </View>
            ))}
          </Animated.ScrollView>

          {/* Animated dot indicators */}
          <View style={styles.dots}>
            {SLIDES.map((_, i) => {
              const dotWidth = scrollX.interpolate({
                inputRange: [
                  (i - 1) * SCREEN_WIDTH,
                  i * SCREEN_WIDTH,
                  (i + 1) * SCREEN_WIDTH,
                ],
                outputRange: [8, 24, 8],
                extrapolate: 'clamp',
              });
              const dotOpacity = scrollX.interpolate({
                inputRange: [
                  (i - 1) * SCREEN_WIDTH,
                  i * SCREEN_WIDTH,
                  (i + 1) * SCREEN_WIDTH,
                ],
                outputRange: [0.3, 1, 0.3],
                extrapolate: 'clamp',
              });
              return (
                <Animated.View
                  key={i}
                  style={[
                    styles.dot,
                    {
                      width: dotWidth,
                      backgroundColor: colors.payment,
                      opacity: dotOpacity,
                    },
                  ]}
                />
              );
            })}
          </View>
        </View>

        {/* Get Started button — only on last slide */}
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

  // ── Processing state ──
  if (screenState === 'processing' || isProcessing) {
    return (
      <View style={[styles.container, styles.centredContainer, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.processingText}>
          Just a moment, we're getting{'\n'}your quote ready
        </Text>
      </View>
    );
  }

  // ── Contact info capture ──
  if (screenState === 'contact') {
    return (
      <KeyboardAvoidingView
        style={[styles.container, { paddingTop: insets.top }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableOpacity
          onPress={() => {
            // Skip contact — go straight to quote
            handleContinueToQuote();
          }}
          style={styles.skipButton}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>

        <ScrollView
          contentContainerStyle={styles.contactContainer}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.contactIconCircle}>
            <Ionicons name="person-outline" size={32} color={colors.accent} />
          </View>
          <Text style={styles.contactTitle}>Almost there!</Text>
          <Text style={styles.contactSubtitle}>
            Add your details so the electrician can follow up with you
          </Text>

          <View style={styles.contactForm}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Your name</Text>
              <TextInput
                style={styles.textInput}
                value={customerName}
                onChangeText={setCustomerName}
                placeholder="e.g. John Smith"
                placeholderTextColor={colors.text.tertiary}
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="next"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Phone number</Text>
              <TextInput
                style={styles.textInput}
                value={customerPhone}
                onChangeText={setCustomerPhone}
                placeholder="e.g. 07700 900123"
                placeholderTextColor={colors.text.tertiary}
                keyboardType="phone-pad"
                returnKeyType="done"
              />
            </View>
          </View>
        </ScrollView>

        <View style={styles.bottomArea}>
          <TouchableOpacity
            style={styles.getStartedButton}
            onPress={handleContinueToQuote}
            activeOpacity={0.85}
          >
            <Text style={styles.getStartedText}>View My Quote</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // ── Idle state ──
  if (screenState === 'idle' && !isRecording) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text.primary} />
        </TouchableOpacity>

        <View style={styles.centre}>
          <TouchableOpacity
            style={[styles.micButton, !micReady && styles.buttonDisabled]}
            onPress={handleStartRecording}
            disabled={!micReady}
            activeOpacity={0.7}
          >
            <Ionicons name="mic" size={48} color={colors.white} />
          </TouchableOpacity>
          <Text style={styles.idleHint}>Tap to start recording</Text>
          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
      </View>
    );
  }

  // ── Recording state ──
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <TouchableOpacity
        onPress={handleBack}
        style={styles.backButton}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      >
        <Ionicons name="chevron-back" size={24} color={colors.text.primary} />
      </TouchableOpacity>

      <View style={styles.centre}>
        <LiveWaveform amplitude={amplitude} isActive={isRecording} color={colors.payment} />

        <Text style={styles.duration}>{formatDuration(duration)}</Text>

        {/* Live partial transcript */}
        {(partialTranscript || transcript) && (
          <View style={styles.transcriptBox}>
            <Text style={styles.transcriptText} numberOfLines={4}>
              {partialTranscript || transcript.slice(-200)}
            </Text>
          </View>
        )}

        {error && <Text style={styles.errorText}>{error}</Text>}

        {/* Stop button — SPT-146: replaces the green "Done" checkmark with
            a red stop button so the affordance reads as "this is recording,
            tap to stop" rather than "submit". */}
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
      </View>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  centredContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },

  // ── Back button ──
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    marginLeft: spacing.lg,
    marginTop: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },

  // ── Onboarding carousel ──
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
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xxl,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border.default,
  },
  dotActive: {
    backgroundColor: colors.payment,
  },
  bottomArea: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
    alignItems: 'center',
  },
  getStartedButton: {
    backgroundColor: colors.payment,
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

  // ── Centre content (idle + recording) ──
  centre: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },

  // SPT-48 — red recording button, no glow; uses the standard button shadow
  // so it sits consistently with the rest of the app.
  micButton: {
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
  idleHint: {
    ...typography.bodySm,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: spacing.lg,
  },

  // ── Recording ──
  duration: {
    ...typography.h1,
    color: colors.text.primary,
    marginTop: spacing.xl,
    fontVariant: ['tabular-nums'],
  },
  transcriptBox: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    maxHeight: 100,
  },
  transcriptText: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  errorText: {
    ...typography.bodySm,
    color: colors.status.error,
    textAlign: 'center',
    marginTop: spacing.md,
  },

  // ── Done button ──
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
    color: colors.text.tertiary,
  },

  // ── Processing ──
  processingText: {
    ...typography.label,
    color: colors.text.primary,
    textAlign: 'center',
    marginTop: spacing.xl,
    lineHeight: 24,
  },

  // ── Contact info capture ──
  skipButton: {
    alignSelf: 'flex-end',
    padding: spacing.lg,
  },
  skipText: {
    ...typography.label,
    color: colors.text.tertiary,
  },
  contactContainer: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  contactIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.bg.card,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  contactTitle: {
    ...typography.h1,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  contactSubtitle: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.xxl,
    lineHeight: 24,
  },
  contactForm: {
    gap: spacing.lg,
  },
  inputGroup: {
    gap: spacing.sm,
  },
  inputLabel: {
    ...typography.labelSm,
    color: colors.text.secondary,
  },
  textInput: {
    ...typography.body,
    color: colors.text.primary,
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    height: layout.inputHeight,
  },
});
