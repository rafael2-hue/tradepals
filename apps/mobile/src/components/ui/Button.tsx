import React, { useMemo } from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { radii } from '../../constants/radii';
import { layout } from '../../constants/spacing';
import { shadows } from '../../constants/shadows';

type ButtonVariant = 'primary' | 'payment' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
  // SPT-272 — optional override; defaults to `title` so every Button
  // is screen-reader-friendly without callers remembering to set it.
  accessibilityLabel?: string;
}

const sizeStyles: Record<ButtonSize, { height: number; paddingHorizontal: number; text: TextStyle }> = {
  sm: { height: 36, paddingHorizontal: 14, text: typography.buttonSm },
  md: { height: 44, paddingHorizontal: 20, text: typography.button },
  lg: { height: layout.buttonHeight, paddingHorizontal: 24, text: typography.button },
};

function getVariantStyles(
  variant: ButtonVariant,
  disabled: boolean,
  colors: ReturnType<typeof useColors>,
) {
  const opacity = disabled ? 0.3 : 1;

  switch (variant) {
    case 'primary':
      return {
        container: { backgroundColor: colors.accent, opacity, ...shadows.button } as ViewStyle,
        text: { color: colors.white } as TextStyle,
        spinner: colors.white,
      };
    case 'payment':
      return {
        container: { backgroundColor: colors.payment, opacity, ...shadows.button } as ViewStyle,
        text: { color: colors.white } as TextStyle,
        spinner: colors.white,
      };
    case 'secondary':
      return {
        container: { backgroundColor: colors.bg.card, opacity, ...shadows.button } as ViewStyle,
        text: { color: colors.accent } as TextStyle,
        spinner: colors.accent,
      };
    case 'outline':
      return {
        container: {
          backgroundColor: colors.bg.card,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border.light,
          opacity,
          ...shadows.button,
        } as ViewStyle,
        text: { color: colors.text.primary } as TextStyle,
        spinner: colors.text.primary,
      };
    case 'ghost':
      return {
        container: { backgroundColor: 'transparent', opacity } as ViewStyle,
        text: { color: colors.text.primary } as TextStyle,
        spinner: colors.text.primary,
      };
    case 'danger':
      return {
        container: { backgroundColor: colors.status.error, opacity, ...shadows.button } as ViewStyle,
        text: { color: colors.white } as TextStyle,
        spinner: colors.white,
      };
  }
}

export default function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  disabled = false,
  loading = false,
  iconLeft,
  iconRight,
  style,
  textStyle,
  fullWidth = true,
  accessibilityLabel,
}: ButtonProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const sizeConfig = sizeStyles[size];
  const variantConfig = getVariantStyles(variant, disabled || loading, colors);

  return (
    <TouchableOpacity
      style={[
        styles.base,
        { height: sizeConfig.height, paddingHorizontal: sizeConfig.paddingHorizontal },
        variantConfig.container,
        fullWidth && styles.fullWidth,
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      accessibilityLabel={accessibilityLabel ?? title}
    >
      {loading ? (
        <ActivityIndicator size="small" color={variantConfig.spinner} />
      ) : (
        <View style={styles.content}>
          {iconLeft && <View style={styles.iconLeft}>{iconLeft}</View>}
          <Text style={[sizeConfig.text, variantConfig.text, textStyle]}>{title}</Text>
          {iconRight ? (
            <View style={styles.iconRight}>{iconRight}</View>
          ) : variant === 'primary' || variant === 'payment' ? (
            <View style={styles.iconRight}>
              <Ionicons name="chevron-forward" size={18} color={colors.white} />
            </View>
          ) : null}
        </View>
      )}
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  base: {
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  fullWidth: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconLeft: {
    marginRight: 8,
  },
  iconRight: {
    marginLeft: 8,
  },
});
