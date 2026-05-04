import React, { useMemo } from 'react';
import { View, Animated, StyleSheet, ViewStyle } from 'react-native';
import { useColors } from '../../hooks/useColors';
import { spacing } from '../../constants/spacing';

type Props = {
  count: number;
  scrollX: Animated.Value;
  pageWidth: number;
  dotHeight?: number;
  activeDotWidth?: number;
  color?: string;
  style?: ViewStyle;
};

export default function CarouselDots({
  count,
  scrollX,
  pageWidth,
  dotHeight = 8,
  activeDotWidth = 24,
  // SPT-183 sweep — default colour resolved inside the component so
  // the active dot follows the live palette (was frozen to light).
  color,
  style,
}: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const dotColor = color ?? colors.accent;
  return (
    <View style={[styles.dots, style]}>
      {Array.from({ length: count }).map((_, i) => {
        const dotWidth = scrollX.interpolate({
          inputRange: [
            (i - 1) * pageWidth,
            i * pageWidth,
            (i + 1) * pageWidth,
          ],
          outputRange: [dotHeight, activeDotWidth, dotHeight],
          extrapolate: 'clamp',
        });
        const dotOpacity = scrollX.interpolate({
          inputRange: [
            (i - 1) * pageWidth,
            i * pageWidth,
            (i + 1) * pageWidth,
          ],
          outputRange: [0.3, 1, 0.3],
          extrapolate: 'clamp',
        });
        return (
          <Animated.View
            key={i}
            style={{
              width: dotWidth,
              height: dotHeight,
              borderRadius: dotHeight / 2,
              backgroundColor: dotColor,
              opacity: dotOpacity,
            }}
          />
        );
      })}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
});
