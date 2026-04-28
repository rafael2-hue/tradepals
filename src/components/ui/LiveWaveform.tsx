import React, { useRef, useEffect, useCallback, useMemo } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { useColors } from '../../hooks/useColors';
const BAR_COUNT = 40;
const BAR_WIDTH = 3.5;
const BAR_GAP = 2;
const MIN_HEIGHT = 4;
const MAX_EXTRA = 110;
const ANIMATION_DURATION = 45;

/** Pre-compute Gaussian weights — bell curve centred on the middle bar. */
const GAUSSIAN_WEIGHTS: number[] = (() => {
  const centre = (BAR_COUNT - 1) / 2;
  const sigma = BAR_COUNT / 4.5;
  return Array.from({ length: BAR_COUNT }, (_, i) => {
    const x = (i - centre) / sigma;
    return Math.exp(-0.5 * x * x);
  });
})();

type Props = {
  amplitude: number; // 0–1
  isActive: boolean;
  color?: string;
};

export default function LiveWaveform({ amplitude, isActive, color }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const barColor = color ?? colors.accent;
  const animatedHeights = useRef(
    Array.from({ length: BAR_COUNT }, () => new Animated.Value(MIN_HEIGHT)),
  ).current;

  // Per-frame random jitter so bars feel organic and alive
  const animate = useCallback(() => {
    const targets = animatedHeights.map((anim, i) => {
      let target: number;
      if (isActive && amplitude > 0.01) {
        // Random jitter per bar per frame: 0.6–1.4
        const jitter = 0.6 + Math.random() * 0.8;
        target = MIN_HEIGHT + amplitude * MAX_EXTRA * GAUSSIAN_WEIGHTS[i] * jitter;
      } else {
        target = MIN_HEIGHT;
      }
      return Animated.timing(anim, {
        toValue: target,
        duration: ANIMATION_DURATION,
        useNativeDriver: false,
      });
    });

    Animated.parallel(targets).start();
  }, [amplitude, isActive, animatedHeights]);

  useEffect(() => {
    animate();
  }, [animate]);

  return (
    <View style={styles.container}>
      {animatedHeights.map((height, i) => (
        <Animated.View
          key={i}
          style={[
            styles.bar,
            {
              height,
              backgroundColor: barColor,
            },
          ]}
        />
      ))}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: MIN_HEIGHT + MAX_EXTRA + 12,
    gap: BAR_GAP,
  },
  bar: {
    width: BAR_WIDTH,
    borderRadius: BAR_WIDTH / 2,
  },
});
