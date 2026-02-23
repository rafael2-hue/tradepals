import React from 'react';
import { Text, StyleSheet, ViewStyle } from 'react-native';
import { colors } from '../../constants/colors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';

interface SectionHeaderProps {
  title: string;
  style?: ViewStyle;
}

export default function SectionHeader({ title, style }: SectionHeaderProps) {
  return (
    <Text style={[styles.header, style]}>{title}</Text>
  );
}

const styles = StyleSheet.create({
  header: {
    ...typography.overline,
    color: colors.text.secondary,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.xs,
  },
});
