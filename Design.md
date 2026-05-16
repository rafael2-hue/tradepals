# TradePals — Design System

This document is the source of truth for TradePals' visual identity and component patterns. Any new screen or component MUST follow these guidelines, and any change to a foundation token MUST update this doc in the same PR.

If something in code disagrees with this doc, the doc wins — fix the code or amend the doc, don't let them drift.

---

## 1. Brand Identity

- **App name:** TradePals
- **Domain:** tradepals.co
- **Audience:** UK trades — electrician is v1; plumber/gas/HVAC follow once electrician flow is perfected.
- **Tone:** Direct, no-fluff, professional but human. Punchy copy (~15-word ceiling on subtitles). No marketing-speak, no exclamation marks in body copy.

---

## 2. Theme Philosophy

The visual system has three load-bearing rules — keep them in mind when adding anything.

1. **iOS-native foundation.** We use Apple's system colours, system materials (BlurView), and native-stack headers wherever possible. The app should feel like an iOS-native app, not a cross-platform pastiche.
2. **Chrome is desaturated, status is coloured.** Backgrounds, avatars, tab bar, search pills — all greyscale. Colour is reserved for status signalling (paid/sent/pending/refunded) and the single accent on the active tab.
3. **Geometric primitives over icons for status.** A green circle, blue square, orange ring, red diamond all scan faster than detailed glyphs. Reach for shapes first, glyphs second.

---

## 3. Colour System

Defined in `src/constants/colors.ts`, accessed via `useColors()` (theme-aware) or `getColors(scheme)` (synchronous).

### 3.1 Foundations
| Token | Light | Dark | Usage |
|---|---|---|---|
| `primary` | `#0D0D0D` | `#FFFFFF` | Body text, primary nav |
| `accent` | `#0D0D0D` | `#FFFFFF` | Same as primary in our flat scheme |
| `payment` | `#007AFF` | `#0A84FF` | iOS blue — single accent. Active tab, primary CTAs, payment links, focus states. **Only colour allowed on chrome.** |
| `selected` | `#0D0D0D` | `#FFFFFF` | Selected pill borders / strong selection |
| `selectedLight` | `#F2F2F7` | `#3A3A3C` | Subtle selected fill |

### 3.2 Backgrounds
| Token | Light | Dark | Usage |
|---|---|---|---|
| `bg.screen` | `#F7F8FA` | `#1C1C1E` | Page background |
| `bg.card` | `#FFFFFF` | `#2C2C2E` | Surfaces (lead rows, settings groups, modals) |
| `bg.input` | `#F2F2F7` | `#3A3A3C` | Search pills, text inputs, toggle tracks |
| `bg.elevated` | `#FFFFFF` | `#2C2C2E` | Floating sheets, dropdowns |
| `bg.overlay` | `rgba(0,0,0,0.5)` | `rgba(0,0,0,0.7)` | Modal backdrops behind `<Modal>` and full-screen overlays. Stronger in dark mode so a 0.5 black-on-near-black overlay doesn't lose contrast against the card it's behind. Always use the token — never hand-roll `rgba(0,0,0,…)` literals (SPT-255). |

### 3.3 Text
| Token | Light | Dark | Usage |
|---|---|---|---|
| `text.primary` | `#0D0D0D` | `#FFFFFF` | Headings, primary body |
| `text.secondary` | `#3C3C43` | `#EBEBF0` | Sub-body |
| `text.tertiary` | `#8E8E93` | `#8E8E93` | Captions, placeholders |
| `text.inverse` | `#FFFFFF` | `#0D0D0D` | Text on dark/blue surfaces |
| `text.link` | `#007AFF` | `#0A84FF` | Tappable links |

### 3.4 Status
| State | Foreground | Background |
|---|---|---|
| Success | `#34C759` (light) / `#30D158` (dark) | `#E8F7EC` / `#0F2A14` |
| Warning | `#FF9500` | `#FFF4E5` / `#3A2A0A` |
| Error | `#FF3B30` / `#FF453A` | `#FFE5E3` / `#3A1010` |
| Info | `#007AFF` / `#0A84FF` | `#E5F2FF` / `#0A1F3A` |

### 3.5 Status overlay shapes (lead avatars)
Defined in `src/components/ui/ListRow.tsx::STATUS_COLORS`:

