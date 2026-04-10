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

// Visible, modern shadows — enough depth to create clear layering
export const shadows = {
  sm: shadow({ x: 0, y: 1, blur: 3, opacity: 0.08 }, 2),
  md: shadow({ x: 0, y: 4, blur: 12, opacity: 0.12 }, 4),
  lg: shadow({ x: 0, y: 8, blur: 24, opacity: 0.15 }, 6),
  xl: shadow({ x: 0, y: 14, blur: 36, opacity: 0.18 }, 10),
  /** Soft raised button — iOS Photos style */
  button: shadow({ x: 0, y: 2, blur: 8, opacity: 0.12 }, 3),
};
