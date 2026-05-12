import React, { useMemo } from 'react';
import { TouchableOpacity, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useColors } from '../../hooks/useColors';
import { shadows } from '../../constants/shadows';

// SPT-52 — canonical round icon-button used across headers and surface
// actions so every tappable icon in the app reads the same: 34×34, white
// circle, hairline border, soft shadow. The `onDark` variant keeps a
// transparent dark pill for buttons that overlay a photo hero where white
// would wash out.
//
// SPT-223 follow-up — shrunk from 40 to 34 to make centred headers read
// more balanced. Inner Ionicons should be ~18-20pt (scaled down from
// the old 22-24pt) so the glyph still fills the circle proportionally.
export type IconButtonProps = {
  onPress?: () => void;
  children: React.ReactNode;
  size?: number;
  variant?: 'light' | 'onDark';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  activeOpacity?: number;
  accessibilityLabel?: string;
};

export default function IconButton({
  onPress,
  children,
  size = 34,
  variant = 'light',
  disabled,
  style,
  activeOpacity = 0.7,
  accessibilityLabel,
}: IconButtonProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const base = variant === 'onDark' ? styles.onDark : styles.light;
  const dims = { width: size, height: size, borderRadius: size / 2 };
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={activeOpacity}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.baseLayout, dims, base, style]}
    >
      {children}
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  baseLayout: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  light: {
    backgroundColor: colors.bg.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.button,
  },
  onDark: {
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
});
