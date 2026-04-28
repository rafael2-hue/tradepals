import React, { useMemo } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { useColors } from '../../hooks/useColors';
import { spacing } from '../../constants/spacing';

interface DividerProps {
  style?: ViewStyle;
  inset?: boolean;
}

export default function Divider({ style, inset = false }: DividerProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View
      style={[
        styles.divider,
        inset && { marginLeft: spacing.xl },
        style,
      ]}
    />
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
  },
});
