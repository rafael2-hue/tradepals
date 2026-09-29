/**
 * TradePals design tokens — White / Onyx / Blue palette (SPT-16).
 *
 * SPT-145 — dark theme companion to the default light palette is at the
 * bottom of this file as `colorsDark`. The `useColors()` hook in
 * src/hooks/useColors.ts picks the appropriate one based on
 * useColorScheme(). NOTE: most screens currently use static
 * `import { colors }` + StyleSheet.create, which freezes the light tokens
 * at module init — those screens will need to migrate to useColors() in
 * a v1.1 conversion pass.
 *
 * Colour rules:
 *   • Primary brand colour is ONYX (#0D0D0D). Used for: most CTA buttons,
 *     pipeline active states, nav active icons, borders and headings.
 *   • BLUE (#007AFF) is reserved for interactive / payment-adjacent things:
 *     Pay buttons, links, search focus rings, subscription upgrades. When a
 *     customer sees blue they know money is about to move.
 *   • WHITE (#FFFFFF / #FAFAFA / #F5F5F7) is the base layer — cards, screens,
 *     input backgrounds.
 *   • Every other token is a neutral grey.
 *
 * The `accent` token is the primary brand colour the app uses everywhere —
 * changing it here cascades to ~140 call sites across 38 files. The
 * `payment` token is new in SPT-16 and is used on purpose in places where
 * blue meaning is helpful.
 */
export const colors = {
  // Primary — Onyx (text, dark elements, main brand colour)
  primary: '#0D0D0D',
  primaryLight: '#F5F5F7',

  // Accent — primary brand accent for most CTAs and active states.
  // Kept as the legacy `accent` name so the 140+ existing usages cascade.
  accent: '#0D0D0D',

  // Payment — reserved for payment / money-moving / interactive actions.
  // Use this ONLY for Pay buttons, upgrade CTAs, search focus rings, links.
  // Everything else should use `accent` (onyx).
  payment: '#007AFF',

  // Selected — subtle active/selected state (kept for legacy compat)
  selected: '#0D0D0D',
  selectedLight: '#F5F5F7',

  // Text
  text: {
    primary: '#0D0D0D',
    secondary: '#525252',
    tertiary: '#8E8E93',
    inverse: '#FFFFFF',
    link: '#007AFF', // links use the payment blue — it reads as "interactive"
  },

  // Backgrounds — mostly white. The screen base is a very subtle off-white
  // with a barely-perceptible cool tint so pure-white cards have gentle
  // separation from the screen without harsh grey contrast. Inspired by
  // the ANZ Plus feel.
  bg: {
    screen: '#F7F8FA',
    card: '#FFFFFF',
    input: '#F2F2F7',
    elevated: '#FFFFFF',
    // SPT-255 — shared modal backdrop token. Replaces hand-rolled
    // `rgba(0,0,0,0.5)` literals scattered across the app; dark theme
    // overrides for theme-aware contrast.
    overlay: 'rgba(0,0,0,0.5)',
  },

  // Borders
  border: {
    default: '#D1D1D6',
    light: '#E5E5E5',
    focus: '#0D0D0D',
  },

  // Status
  status: {
    success: '#34C759',
    warning: '#FF9500',
    error: '#FF3B30',
    info: '#007AFF',
  },

  // Status backgrounds — very subtle tinted fills
  statusBg: {
    success: '#E8F7EC',
    warning: '#FFF4E5',
    error: '#FFE5E3',
    info: '#E5F2FF',
  },

  // Status text — used inline in badges / pills
  statusText: {
    warning: '#FF9500',
    // Deeper than `status.success` (#34C759 reads neon on white at large
    // type sizes) — for big income figures like the Home 'Money in Today'
    // tile where the iOS system green looks toy-ish.
    success: '#15803D',
  },

  // Navigation — bottom tab bar
  nav: {
    activeIcon: '#0D0D0D',
    activeLabel: '#0D0D0D',
    inactiveIcon: '#0D0D0D',
    inactiveLabel: '#0D0D0D',
  },

  // Dark session screens (LiveSession, EICR camera)
  // The session screen is always dark; here blue pops as the accent because
  // onyx would blend into the dark background.
  session: {
    bg: '#0D0D0D',
    surface: '#1A1A1A',
    text: '#FFFFFF',
    textSecondary: '#8E8E93',
    accent: '#007AFF',
    border: '#2A2A2A',
  },

  // Hero overlays
  hero: {
    titleOpacity: 0.9,
    subtitleOpacity: 0.7,
    overlayLight: 'rgba(255,255,255,0.15)',
    overlayFaint: 'rgba(255,255,255,0.08)',
  },

  // EICR observation code colors (kept as-is — these are domain-specific
  // semantic colours defined by BS 7671 reporting conventions)
  eicr: {
    c3Bg: '#FFF4E5',
    c3Text: '#FF9500',
    limBg: '#F3E5F5',
    limText: '#7B1FA2',
  },

  // Convenience
  white: '#FFFFFF',
  black: '#0D0D0D',
};

