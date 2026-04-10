# QuotePilot — Design System

This document defines the visual identity and design patterns used throughout the QuotePilot mobile app. Any new screen or component must follow these guidelines.

---

## Brand Identity

- **App Name:** QuotePilot
- **Tagline:** Talk to your phone, run your business.
- **Target:** UK electricians (sole traders, small businesses)
- **Tone:** Professional, clean, modern, approachable — not corporate

---

## Colour Palette

| Token | Hex | Usage |
|-------|-----|-------|
| **Primary (Onyx)** | `#0E0E0C` | Primary text, dark UI elements, headers |
| **Accent (Orange)** | `#F96900` | CTAs, buttons, active nav, links, brand colour |
| **Selected (Olive)** | `#646F4B` | Success states, confirmed/active indicators |
| **White** | `#FFFFFF` | Cards, backgrounds, inverse text |

### Text Colours
| Token | Hex | Usage |
|-------|-----|-------|
| `text.primary` | `#0E0E0C` | Headings, body text |
| `text.secondary` | `#6B6B6B` | Subtitles, descriptions |
| `text.tertiary` | `#9B9B9B` | Captions, footnotes, placeholders |
| `text.inverse` | `#FFFFFF` | Text on dark/accent backgrounds |
| `text.link` | `#F96900` | Tappable links |

### Backgrounds
| Token | Hex | Usage |
|-------|-----|-------|
| `bg.screen` | `#F2F4F3` | Main screen background (light warm grey) |
| `bg.card` | `#FFFFFF` | Card surfaces |
| `bg.input` | `#E8EAE9` | Text inputs, toggle tracks |
| `bg.elevated` | `#FFFFFF` | Modals, sheets |

### Borders
| Token | Hex | Usage |
|-------|-----|-------|
| `border.default` | `#D4D6D5` | Standard borders |
| `border.light` | `#E8EAE9` | Subtle card borders |
| `border.focus` | `#0E0E0C` | Focused input borders |

### Status Colours
| State | Colour | Background |
|-------|--------|------------|
| Success | `#646F4B` (olive) | `#E9EBE3` |
| Warning | `#E6930A` (amber) | `#FFF5E6` |
| Error | `#931621` (crimson) | `#F4E2E4` |
| Info | `#0E0E0C` (onyx) | `#F2F4F3` |

### Dark Mode (Session Screens)
Live AI sessions and camera screens use a dark theme:
| Token | Hex |
|-------|-----|
| `session.bg` | `#0E0E0C` |
| `session.surface` | `#1A1A18` |
| `session.text` | `#FFFFFF` |
| `session.accent` | `#F96900` |

---

## Typography

**Font:** Inter (Google Fonts) — loaded via `@expo-google-fonts/inter`

| Style | Size | Weight | Use |
|-------|------|--------|-----|
| `display` | 36px | Black (900) | Hero numbers, big stats |
| `displaySm` | 30px | ExtraBold (800) | Secondary heroes |
| `h1` | 26px | Bold (700) | Page titles |
| `h2` | 22px | Bold (700) | Section titles |
| `h3` | 18px | SemiBold (600) | Card titles, row labels |
| `body` | 16px | Regular (400) | Body copy |
| `bodySm` | 14px | Regular (400) | Smaller body, descriptions |
| `label` | 16px | SemiBold (600) | Form labels, nav items |
| `labelSm` | 13px | SemiBold (600) | Small labels, badges |
| `caption` | 13px | Regular (400) | Footnotes, meta text |
| `overline` | 11px | Bold (700) | Section headers (UPPERCASE, 1.2px tracking) |
| `button` | 16px | SemiBold (600) | Button text |
| `buttonSm` | 14px | SemiBold (600) | Small button text |

### Rules
- Headlines use tight letter-spacing (`-0.4` to `-1.0`)
- Body copy uses `lineHeight: 24` for readability
- Overlines are always uppercase with wide tracking
- Never use system fonts — always Inter

---

## Spacing Scale

| Token | Value | Usage |
|-------|-------|-------|
| `xs` | 4px | Tight gaps, badge padding |
| `sm` | 8px | Small gaps, icon margins |
| `md` | 12px | Card internal spacing |
| `lg` | 16px | Standard gap between elements |
| `xl` | 24px | Section spacing, screen padding |
| `xxl` | 32px | Large section gaps |
| `xxxl` | 48px | Major section breaks |

