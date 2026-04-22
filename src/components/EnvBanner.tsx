// SPT-80 — persistent banner shown in non-production builds so the
// electrician (and us during QA) immediately sees they're looking at
// staging / development data. Reads EXPO_PUBLIC_ENV at bundle time:
//   • 'production'  → banner hidden
//   • anything else → banner shown with the env label
// Unset defaults to 'development'.

import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const ENV = (process.env.EXPO_PUBLIC_ENV ?? 'development').toLowerCase();
const IS_PROD = ENV === 'production' || ENV === 'prod';

const LABELS: Record<string, { text: string; bg: string; fg: string }> = {
  staging: { text: 'STAGING · TEST DATA', bg: '#FF9500', fg: '#FFFFFF' },
  development: { text: 'DEV · TEST DATA', bg: '#0D0D0D', fg: '#FFFFFF' },
};

export default function EnvBanner() {
  const insets = useSafeAreaInsets();
  if (IS_PROD) return null;
  const { text, bg, fg } = LABELS[ENV] ?? LABELS.development;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.wrap,
        {
          paddingTop: Platform.OS === 'ios' ? insets.top : 4,
          backgroundColor: bg,
        },
      ]}
    >
      <Text style={[styles.text, { color: fg }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingBottom: 4,
    alignItems: 'center',
    zIndex: 9999,
  },
  text: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