| Status | Shape | Hex | Maps from `paymentStatus` |
|---|---|---|---|
| `paid` | Solid green circle | `#22C55E` | paid, captured, released |
| `sent` | Solid blue rounded square | `#3B82F6` | invoiced, held |
| `pending` | Hollow orange ring | `#F97316` | unpaid, requested, accepted |
| `refunded` | Red diamond (rotated square) | `#EF4444` | refunded |
| `none` | Forward-arrow chevron (fallback) | — | unknown / no status |

> ⚠️ These hexes are currently hardcoded — should be folded into `colors.status.*` so they flip in dark mode.

### 3.6 Chrome greys
Defined inline (also currently hardcoded — should become tokens):

| Use | Hex |
|---|---|
| Inactive tab icon + label, quick-action glyphs | `#48484A` (iOS systemGray3) |
| Lead avatar circle background | `#8E8E93` (iOS systemGray) |

---

## 4. Typography

`src/constants/typography.ts` — Inter, loaded via `@expo-google-fonts/inter`. Always use a token, never inline `fontSize` in screens.

| Style | Size | Weight | Tracking | Use |
|---|---|---|---|---|
| `display` | 36 | Black 900 | -1.0 | Hero numbers (lifetime earnings) |
| `displaySm` | 30 | ExtraBold 800 | -0.5 | Secondary heroes |
| `h1` | 26 | Bold 700 | -0.4 | Pushed-screen titles |
| `h2` | 22 | Bold 700 | -0.2 | Section titles, tab-root titles in empty state |
| `h3` | 18 | SemiBold 600 | 0 | Card titles, action row labels |
| `body` | 16 | Regular 400 | 0 | Body copy |
| `bodySm` | 14 | Regular 400 | 0 | Sub-body |
| `label` | 16 | SemiBold 600 | 0 | Form labels, settings rows |
| `labelSm` | 13 | SemiBold 600 | 0 | Small labels |
| `caption` | 13 | Regular 400 | 0 | Footnotes |
| `overline` | 11 | Bold 700 | 1.2 | UPPERCASE section dividers |
| `button` / `buttonSm` | 16 / 14 | SemiBold 600 | 0 | Buttons |

**Rules.** Never use system fonts. Body line-height 24. Headlines ride tight; everything else neutral. Overline is uppercase with wide tracking — no exceptions.

---

## 5. Spacing & Layout

`src/constants/spacing.ts`:

```
xs: 4   sm: 8   md: 12   lg: 16   xl: 24   xxl: 32   xxxl: 48
```

Layout constants:

| Token | Value | Notes |
|---|---|---|
| `screenPadding` | 24 | Standard horizontal padding |
| `cardPadding` | 20 | Internal card padding |
| `inputHeight` | 52 | Form inputs |
| `buttonHeight` | 56 | Primary buttons |
| `sectionGap` | 36 | Between settings sections |
| `tabBarHeight` | 72 | Tab pill height (incl. shadow + halo allowance) |

**Rules.** Never use raw pixel values in screen styles — pull from the scale. Tab-root header `paddingTop` is `xs` (4) — the BlurView already provides safe-area inset.

---

## 6. Border Radii

`src/constants/radii.ts`:

| Token | Value | Use |
|---|---|---|
| `xs` | 4 | Status pills, badges |
| `sm` | 6 | Inner elements |
| `md` | 10 | Inputs |
| `lg` | 14 | Standard cards |
| `xl` | 20 | Hero cards, modals |
| `xxl` | 28 | Tab-pill halo, large rounded rects |
| `pill` | 999 | Pill buttons, search bar, chips |

---

## 7. Cards (SPT-229)

Card-style surfaces (Quick Actions tiles, hero cards, leads cards, stat tiles, the shared `<Card>` component) use:

- `colors.bg.card` background
- `radii.lg` (14) corner radius
- `shadows.sm` (or `md` for hero / lifted cards)
- **No hairline border.** The shadow + background contrast alone gives enough surface separation. Adding a 1px `border.light` frame on top reads as a "template" double-edged style on iOS — keep cards borderless.

If you find a borderWidth + border.light on a card-shaped View, delete it. The only places hairline borders survive are: separators between list rows (`ListRow.separator`), input fields, and the floating tab pill itself.

## 8. Shadows

