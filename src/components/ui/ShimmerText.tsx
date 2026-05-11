import React, { useEffect, useRef } from 'react';
import { View, Animated, TextStyle } from 'react-native';
import { useColors } from '../../hooks/useColors';

interface ShimmerTextProps {
  text: string;
  style?: TextStyle;
  dimColor?: string;
  brightColor?: string;
}

export default function ShimmerText({
  text,
  style,
  dimColor,
  brightColor = '#FFFFFF',
}: ShimmerTextProps) {
  const colors = useColors();
  const resolvedDim = dimColor ?? colors.session.textSecondary;
  const chars = text.split('');
  const anims = useRef(chars.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const loop = () => {
      anims.forEach((a) => a.setValue(0));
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
                outputRange: [resolvedDim, brightColor],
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
