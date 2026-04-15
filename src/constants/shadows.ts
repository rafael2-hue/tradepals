import { Platform, ViewStyle } from 'react-native';

function shadow(
  ios: { x: number; y: number; blur: number; opacity: number },
  androidElevation: number,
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

// Softer shadows — lower opacity, larger blur. Gives cards a gentle lift
// without the harsh drop-shadow look. Pairs with the subtle off-white
// screen background so cards feel like they're floating, ANZ Plus style.
export const shadows = {
  sm: shadow({ x: 0, y: 2, blur: 8, opacity: 0.05 }, 2),
  md: shadow({ x: 0, y: 4, blur: 16, opacity: 0.07 }, 4),
  lg: shadow({ x: 0, y: 8, blur: 24, opacity: 0.09 }, 6),
  xl: shadow({ x: 0, y: 16, blur: 40, opacity: 0.12 }, 10),
  /** Soft raised button — iOS Photos style */
  button: shadow({ x: 0, y: 2, blur: 10, opacity: 0.08 }, 3),
};