`src/constants/shadows.ts`. Each helper returns a `ViewStyle` with iOS shadow + Android elevation, so we can spread `...shadows.button` and have it work on both platforms.

| Token | iOS opacity | iOS blur | Use |
|---|---|---|---|
| `sm` | 0.05 | 8 | Subtle lift |
| `md` | 0.07 | 16 | Standard cards |
| `lg` | 0.09 | 24 | Hero cards |
| `xl` | 0.12 | 40 | Modals, sheets |
| `button` | 0.08 | 10 | Raised buttons |

The floating tab pill itself overrides this and uses a slightly heavier custom shadow (`opacity 0.08`, `radius 14`) per SPT-207.

---

## 8. Component Patterns

### 8.1 Tab-root header (Home / Jobs / Certs / Network)

A floating header overlay. Renders **above** the scroll content, not inside the column.

- Wrapped in a `BlurView` with `tint: systemChromeMaterialLight | systemChromeMaterialDark` (`intensity={50}`). Content scrolls through with frosted-glass softening — the iOS Mail / Messages effect.
- ScrollView/FlatList `contentContainerStyle.paddingTop = insets.top + HEADER_HEIGHT` so the first item isn't hidden behind the header.
- `HEADER_HEIGHT = 52` for plain headers, `96` if a TabFilter sits underneath.
- Inside the header: a single `<GlobalSearchBar>` row → `[Avatar 32] [Search pill flex:1] [optional 32px overflow menu]`.
- Empty state collapses search → falls back to an `h2` title.

### 8.1.1 Stack header (`src/components/ui/ScreenHeader.tsx`)

Used by ~22 non-tab-root screens (Settings, EditDetails, EICR list/review/section, JobDetail, Analytics, etc.). Layout: `[ left 40pt ] [ title flex:1 textAlign:center ] [ right 40pt+ ]`.

- Both side slots are **always** 40pt wide minimum so the centered title sits on the true screen midline (SPT-223). The left slot has a hard `width: 40`; the right slot has `minWidth: 40` and grows to fit a wider `rightAction` if needed (in which case the title shifts left slightly — iOS Navigation Bar behaviour).
- If you build a new stack header outside `ScreenHeader`, mirror the symmetric-slots rule. An asymmetric layout (e.g. a 40pt back button + a 0pt empty right slot + a `flex:1` title) leans the title 20pt off-centre — visible to the eye.
- Sheet headers (Invoice / Cert / Refer-a-Lead / Edit Customer) are a different pattern: `justifyContent: 'space-between'` with a left-aligned `h3` title and a right-aligned close X. They are **not** centered titles, so SPT-223 doesn't apply to them.

### 8.1.2 Round icon-button family (`src/components/ui/IconButton.tsx`, SPT-52)

