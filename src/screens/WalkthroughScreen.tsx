import React, { useRef, useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  StatusBar,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { CarouselDots } from '../components/ui';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const SLIDES = [
  {
    icon: 'flash' as const,
    headline: 'Meet your AI quoting assistant',
    description:
      'Your customers get instant, accurate quotes powered by your pricing rules.',
  },
  {
    icon: 'camera' as const,
    headline: 'Camera + voice = instant quotes',
    description:
      'Customers point their camera at the job, talk to the AI, and get a detailed quote.',
  },
  {
    icon: 'mic' as const,
    headline: 'EICR reports, voice-filled',
    description:
      'Speak your observations as you inspect. The AI fills the form.',
  },
  {
    icon: 'link' as const,
    headline: 'Share your link, get customers quoting',
    description:
      'Send your unique link to leads. They quote, you get paid.',
  },
];

type Props = {
  onComplete: () => void;
};

export default function WalkthroughScreen({ onComplete }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const scrollX = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<Animated.AnimatedComponent<typeof import('react-native').ScrollView>>(null);
  const prevSlideRef = useRef(0);

  // "Get Started" button scale-in animation
  const buttonScale = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    if (currentSlide === SLIDES.length - 1) {
      Animated.spring(buttonScale, {
        toValue: 1,
        friction: 6,
        tension: 100,
        useNativeDriver: true,
      }).start();
    } else {
      buttonScale.setValue(0.8);
    }
  }, [currentSlide]);

  const onMomentumScrollEnd = (e: any) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setCurrentSlide(index);
    if (index !== prevSlideRef.current) {
      Haptics.selectionAsync();
      prevSlideRef.current = index;
    }
  };

  const handleGetStarted = () => {
    onComplete();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />

      {/* Skip top-right */}
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <TouchableOpacity onPress={onComplete} style={styles.skipButton} activeOpacity={0.6}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      {/* Carousel */}
      <View style={styles.carouselContainer}>
        <Animated.ScrollView
          ref={scrollRef as any}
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
          bounces={false}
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
                  <View style={styles.iconContainer}>
                    <Ionicons name={slide.icon} size={48} color={colors.accent} />
                  </View>
                  <Text style={styles.headline}>{slide.headline}</Text>
                  <Text style={styles.description}>{slide.description}</Text>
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
          <Animated.View style={{ width: '100%', transform: [{ scale: buttonScale }] }}>
            <TouchableOpacity
              style={styles.getStartedButton}
              onPress={handleGetStarted}
              activeOpacity={0.85}
            >
              <Text style={styles.getStartedText}>Get Started</Text>
            </TouchableOpacity>
          </Animated.View>
        ) : (
          <Text style={styles.swipeHint}>Swipe to continue</Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  headerSpacer: {
    width: 40,
  },
  skipButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  skipText: {
    ...typography.label,
    color: colors.text.secondary,
  },

  // Carousel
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
  iconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.bg.card,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xxl,
    ...shadows.sm,
  },
  headline: {
    ...typography.h1,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  description: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
  },

  // Dots
  dotsContainer: {
    marginTop: spacing.xxl,
  },

  // Bottom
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
});
