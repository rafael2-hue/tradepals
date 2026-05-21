import { TextStyle } from 'react-native';

// SPT-299 — app-wide font sweep: Inter -> SF Pro (system font).
// React Native picks SF Pro on iOS automatically when fontFamily is
// left to the system default; weight is controlled via fontWeight.
// Typography styles below switched from `fontFamily: 'Inter_NNNWeight'`
// to plain `fontWeight: 'NNN'`.
//
// The named export was historically called `fontFamilies` since each
// entry was an Inter font family name. With the SF Pro switch, those
// strings are now fontWeight values, so the export is renamed
// `fontWeights` and any caller using `fontFamily: fontWeights.X` is
// migrated to `fontWeight: fontWeights.X`.
const weights = {
  light: '300',
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
  black: '900',
} as const;

export const typography = {
  // Hero headline — big, bold, commanding
  display: {
    fontSize: 36,
    fontWeight: weights.black,
    letterSpacing: -1.0,
    lineHeight: 42,
  } as TextStyle,

  displaySm: {
    fontSize: 30,
    fontWeight: weights.extrabold,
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
    fontWeight: weights.semibold,
    letterSpacing: -0.4,
  } as TextStyle,

  h2: {
    fontSize: 22,
    fontWeight: weights.semibold,
    letterSpacing: -0.2,
  } as TextStyle,

  h3: {
    fontSize: 18,
    fontWeight: weights.semibold,
  } as TextStyle,

  // Body copy
  body: {
    fontSize: 16,
    fontWeight: weights.regular,
    lineHeight: 24,
  } as TextStyle,

  bodySm: {
    fontSize: 14,
    fontWeight: weights.regular,
    lineHeight: 21,
  } as TextStyle,

  // Labels — used in forms and nav
  label: {
    fontSize: 16,
    fontWeight: weights.semibold,
  } as TextStyle,

  labelSm: {
    fontSize: 13,
    fontWeight: weights.semibold,
  } as TextStyle,

  // Captions and meta text
  caption: {
    fontSize: 13,
    fontWeight: weights.regular,
    lineHeight: 18,
  } as TextStyle,

  captionBold: {
    fontSize: 13,
    fontWeight: weights.semibold,
    lineHeight: 18,
  } as TextStyle,

  // Overlines — uppercase labels
  // SPT-215 — toned down from Bold(700) to SemiBold(600).
  overline: {
    fontSize: 11,
    fontWeight: weights.semibold,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  } as TextStyle,

  // Buttons
  button: {
    fontSize: 16,
    fontWeight: weights.semibold,
  } as TextStyle,

  buttonSm: {
    fontSize: 14,
    fontWeight: weights.semibold,
  } as TextStyle,

  // Tiny
  tiny: {
    fontSize: 11,
    fontWeight: weights.regular,
  } as TextStyle,
};

// Re-exported for screens that set a single Text's weight outside the
// shared typography styles. NOTE: as of SPT-299, these are fontWeight
// values (numeric strings), not fontFamily names. Use as
// `fontWeight: fontWeights.medium`, NOT `fontFamily: ...`.
export { weights as fontWeights };

// Back-compat alias so callers still importing { fontFamilies } compile
// during the rollout. Same values; same usage pattern as fontWeights.
// Remove in a follow-up commit once all callers migrate.
export { weights as fontFamilies };