Canonical 34×34 white circle with hairline border + soft `shadows.button` — used for every back / help / header action / surface tap across the app. Shrunk from 40 to 34 in the SPT-223 follow-up so multi-button headers (JobDetail's chat + phone + ellipsis trio) don't crowd the centered title.

- **Container size:** 34pt default. `size` prop is supported for one-offs but should be rare.
- **Inner Ionicon size:** 16–20pt — scales with the container AND the glyph's visual weight. **Thin/structural glyphs** (`chevron-back`, `chevron-forward`, `close`, `add`): **20pt** — they're stroke-only so they read light at this size. **Chunky filled glyphs** (`chatbubble-ellipses`, `call`, `ellipsis-horizontal`, `ellipsis-vertical`, `notifications`, etc.): **16pt** — they fill more of their bounding box so a smaller pt size matches the visual weight of the thin chevrons in the same 34pt container (SPT-223 follow-up #2). Mid-weight glyphs (`help-circle`): **18pt**.
- **Variants:** `light` (default — white card bg) and `onDark` (transparent dark pill for photo-hero overlays).
- **Hand-rolled circles still exist in two places**: `ScreenHeader.backButton` (canonical back inside the shared header) and `JobDetailScreen.headerActionBtn` (the action trio). Both match the 34pt baseline manually — keep them in sync if the IconButton size ever changes again.
- **Don't touch** the unrelated round things: `ProfileAvatarButton` (32pt — different pattern), `ListRow` lead avatars (40pt grey, no border/shadow), `FloatingTabBar` icons (26pt, part of the tab pill), sheet close buttons (28pt — intentionally smaller for the sheet pattern).

### 8.2 GlobalSearchBar (`src/components/ui/GlobalSearchBar.tsx`)

The **only** search bar in the app. Lives in every tab-root header.

- Searches across jobs, certificates, referrals, and a curated action list (`New Invoice`, `New Certificate`, `Live AI Session`, `Pass a Lead`, `View Earnings`, `Settings`).
- Empty query → action launcher only.
- Typed query → matched results across every source, capped per category to keep the dropdown scannable.
- Tap → `activateSearchResult(result, ctx)` — the central router (`src/lib/global-search-actions.ts`) translates the result into the right navigation/handler call.

Per-screen filtering of LISTs by query string was REMOVED in SPT-206 v3 — the global dropdown handles search; the list itself only filters by the user's overflow-menu choices (sort/status/cert-type).

### 8.3 Lead-row pattern (`ListRow` with `avatarInitials` + `avatarStatus`)

Every place a lead is shown — Home recent leads, Jobs list, search results — uses the same row:

```
[ 32px grey circle "JL" with 16px status shape ] [ Name • Address ] [ £210.00  •  7 May ]
                                            └── shape encodes payment status
```

- Avatar: `#8E8E93` filled circle, white initials (max 2 chars).
- Status overlay: bottom-right of the avatar, sits on top of a `borderColor: bg.card` ring so it pops against the row.
- The ListRow component renders the shape from `avatarStatus` — see §3.5 for the mapping. Use `paymentStatusToAvatarStatus(job.paymentStatus)` to derive the prop.
- The previous left-side coloured bar AND the inline text PAID/UNPAID badge are GONE — the avatar shape is the single status signal.

### 8.4 Floating tab bar

`src/components/FloatingTabBar.tsx`:

- White (or dark in dark mode) **opaque** pill, `radii.pill`. ~5px vertical / 6px horizontal padding.
- Pill has its own subtle shadow (`opacity: 0.08, radius: 14`).
- A soft grey **halo gradient** sits behind the pill — `LinearGradient` from `rgba(180,180,190,0)` (top) → `rgba(180,180,190,0.4)` (bottom). Top edge flush with the pill so no visible "frame", bottom extends 36px so it fades into the home indicator. (SPT-207.)
- Active tab: icon + label coloured `colors.payment` (iOS blue).
- Inactive tab: icon + label coloured `#48484A`.
- Sliding indicator (animated `Animated.spring`) under the active tab; pill `bg.screen` colour.
- The "+" Create button is INLINE with the other tabs (not protruding, no FAB) — same row, same height (SPT-208).

### 8.5 Quick Actions (Home)

Card list of actions, ranked by usage (`AsyncStorage` tally; SPT-204). Five candidates: New Invoice / New Certificate / Live AI Session / Pass a Lead / View Earnings.

Layout (SPT-220, final form — modelled on Apple Health "Today" cards):

- **Uniform 2-column tile grid.** No hero/tile split; every action is the same size. The most-tapped action lands top-left (still ranked by `AsyncStorage` usage tally per SPT-204).
- **No icons.** Earlier iterations had filled Ionicons in grey circles (SPT-225 toned down), then naked blue glyphs. Both still read as templated next to the rest of the app. The Apple Health pattern drops the icon entirely.
- **Card content:**
  - **Header row** — title left, `chevron-forward` (16pt, `text.tertiary`) right. `flexDirection:row + justifyContent:space-between`.
  - **Metric block** at the bottom of the card — caps label (`actionMetricLabel`, 11pt, +0.6 letter-spacing, `text.tertiary`) above a slightly larger value (`actionMetricValue`, body size, weight 500, `text.secondary`). Example: `REWARD / 10% per lead`, `TODAY / £42.50`.
- **Tile dimensions:** `QUICK_ACTION_TILE_WIDTH` computed from window width, `QUICK_ACTION_TILE_HEIGHT: 124`. `justifyContent: 'space-between'` on the tile pins the header to the top and the metric block to the bottom regardless of content length.
- **Last-tile-alone row:** if there's an odd number of actions (5), the last sits left-aligned on its own row with a blank `actionTileWrap` spacer balancing the grid width.

**Two metric values are live, three are static.** Live: `new_invoice → DRAFTS / ${stats.draftCount}`, `view_earnings → TODAY / ${formatGBP(stats.moneyInToday)}`. Static: `pass_lead → REWARD / 10% per lead`, `new_certificate → TYPES / EICR · EIC · MEIWC`, `live_session → INPUT / Camera + voice`. Computed in `resolveConfig` in HomeScreen.

**Typography exception (SPT-220):** the titles + metric label + metric value all use the **iOS system font (SF Pro)** instead of Inter (Design.md §13). SF Pro reads as native iOS Settings/Health chrome and fits the Apple-Health-card pattern better than Inter, which on this surface was reading as branded headline text. Scoped exception only — `actionTitle`, `actionMetricLabel`, `actionMetricValue` in `HomeScreen.tsx`. No other surface uses SF Pro. If a future component genuinely needs the same treatment, copy the overrides locally rather than promoting them to constants.

### 8.5.1 GlobalSearchBar action-launcher rows (SPT-225)

The empty-query dropdown on `GlobalSearchBar` previously rendered each row with a 32pt grey circle wrapping the icon (Mail / Settings stamped-row look). That read as template-y next to the Home Quick Actions sitting underneath. Updated treatment:

- Naked Ionicon at 16pt in `colors.text.secondary` (no circle, no `bg.input` fill).
- 22pt centring box for vertical alignment with the row text.
- Chevron-right at 16pt `colors.text.tertiary` kept — it's the consistency cue with other tappable list rows.

Same rule applies to any future list-style action-launcher menus: naked icon, secondary colour, smaller glyph — circles are for status overlays only.

### 8.6 Buttons

`src/components/ui/Button.tsx`:

- **Primary:** `bg: payment` (iOS blue), white text. Used for the single dominant CTA per screen.
- **Secondary:** white bg, primary text, hairline border.
- **Outline:** transparent bg, primary text, primary border.
- **Ghost:** transparent, primary text only.
- **Danger:** `bg: status.error`, white text.
- Heights: `sm 36`, `md 44`, `lg 56`. Radius: `radii.md` (10).

### 8.7 Settings rows

- `SettingsGroup` cards (white, `radii.lg`, hairline `border.light`).
- `SettingsRow` per item with chevron / switch / value on the right.
- Section headers are `overline` (UPPERCASE), spaced `sectionGap: 36` from the previous group.
- Destructive rows use `status.error` text colour.

### 8.8 Empty states

`<EmptyState>` component. One short title + optional one-sentence message. Cut-down copy per SPT-213 — "Voice-fill an EICR, EIC, or MEIWC. Export to BS 7671 PDF." not "Start a new certificate — EICR, EIC, or MEIWC. Fill in by voice…".

### 8.9 Forms / inputs

- 52px tall, `bg.input` background, `radii.md`.
- Focus state: `border.focus` (`#0D0D0D`).
- `AddressAutocomplete` for any address field.

### 8.10 Keyboard handling + sticky bottom bars

Single source of truth for keyboard avoidance. **Pick one mechanism per screen** — don't stack `KeyboardAvoidingView` + `automaticallyAdjustKeyboardInsets` + manual `keyboardHeight` padding. CLAUDE.md spells this out; this is the visual consequence.

**The rule:** Do **NOT** set `automaticallyAdjustKeyboardInsets` on a ScrollView. It double-counts against any of our manual keyboard mechanisms (flex-child bar that grows with the keyboard, KAV with `padding` behavior, or a bar with `keyboardUp && { paddingBottom: keyboardHeight + ... }`) and produces a `keyboardHeight`-sized empty void below the form when scrolled to the end. The lone exception is `ScreenContainer`, where it's gated behind the `keyboardAvoiding` prop for non-scroll mode — that's a configurable knob, not a global default.

- **Hooks:** `useKeyboardVisible()` (boolean) or `useKeyboard()` (`{ visible, height }`) from `src/hooks/useKeyboardVisible.ts`.
- **NEVER** set `keyboardVerticalOffset` on a top-level KAV — it floats bars unpredictably on iOS 26.

**Bottom-bar spacer rule (SPT-230 / SPT-230 follow-up):** A "reserve room so the last field clears the floating bar" spacer at the end of the ScrollView's children must respond to the keyboard. Two cases depending on bar positioning:

1. **Flex-child bar** (sibling of the ScrollView inside a `flex:1` wrapper; e.g. `OfficialQuoteScreen`, `EditDetailsScreen`, `TrainAIScreen`, `EICRReviewScreen` via its KAV): the bar grows with the keyboard and the ScrollView shrinks naturally. The spacer should **collapse** when keyboard up — it's only there for visual breathing room when down.
   - `<View style={{ height: keyboardUp ? spacing.lg : 120 }} />`
2. **Absolute-positioned bar** (`position: absolute; bottom: 0` with `keyboardUp && { bottom: keyboardHeight }`; e.g. `ManualQuoteScreen`, `JobDetailScreen`, `ReferJobScreen`): the bar lifts by `keyboardHeight` but stays absolute, so the ScrollView doesn't shrink. The spacer must **grow** by `keyboardHeight` so the last input can be scrolled above the lifted bar.
   - `<View style={{ height: keyboardUp ? keyboardHeight + 120 : 120 }} />`

If you're not sure which class a screen is, check whether the bar's style includes `position: 'absolute'`. Flex-child = collapse; absolute = grow.

### 8.11 Sheet aesthetic — every pageSheet shares the same skeleton

Every slide-up `pageSheet` in the app — Invoice builder (`OfficialQuoteScreen`), Cert sheet hub (`EICRSectionHubScreen`), Subscription (`PaywallScreen`), Integrations (`IntegrationsScreen`), Refer Job (`ReferJobScreen`), Link Job Picker (`LinkJobPickerScreen`), Edit Customer (`EditCustomerScreen`), Invoice Branding (`InvoiceBrandingScreen`) — uses the same skeleton. When changing one, change the others in the same pass so they stay aligned.

**Header layout** (canonical, mirror exactly):

- Title on the **left** in `typography.h3`, `colors.text.primary`.
- Small **28×28 grey-circle close X** on the **right** — `width/height: 28`, `borderRadius: 14`, `backgroundColor: colors.bg.input`, child `Ionicons name="close" size={18} color={colors.text.secondary}`.
- Container: `flexDirection: 'row'`, `justifyContent: 'space-between'`, `paddingHorizontal: layout.screenPadding`, `paddingTop: spacing.lg`, `paddingBottom: spacing.md`.
- If extra header actions are needed (Voice pill, ellipsis menu), group them with the close X inside a `sheetHeaderRight` row on the right — never on the left.
- **Never** use the standard `<ScreenHeader>` (chevron-back + centred title) on a sheet — that's reserved for pushed full-screen routes. The chevron reads as "back through a stack"; the sheet's close X reads as "dismiss the sheet."

**Top safe-area inset** (where the gap above the title comes from):

- The sheet's own iOS chrome already positions content below the system status bar / notch. Adding `edges={['top']}` on `ScreenContainer` double-counts the inset and creates a ~50pt empty band above the header.
- Use `edges={[]}` when the screen is presented as a sheet. Reference: `EICRSectionHubScreen` does `edges={isSheet ? [] : ['top']}` for screens registered on both a push route AND a pageSheet route; `PaywallScreen` is sheet-only so `edges={[]}` is hardcoded.

**Reference styles to copy verbatim:** `OfficialQuoteScreen.tsx` — `sheetHeader`, `sheetHeaderRight`, `sheetTitle`, `sheetClose`. Don't hand-roll a different sheet header.

**Sheet body:** borderless `colors.bg.card` background, no hairline border on inner cards (SPT-229).

### 8.12 Edit | Review toggle in invoice builder (SPT-234)

`OfficialQuoteScreen` has an `Edit | Review` `TabFilter` segmented control directly under the sheet header.

- **Edit** — form-based input (default).
- **Review** — renders the live invoice HTML in a pinch-zoom `WebView` via `buildInvoicePreviewHtml(...)` in `src/lib/invoice-pdf.ts`. Same HTML the PDF + email use.
- Form state is preserved across toggles because it lives in `useState` at component scope.
- WebView is **lazy-required** (same try/catch pattern as `SignatureCaptureScreen` / SPT-117). Builds without `react-native-webview` linked fall back to a "Rebuild required" panel — they don't crash.
- The voice mic icon in the header is hidden in Review mode (doesn't apply there). The bottom bar (Send Invoice + Tap to Pay) stays visible in both modes.

---

## 9. Iconography

- **Library:** `@expo/vector-icons` → Ionicons.
- **Tab bar icons:** `home`, `document-text`, `briefcase`, `share-social`. Solid throughout (no outline/active swap — the colour does the active job).
- **Quick action icons:** Solid filled, `size: 22`, `colors.text.primary`.
- **Status indicators on lead avatars:** Geometric `View` shapes, **NOT** Ionicons (per the "shapes over glyphs" rule).
- Inline icons in body copy: `size: 16`, theme tertiary.

---

## 10. Animation

- Tab indicator slide: `Animated.spring(tension: 68, friction: 12)`.
- Tab bar hide/reveal on scroll: `Animated.timing(220ms)` translateY + opacity.
- `RevealCard` wraps list rows for staggered entrance (~50ms per index).
- Voice / shimmer / live waveform have their own dedicated components.
- Use `useNativeDriver: true` wherever the transform is opacity / translate / scale.

---

## 11. Apple-component direction

We're aligning more aggressively with the iOS design language. Strategy:

| Pattern | Implementation today | Direction |
|---|---|---|
| Glass blur (frosted nav bar) | `expo-blur` BlurView on tab-root headers | Add `headerBlurEffect: 'systemThinMaterial'` to `@react-navigation/native-stack` for **pushed** screens (JobDetail, EICRReview, Settings sub-pages). Native iOS large-title headers with proper scroll-shrink behaviour come for free. |
| Safe-area handling | `useSafeAreaInsets` per-screen | Keep — this is the React Navigation idiomatic pattern. |
| Haptics | `expo-haptics` available, not wired | Wire to: tab-tap (light impact), Send Invoice tap (medium), Mark Paid (success notification), payment success (success), Sign Out / Disconnect (warning). |
| Segmented controls | Custom `TabFilter` (now mostly removed) | If we re-add anywhere: use `@react-native-segmented-control/segmented-control` (Apple's native UISegmentedControl). |
| Sheets / modals | Custom modals everywhere | Migrate to `@react-navigation/native-stack` `presentation: 'formSheet' \| 'modal'` for the iOS sheet look. `react-native-bottom-sheet` for swipe-up sheets. |
| Action sheets | `Alert.alert` with multiple buttons | Replace with `@react-native-menu/menu` (already used) or `@expo/react-native-action-sheet` for the native iOS look. |

**Rule of thumb.** If iOS has a built-in pattern for what we're building, use the native one. Don't reinvent.

---

## 12. Theme system

- `src/contexts/ThemeContext.tsx` — exposes `preference: 'light' | 'dark' | 'system'` with AsyncStorage persistence.
- `src/hooks/useColors.ts` — returns the current palette; rebuilds on theme change.
- All screens MUST use `useColors()` + `makeStyles(colors)` factory pattern. Module-level `const styles = StyleSheet.create({ ... })` reading `colors.X` freezes the LIGHT palette at module init — this is the SPT-195 sweep that's been in flight, and any new screen must follow the post-sweep pattern.

System theme follows the OS in real time via `Appearance.addChangeListener` (SPT-198 — `useColorScheme` was throttled and missed events on iOS).

---

## 13. Do's and Don'ts

**Do**
- Pull every colour, spacing, radius, font from `src/constants/`.
- Use `useColors()` so dark mode flips correctly.
- Reserve colour for status — chrome stays grey.
- Use geometric shapes for status overlays, not glyphs.
- Use the floating BlurView header pattern on every tab root.
- Use `GlobalSearchBar` as the only search affordance — no per-screen search bars.
- Cut copy aggressively (SPT-213 — empty states, alert messages, action subtitles all live under ~15 words).

**Don't**
- Don't hardcode `#48484A`, `#8E8E93`, status hexes — file a token-extraction follow-up if the value is right but lives in code.
- Don't introduce new colours outside the palette.
- Don't use `colors.text.primary` for chrome icons — use the chrome-grey `#48484A` (until we tokenise it).
- Don't add a fifth colour to the lead avatar palette — they're uniformly grey.
- Don't add a per-screen search bar — extend `GlobalSearchBar`'s sources instead.
- Don't add a custom modal when iOS sheets work — use `@react-navigation/native-stack` `presentation`.
- Don't use system fonts. Always Inter.
- Don't use pure black `#000000`. Use `#0D0D0D` (`text.primary`).
- Don't use orange anywhere. The brand colour is iOS blue.
