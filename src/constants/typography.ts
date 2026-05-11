import { TextStyle } from 'react-native';

// Font family mapping for Inter weights
// After loading with useFonts, use the loaded font name directly
const inter = {
  light: 'Inter_300Light',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
  black: 'Inter_900Black',
};

export const typography = {
  // Hero headline — big, bold, commanding
  display: {
    fontSize: 36,
    fontFamily: inter.black,
    letterSpacing: -1.0,
    lineHeight: 42,
  } as TextStyle,

  displaySm: {
    fontSize: 30,
    fontFamily: inter.extrabold,
    letterSpacing: -0.5,
    lineHeight: 36,
  } as TextStyle,

  // Section headings
  // SPT-215 — toned down from Bold(700) to SemiBold(600). Bold was
  // reading too heavy across screens (every header / page title /
  // dividers were screaming for attention). SemiBold reads as
  // confident without the emphasis-on-everything fatigue.
  h1: {
    fontSize: 26,
    fontFamily: inter.semibold,
    letterSpacing: -0.4,
  } as TextStyle,

  h2: {
    fontSize: 22,
    fontFamily: inter.semibold,
    letterSpacing: -0.2,
  } as TextStyle,

  h3: {
    fontSize: 18,
    fontFamily: inter.semibold,
  } as TextStyle,

  // Body copy — light weight for contrast against bold headlines
  body: {
    fontSize: 16,
    fontFamily: inter.regular,
    lineHeight: 24,
  } as TextStyle,

  bodySm: {
    fontSize: 14,
    fontFamily: inter.regular,
    lineHeight: 21,
  } as TextStyle,

  // Labels — medium weight, used in forms and nav
  label: {
    fontSize: 16,
    fontFamily: inter.semibold,
  } as TextStyle,

  labelSm: {
    fontSize: 13,
    fontFamily: inter.semibold,
  } as TextStyle,

  // Captions and meta text
  caption: {
    fontSize: 13,
    fontFamily: inter.regular,
    lineHeight: 18,
  } as TextStyle,

  captionBold: {
    fontSize: 13,
    fontFamily: inter.semibold,
    lineHeight: 18,
  } as TextStyle,

  // Overlines — uppercase labels
  // SPT-215 — toned down from Bold(700) to SemiBold(600).
  overline: {
    fontSize: 11,
    fontFamily: inter.semibold,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  } as TextStyle,

  // Buttons
  button: {
    fontSize: 16,
    fontFamily: inter.semibold,
  } as TextStyle,

  buttonSm: {
    fontSize: 14,
    fontFamily: inter.semibold,
  } as TextStyle,

  // Tiny
  tiny: {
    fontSize: 11,
    fontFamily: inter.regular,
  } as TextStyle,
};

export { inter as fontFamilies };
