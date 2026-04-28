import React, { useEffect, useRef, useMemo } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { useColors } from '../../hooks/useColors';
import { colors } from '../../constants/colors';
const NUM_BARS = 24;

interface VoiceBarsProps {
  color?: string;
}

export default function VoiceBars({ color = colors.session.accent }: VoiceBarsProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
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

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    gap: 3,
    backgroundColor: 'rgba(27, 45, 79, 0.6)',
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 20,
  },
  bar: {
    width: 3,
    borderRadius: 2,
  },
});