### Layout Constants
| Token | Value |
|-------|-------|
| `screenPadding` | 24px |
| `cardPadding` | 20px |
| `inputHeight` | 52px |
| `buttonHeight` | 56px |
| `sectionGap` | 36px |
| `tabBarHeight` | 72px |

---

## Border Radii

| Token | Value | Usage |
|-------|-------|-------|
| `xs` | 4px | Small badges |
| `sm` | 6px | Inner elements |
| `md` | 8px | Inputs, small cards |
| `lg` | 10px | Standard cards |
| `xl` | 14px | Large cards, modals |
| `xxl` | 24px | Hero cards |
| `pill` | 999px | Pills, toggles, rounded buttons |

---

## Shadows

| Level | iOS (blur/opacity) | Android (elevation) | Usage |
|-------|---------------------|---------------------|-------|
| `sm` | 3px / 0.08 | 2 | Subtle cards |
| `md` | 12px / 0.12 | 4 | Standard cards, settings groups |
| `lg` | 24px / 0.15 | 6 | Elevated cards, hero sections |
| `xl` | 36px / 0.18 | 10 | Modals, floating elements |
| `button` | 8px / 0.12 | 3 | Button depth (iOS Photos style) |

---

## Component Patterns

### Buttons
- **Primary:** Orange (`#F96900`) background, white text, subtle shadow
- **Secondary:** White background, orange text, subtle shadow
- **Outline:** White background, onyx border, onyx text
- **Ghost:** Transparent, onyx text
- **Danger:** Error red background, white text
- Three sizes: `sm` (36px), `md` (44px), `lg` (56px)
- All buttons use `radii.md` (8px) border radius

### Cards
- White background, `radii.lg` (10px), `shadows.sm` or `shadows.md`
- Light border (`border.light`) for definition
- Padding options: sm (12px), md (16px), lg (24px)
- Dark variant available for session screens

### Inputs
- Height: 52px
- Background: `bg.input` (`#E8EAE9`)
- Border radius: `radii.md` (8px)
- Focus state: `border.focus` (`#0E0E0C`)
- Placeholder: `text.tertiary`

### Navigation
- **Floating tab bar** — white/blurred background, floating above content
- 4 tabs: Quote, Certs, Jobs, Settings
- Icons: Ionicons (outline inactive, filled active)
- Active colour: Orange (`#F96900`)
- Inactive colour: `#8E8E93`
- Animated sliding indicator + scale bounce on tab switch

### Settings Rows
- Grouped in `SettingsGroup` containers (white card with dividers)
- Chevron on the right for navigation rows
- Switch toggle for boolean settings
- Destructive style (red text) for Sign Out / Delete Account
- Section headers use `overline` style (uppercase, small, bold)

### Status Pills
- Rounded pill shape (`radii.pill`)
- Background + text colour from status palette
- Icon + label layout

### Screen Structure
- Every screen wrapped in `ScreenContainer` (safe area + background)
- Optional `ScreenHeader` with back button + title
- `SectionHeader` for labelled groups (uppercase overline)
- Screen padding: 24px horizontal

---

## Iconography

- **Library:** `@expo/vector-icons` → Ionicons
- **Style:** Outline for inactive, filled for active
- **Sizes:** 16px (inline), 18-20px (nav/buttons), 24px (feature icons), 48px (empty states)
- **Colour:** Matches text hierarchy (primary, secondary, tertiary) or accent for CTAs

---

## Animation Patterns

- Tab bar: spring animation for indicator slide (`tension: 68, friction: 12`)
- Tab icons: scale bounce to 1.2x on select (80ms)
- Voice bars: animated amplitude bars during audio
- Shimmer text: skeleton loading for AI-generated text
- All transitions use native driver where possible

---

## Do's and Don'ts

**Do:**
- Use design tokens from `src/constants/` — never hardcode colours, sizes, or fonts
- Follow the spacing scale — don't use arbitrary pixel values
- Use Inter font weights consistently (Regular for body, SemiBold for labels, Bold for headings)
- Keep screens clean and minimal — white space is intentional

**Don't:**
- Don't introduce new colours outside the palette
- Don't use system fonts or font sizes outside the typography scale
- Don't add heavy borders — prefer shadows for depth
- Don't use pure black (`#000000`) — use Onyx (`#0E0E0C`)
- Don't add gradients (except on session/camera screens)
