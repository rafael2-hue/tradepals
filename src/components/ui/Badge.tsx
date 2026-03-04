import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { colors } from '../../constants/colors';
import { typography } from '../../constants/typography';
import { radii } from '../../constants/radii';

type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  style?: ViewStyle;
}

const variantColors: Record<BadgeVariant, { bg: string; text: string }> = {
  success: { bg: colors.statusBg.success, text: colors.status.success },
  warning: { bg: colors.statusBg.warning, text: colors.statusText.warning },
  error: { bg: colors.statusBg.error, text: colors.status.error },
  info: { bg: colors.statusBg.info, text: colors.status.info },
  neutral: { bg: colors.bg.input, text: colors.text.secondary },
};

export default function Badge({ label, variant = 'neutral', style }: BadgeProps) {
  const colorConfig = variantColors[variant];

  return (
    <View style={[styles.badge, { backgroundColor: colorConfig.bg }, style]}>
      <Text style={[styles.text, { color: colorConfig.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  text: {
    ...typography.captionBold,
    fontSize: 12,
  },
});
