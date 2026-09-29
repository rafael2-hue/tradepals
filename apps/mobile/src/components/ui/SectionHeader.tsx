import React, { useMemo } from 'react';
import { Text, StyleSheet, ViewStyle } from 'react-native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';

interface SectionHeaderProps {
  title: string;
  style?: ViewStyle;
}

export default function SectionHeader({ title, style }: SectionHeaderProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <Text style={[styles.header, style]}>{title}</Text>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  header: {
    ...typography.overline,
    color: colors.text.secondary,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.xs,
  },
});
