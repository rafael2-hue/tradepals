import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
// SPT-288 — expo-av carries the Video player; bundled already so no
// extra deps. Lazy-loaded so Expo Go sessions without the native
// module still boot (the import would otherwise crash on web-only
// runs). The walkthrough only renders Video when a slide actually
// has a `video` source set, so the icon-only legacy slides still work.
let Video: any = null;
let ResizeMode: any = { CONTAIN: 'contain' };
try {
  const av = require('expo-av');
  Video = av.Video;
  ResizeMode = av.ResizeMode ?? ResizeMode;
} catch {
  // expo-av not in this build — Video stays null, slides fall back to icon.
}
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import CarouselDots from './CarouselDots';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH - 48;

// SPT-288 — slides are migrating from icon hero to short video clips.
// Both shapes are supported during the rollout: pass `video` (a
// require()'d local MP4 or a remote { uri } object) for the new style,
// `icon` for the legacy style. Title + subtitle apply to both.
export type HelpSlide = {
  icon?: keyof typeof Ionicons.glyphMap;
  video?: any;
  title: string;
  subtitle: string;
};

type Props = {
  visible: boolean;
  onDismiss: () => void;
  slides: HelpSlide[];
  doneLabel?: string;
  swipeHint?: string;
};

export default function HelpWalkthrough({
  visible,
  onDismiss,
  slides,
  doneLabel = 'Got it',
  swipeHint = 'Swipe to learn more',
}: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const scrollX = useRef(new Animated.Value(0)).current;
  const prevSlideRef = useRef(0);
  const scrollRef = useRef<any>(null);

  // Reset to slide 0 when modal becomes visible
  useEffect(() => {
    if (visible) {
      setCurrentSlide(0);
      prevSlideRef.current = 0;
      scrollX.setValue(0);
      scrollRef.current?.scrollTo?.({ x: 0, animated: false });
    }
  }, [visible]);

  const onMomentumScrollEnd = (e: any) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / CARD_WIDTH);
    setCurrentSlide(index);
    if (index !== prevSlideRef.current) {
      Haptics.selectionAsync();
      prevSlideRef.current = index;
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onDismiss}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
           accessibilityRole="button">
            <Ionicons name="close" size={22} color={colors.text.tertiary} />
          </TouchableOpacity>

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
            {slides.map((slide, i) => {
              const opacity = scrollX.interpolate({
                inputRange: [(i - 1) * CARD_WIDTH, i * CARD_WIDTH, (i + 1) * CARD_WIDTH],
                outputRange: [0, 1, 0],
                extrapolate: 'clamp',
              });
              const translateY = scrollX.interpolate({
                inputRange: [(i - 1) * CARD_WIDTH, i * CARD_WIDTH, (i + 1) * CARD_WIDTH],
                outputRange: [30, 0, 30],
                extrapolate: 'clamp',
              });
              return (
                <View key={i} style={[styles.slide, { width: CARD_WIDTH }]}>
                  <Animated.View style={[styles.slideContent, { opacity, transform: [{ translateY }] }]}>
                    {slide.video && Video ? (
                      <View style={styles.videoFrame}>
                        <Video
                          source={slide.video}
                          style={styles.video}
                          resizeMode={ResizeMode.CONTAIN}
                          shouldPlay={i === currentSlide}
                          isLooping
                          isMuted
                          // SPT-288 — no user controls; the modal owns the
                          // chrome via the dots + swipe-hint + Got it.
                          useNativeControls={false}
                        />
                      </View>
                    ) : slide.icon ? (
                      <View style={styles.iconCircle}>
                        <Ionicons name={slide.icon} size={32} color={colors.accent} />
                      </View>
                    ) : null}
                    <Text style={styles.title}>{slide.title}</Text>
                    <Text style={styles.subtitle}>{slide.subtitle}</Text>
                  </Animated.View>
                </View>
              );
            })}
          </Animated.ScrollView>

          <CarouselDots
            count={slides.length}
            scrollX={scrollX}
            pageWidth={CARD_WIDTH}
            dotHeight={6}
            activeDotWidth={20}
            style={styles.dotsContainer}
          />

          {currentSlide === slides.length - 1 ? (
            <TouchableOpacity style={styles.gotItBtn} onPress={onDismiss} activeOpacity={0.85} accessibilityRole="button">
              <Text style={styles.gotItText}>{doneLabel}</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.swipeHintText}>{swipeHint}</Text>
          )}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.bg.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: layout.screenPadding,
  },
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.xl,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xxl,
    width: '100%',
    alignItems: 'center',
    overflow: 'hidden',
    ...shadows.lg,
  },
  closeBtn: {
    position: 'absolute',
    top: spacing.lg,
    right: spacing.lg,
    zIndex: 10,
  },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
  },
  slideContent: {
    alignItems: 'center',
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.bg.screen,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  // SPT-288 — phone-aspect video hero. 200×280 fits the modal card
  // comfortably while still showing real-app density (vertical screen
  // recordings will scale to fit).
  videoFrame: {
    width: 200,
    height: 280,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.bg.screen,
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  video: {
    width: '100%',
    height: '100%',
  },
  title: {
    ...typography.h2,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  dotsContainer: {
    marginTop: spacing.xxl,
  },
  gotItBtn: {
    marginTop: spacing.xl,
    backgroundColor: colors.payment,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xxxl,
    ...shadows.sm,
  },
  gotItText: {
    ...typography.button,
    color: colors.white,
  },
  swipeHintText: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    marginTop: spacing.xl,
  },
});
