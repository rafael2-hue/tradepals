// SPT-80 — small pill shown in non-production builds so we never confuse
// test data for real customer data. Reads EXPO_PUBLIC_ENV at bundle time:
//   • 'production'  → hidden
//   • anything else → compact pill under the status bar
// Unset defaults to 'development'.

import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../constants/colors';

const ENV = (process.env.EXPO_PUBLIC_ENV ?? 'development').toLowerCase();
const IS_PROD = ENV === 'production' || ENV === 'prod';

// SPT-276 — pulls bg/fg from design tokens. STAGING uses warning amber,
// DEV uses the onyx accent — both stand-in semantics rather than raw hex.
const LABELS: Record<string, { text: string; bg: string; fg: string }> = {
  staging: { text: 'STAGING', bg: colors.status.warning, fg: colors.white },
  development: { text: 'DEV', bg: colors.accent, fg: colors.white },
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
        { top: (Platform.OS === 'ios' ? insets.top : 4) + 2 },
      ]}
    >
      <View style={[styles.pill, { backgroundColor: bg }]}>
        <Text style={[styles.text, { color: fg }]}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9999,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  text: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
