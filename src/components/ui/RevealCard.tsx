import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useColorScheme } from 'react-native';
import { radii } from '../../constants/radii';

// SPT-104 v2 — eBay-style top-down reveal for list items.
//
// Each row mounts with a subtle bright wash overlaid on top of its content.
// The wash fades out with a delay proportional to the row's index, so the
// list "settles" from top to bottom: the first card cools to its real
// colour, then the second, then the third. On a dark UI this reads as
// "brighter black settling to darker black"; on a light UI it reads as a
// soft shimmer pass.
//
// Drop in around any list-row component (ListRow, Card, custom row) and the
// reveal applies regardless of the underlying styling — we never touch the
// child's backgroundColor, we just overlay an absolutely-positioned tint
// that fades to zero opacity. Native driver throughout, so the animation
// runs off the JS thread.
//
// Usage:
//   <RevealCard index={index}>
//     <ListRow title={...} onPress={...} />
//   </RevealCard>

const STAGGER_PER_ROW_MS = 55;
const STAGGER_CAP_MS = 320;
const REVEAL_DURATION_MS = 380;

type Props = {
  index: number;
  children: React.ReactNode;
  // Per-call override of the wash colour. Defaults to a near-white
  // translucent veil that works on light card bg.
  washColor?: string;
};

export default function RevealCard({ index, children, washColor }: Props) {
  // SPT-183 follow-up — default wash inverts with theme. White-ish on
  // light reads as a 'shimmer'; on dark, white-on-dark reads as a
  // bright glare. Flip to a dark translucent in dark mode so the
  // settle still reads as 'brighter… settling to darker'.
  const scheme = useColorScheme();
  const defaultWash =
    scheme === 'dark' ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.55)';
  // Two-channel animation:
  //   `wash`  — opacity of the bright overlay (1 = full veil, 0 = settled)
  //   `lift`  — small Y-translate so each row drops the last few pixels into
  //              place at the same time the wash clears, giving a tactile
  //              "card lands" feel without a heavy spring.
  const wash = useRef(new Animated.Value(1)).current;
  const lift = useRef(new Animated.Value(6)).current;

  useEffect(() => {
    const delay = Math.min(index * STAGGER_PER_ROW_MS, STAGGER_CAP_MS);
    Animated.parallel([
      Animated.timing(wash, {
        toValue: 0,
        duration: REVEAL_DURATION_MS,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(lift, {
        toValue: 0,
        duration: REVEAL_DURATION_MS,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={{ transform: [{ translateY: lift }] }}>
      {children}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.wash,
          { backgroundColor: washColor ?? defaultWash, opacity: wash },
        ]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wash: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radii.lg,
  },
});