/**
 * SPT-145 — dark theme. Colours flipped to keep readability + brand
 * (blue stays as the payment accent; onyx surfaces become near-black,
 * text inverts to off-white, status colours brighten slightly so they
 * pop on dark cards).
 */
export const colorsDark: typeof colors = {
  primary: '#FFFFFF',
  primaryLight: '#1C1C1E',

  accent: '#FFFFFF',
  payment: '#0A84FF', // iOS dark mode blue — slightly brighter for contrast

  selected: '#FFFFFF',
  selectedLight: '#1C1C1E',

  text: {
    primary: '#FFFFFF',
    secondary: '#AEAEB2',
    tertiary: '#8E8E93',
    inverse: '#0D0D0D',
    link: '#0A84FF',
  },

  // SPT-150 — dark surfaces follow iOS-native "elevated" hierarchy:
  // body and header share the SAME subtle-grey base so there's no
  // visible seam between the header strip and the body. Cards / lists
  // are one step lighter so they read as "raised" surfaces over the
  // body. Inputs and segmented controls a touch lighter still.
  // SPT-183 follow-up — bg.input was originally identical to bg.card
  // (#2C2C2E both) which made progress-bar tracks, segmented-control
  // shells, and search input wells invisible against cards. Bump
  // input one step lighter (matches iOS secondarySystemFill).
  bg: {
    screen: '#1C1C1E',
    card: '#2C2C2E',
    input: '#3A3A3C',
    elevated: '#1C1C1E',
    // SPT-255 — stronger overlay in dark mode so the modal card still
    // pops against the near-black screen. A 0.5 black-on-black overlay
    // loses contrast; 0.7 keeps the dialog clearly elevated.
    overlay: 'rgba(0,0,0,0.7)',
  },

  border: {
    default: '#3A3A3C',
    light: '#3A3A3C',
    focus: '#FFFFFF',
  },

  status: {
    success: '#30D158',
    warning: '#FF9F0A',
    error: '#FF453A',
    info: '#0A84FF',
  },

  statusBg: {
    success: '#0F2A14',
    warning: '#2B1D08',
    error: '#2D0F0E',
    info: '#0A1A2E',
  },

  statusText: {
    warning: '#FF9F0A',
    // SPT-183 follow-up — dark counterpart to the light-mode green-700.
    // Without this, Home 'Money in Today' fell back to undefined and
    // rendered as the inherited text color (white-ish), so the green
    // 'collected money' affordance was lost in dark mode.
    success: '#4ADE80',
  },

  // SPT-214 — dark-mode inactive tab icons/labels were #8E8E93 (iOS
  // standard) but read as washed-out grey on the #2C2C2E pill in
  // dark mode. Bumped to #AEAEB2 (matches text.secondary) so the
  // inactive items are clearly visible without competing with the
  // active blue.
  nav: {
    activeIcon: '#FFFFFF',
    activeLabel: '#FFFFFF',
    inactiveIcon: '#AEAEB2',
    inactiveLabel: '#AEAEB2',
  },

  // Session screens are already always-dark — no change.
  session: {
    bg: '#0D0D0D',
    surface: '#1A1A1A',
    text: '#FFFFFF',
    textSecondary: '#8E8E93',
    accent: '#0A84FF',
    border: '#2A2A2A',
  },

  hero: {
    titleOpacity: 0.9,
    subtitleOpacity: 0.7,
    overlayLight: 'rgba(255,255,255,0.15)',
    overlayFaint: 'rgba(255,255,255,0.08)',
  },

  eicr: {
    c3Bg: '#2B1D08',
    c3Text: '#FF9F0A',
    limBg: '#2A0F2D',
    limText: '#BF5AF2',
  },

  white: '#FFFFFF',
  black: '#0D0D0D',
};
