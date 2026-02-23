import { Platform, ViewStyle } from 'react-native';

function shadow(
  ios: { x: number; y: number; blur: number; opacity: number },
  androidElevation: number
): ViewStyle {
  return Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: ios.x, height: ios.y },
      shadowOpacity: ios.opacity,
      shadowRadius: ios.blur,
    },
    android: {
      elevation: androidElevation,
    },
    default: {},
  }) as ViewStyle;
}

// Subtle, premium shadows — not heavy, just enough depth
export const shadows = {
  sm: shadow({ x: 0, y: 1, blur: 4, opacity: 0.04 }, 1),
  md: shadow({ x: 0, y: 2, blur: 12, opacity: 0.06 }, 2),
  lg: shadow({ x: 0, y: 6, blur: 20, opacity: 0.08 }, 4),
  xl: shadow({ x: 0, y: 12, blur: 32, opacity: 0.12 }, 8),
};
