/**
 * QuotePilot design tokens — White / Onyx / Blue palette (SPT-16).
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
  },

  // Navigation — bottom tab bar
  nav: {
    activeIcon: '#0D0D0D',
    activeLabel: '#0D0D0D',
    inactiveIcon: '#8E8E93',
    inactiveLabel: '#8E8E93',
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
