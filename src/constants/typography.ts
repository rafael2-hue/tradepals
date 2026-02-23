import { TextStyle } from 'react-native';

// Font family mapping for Mulish weights
// After loading with useFonts, use the loaded font name directly
const mulish = {
  light: 'Mulish_300Light',
  regular: 'Mulish_400Regular',
  medium: 'Mulish_500Medium',
  semibold: 'Mulish_600SemiBold',
  bold: 'Mulish_700Bold',
  extrabold: 'Mulish_800ExtraBold',
  black: 'Mulish_900Black',
};

export const typography = {
  // Hero headline — big, bold, commanding
  display: {
    fontSize: 34,
    fontFamily: mulish.black,
    letterSpacing: -0.8,
  } as TextStyle,

  displaySm: {
    fontSize: 28,
    fontFamily: mulish.extrabold,
    letterSpacing: -0.5,
  } as TextStyle,

  // Section headings
  h1: {
    fontSize: 24,
    fontFamily: mulish.bold,
    letterSpacing: -0.3,
  } as TextStyle,

  h2: {
    fontSize: 20,
    fontFamily: mulish.bold,
    letterSpacing: -0.2,
  } as TextStyle,

  h3: {
    fontSize: 18,
    fontFamily: mulish.semibold,
  } as TextStyle,

  // Body copy — light weight for contrast against bold headlines
  body: {
    fontSize: 16,
    fontFamily: mulish.regular,
    lineHeight: 24,
  } as TextStyle,

  bodySm: {
    fontSize: 14,
    fontFamily: mulish.regular,
    lineHeight: 21,
  } as TextStyle,

  // Labels — medium weight, used in forms and nav
  label: {
    fontSize: 16,
    fontFamily: mulish.semibold,
  } as TextStyle,

  labelSm: {
    fontSize: 13,
    fontFamily: mulish.semibold,
  } as TextStyle,

  // Captions and meta text
  caption: {
    fontSize: 13,
    fontFamily: mulish.regular,
    lineHeight: 18,
  } as TextStyle,

  captionBold: {
    fontSize: 13,
    fontFamily: mulish.semibold,
    lineHeight: 18,
  } as TextStyle,

  // Overlines — uppercase labels
  overline: {
    fontSize: 11,
    fontFamily: mulish.bold,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  } as TextStyle,

  // Buttons
  button: {
    fontSize: 16,
    fontFamily: mulish.semibold,
  } as TextStyle,

  buttonSm: {
    fontSize: 14,
    fontFamily: mulish.semibold,
  } as TextStyle,

  // Tiny
  tiny: {
    fontSize: 11,
    fontFamily: mulish.regular,
  } as TextStyle,
};

export { mulish as fontFamilies };
