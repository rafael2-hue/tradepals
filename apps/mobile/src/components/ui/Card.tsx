import React, { useMemo } from 'react';
import { TouchableOpacity, View, StyleSheet, ViewStyle } from 'react-native';
import { useColors } from '../../hooks/useColors';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { spacing } from '../../constants/spacing';

type CardPadding = 'sm' | 'md' | 'lg';

interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  padding?: CardPadding;
  dark?: boolean;
  style?: ViewStyle;
}

const paddingMap: Record<CardPadding, number> = {
  sm: spacing.md,
  md: spacing.lg,
  lg: spacing.xl,
};

export default function Card({ children, onPress, padding = 'md', dark, style }: CardProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const cardStyle = [
    styles.card,
    { padding: paddingMap[padding] },
    dark && styles.darkCard,
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity style={cardStyle} onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
        {children}
      </TouchableOpacity>
    );
  }

  return <View style={cardStyle}>{children}</View>;
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  // SPT-229 — no hairline frame; shadow.sm + bg contrast carries the
  // surface separation. Rafael trialled this on the Home tiles and
  // the borderless cards read as cleaner. Codified app-wide.
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    ...shadows.sm,
  },
  darkCard: {
    backgroundColor: colors.session.bg,
  },
});
