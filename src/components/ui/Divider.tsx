import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';

interface DividerProps {
  style?: ViewStyle;
  inset?: boolean;
}

export default function Divider({ style, inset = false }: DividerProps) {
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

const styles = StyleSheet.create({
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
  },
});
