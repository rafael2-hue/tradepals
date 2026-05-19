# TradePals — Mobile App

> **The workflow tool for tradesmen.**
>
> Every other tool starts with a form. TradePals starts with a conversation — and the quote, invoice, and certificate fall out of it as a byproduct. The electrician speaks; the paperwork materialises behind the scenes.

---

## Five Rules for Working on This Codebase

1. **Only touch what I asked.** Don't refactor, add features, or "improve" code beyond the task. A bug fix is a bug fix, not a cleanup sprint.
2. **Test before saying done.** Run the app, verify the change, check for regressions. Not done until proven.
3. **Commit after every task.** Each completed task gets its own commit. No batching unrelated changes.
4. **Ask if unsure.** Ambiguous task or big decision? Ask first. Don't guess.
5. **Work top-down by priority.** Highest-priority item first. Don't cherry-pick easier tasks.

---

## How to Handle Any Request

1. **Re-read this file** to refresh on current state and priorities.
2. **Check Linear** — is this task already ticketed? If yes, work on it in its current rank. If no, ask where it sits in the priority order before starting.
3. **Check for conflicts** — does this change break or contradict anything else? Flag before coding.
4. **Scope the task** — one sentence on what files you'll touch. Heads-up, not a second approval gate. Proceed into step 5 unless the scope changes mid-way.
5. **Build it.**
6. **Test it** in the sim — run the app, verify, check nothing else broke.
7. **Commit it** with a clear message.
8. **Tick Linear** — flip the issue's state to match reality.

If I give you a burst of multiple ideas at once: **don't start building.** Add each to Linear's Backlog, show me the list, ask which one to start.

**Backlog first, build later.** When I mention a bug, feature, or idea: create a Linear ticket in the Backlog and confirm it's added. Only start building when I explicitly say "start", "do it", or similar. Exception: if I'm describing a bug in what you just built this session, treat it as part of the current task.

---

## Linear Hygiene (state must match reality)

Linear is the source of truth. Two teams: **SPT** (app) and **WEB** (website + ops). Workspace IDs + state IDs live in the assistant's `reference_linear.md` memory; API key is in `~/.claude/settings.local.json`.

1. **Tick state as you move.** Start work → **In Progress**. Ship + commit → **Done** (or **In Review** if waiting on me to verify on sim).
2. **Related issues become subtasks, not siblings.** If we're working on SPT-X and discover a related gap, create it as a **child of SPT-X** via `parentId`. Don't mint fresh top-level tickets for work that belongs under the parent.
3. **Only split into a sibling if it's genuinely separate** — different feature area, different timeline, will ship independently.

---

## Metro console auto-tail (already wired)

A `UserPromptSubmit` hook in `.claude/settings.local.json` runs before every reply and feeds you the latest 25 lines containing `error|warning|fail|exception|undefined|unhandled|ReferenceError|TypeError|SyntaxError` from `/tmp/expo-start.log`. Appears as `<metro-tail>…</metro-tail>` in prompt context.

**Use it.** When the user says "this doesn't work", check the metro tail first — there's usually a stack trace pointing at the exact file/line.

If the hook isn't firing (no `<metro-tail>` block), verify:
1. `npx expo start --ios > /tmp/expo-start.log 2>&1 &` is running (the log file is the source).
2. `.claude/settings.local.json` still has the `hooks.UserPromptSubmit[].hooks[].command` block.

---

## What TradePals Is

**The workflow tool for tradesmen.** TradePals owns the document-producing steps of a job — customer self-quote (one path only), invoice, certificate — plus lead-passing between tradesmen. **Communication is intentionally out-of-app** (call / SMS / WhatsApp) because that's where tradesmen already operate. Don't propose in-app chat unless explicitly asked.

### The canonical workflow

App-owned steps are marked **[APP]**. Everything else happens in WhatsApp / phone / in person.

**Path A — direct lead (electrician contacted directly):**

1. Electrician receives a call / message / WhatsApp from a customer
2. Electrician quotes the customer by call / message / WhatsApp
3. Electrician goes to see the customer
   - **3a.** If too far → refer the lead via the **Network** tab, take a configurable % if it converts
4. **[APP]** Send the final invoice via TradePals
5. Complete the job
6. **[APP]** Complete + send the final certificate via TradePals

**Path B — customer self-quotes via `tradepals.co/<slug>`:**

1. **[APP]** Customer self-quotes (Voice / Manual / Live AI)
2. **[APP]** Electrician receives the quote as a push notification
3. Electrician confirms details with the customer by call / message / WhatsApp
4. Electrician goes to see the customer
   - **4a.** Same referral option as 3a
5. **[APP]** Send the final invoice via TradePals
6. Complete the job
7. **[APP]** Complete + send the final certificate via TradePals

**Both paths converge at the same final three steps** (invoice → complete → certificate). Any UI surfacing job state should be path-agnostic.

### Scope rules this workflow gives us

- **No electrician-side "create AI quote" entry point.** Quoting happens via WhatsApp (Path A) or arrives from the customer (Path B). This is why SPT-278 was cancelled.
- **The Network tab is workflow step 3a/4a**, not a referral-earnings ledger. SPT-282's "wow" polish should lean into the workflow-stage feel.
- **Invoice + Certificate are the two electrician-side documents.** Every primary CTA should funnel toward one of these.
- **Path A has zero in-app visibility before step 4** — accepted limitation. Analytics that depend on the customer→quote→invoice funnel only work for Path B. We'll bring that side of things in later; not a problem to solve right now.

---

## What's Built

### Quoting
- **Live AI session** — camera + voice with Gemini 2.5 Flash, real-time equipment detection
- **Voice quote** — describe the job by voice, AI generates the estimate
- **Manual quote** — photos + text, AI generates the estimate
- **Two-stage quoting** — customer AI estimate → electrician's official quote after site visit
- **Inline quote calibration** — buttons train per-electrician pricing on customer-initiated AI quotes (SPT-84, SPT-256)

### Invoicing & Payments
- Official quote builder (voice or manual)
- PDF generation + email/SMS dispatch
- Stripe payment (Apple Pay, Google Pay, card)
- **Flat 2.9% commission** — `PLATFORM_COMMISSION_RATE` in `supabase/functions/stripe-webhook/index.ts:66` (SPT-201 pricing pivot, 2026-05-06)
- **Stripe Custom Connect** — eBay-style holding model (SPT-79), nightly `issue-payouts` cron, refund-after-payout reverses transfers (SPT-85)
- Two-path invoice send: Apple Pay collect-now vs Stripe Checkout link (SPT-68)
- Sent status only flips when Stripe session AND email both succeed (SPT-76)

### Certificates (EICR, EIC, MEIWC)
- Cert list with search + status chip filter
- Section hub with progress tracker, voice fill, camera scan
- Hold-to-speak voice fill (AI populates fields from natural speech)
- Camera scan extracts field values from existing paperwork
- Link any cert to a job
- Export PDF

### Jobs & Leads
- Jobs list with search, filter chips, semantic status colours
- Job detail with segmented pipeline, hero price card, Stripe-style activity timeline (SPT-86)
- Append-only `job_events` table via `append_job_event` RPC (migration 023)

### Referrals — "Everyone Earns" (SPT-41)
- Pass-a-lead from JobDetail → email + note
- **Match path** — existing electrician → instant reassign, referrals row with `status='active'`
- **Invite path** — no account → `pending_invites` row + magic link → `claim-invite` edge fn on signup
- Commission split on payment: invoice − 2.9% platform − referrer cut (10% default)
- Referrals nav lives in primary tab bar (SPT-70); Support moved into Settings

### AI Training & Learning
- Train-Your-AI: hourly rate, services, IF/THEN rules, service area, certifications, preferred supplier
- AI learning: equipment patterns, pricing history, common jobs fed back into the Gemini prompt
- Rewritten for trades language, not SaaS jargon (SPT-251)

### Settings & Profile
- Profile avatar (company logo upload), pushed Settings stack
- Edit details (business name, contact, email, phone)
- Verification flow (email + phone + details)
- Forgot password (SPT-61) + Privacy/Terms links (SPT-62)
- Referral earnings screen (SPT-41)
- Subscription sheet — Apple IAP, slide-up sheet (SPT-253)
- GDPR account deletion via edge function

### Customer (Guest) Flow
- Welcome → connect by electrician code or slug deep link
- Quote choice: Voice / Manual / Live
- Customer inbox + invoice payment with Stripe

### Auth & Onboarding
- Email + Apple + Google + Facebook (Supabase Auth)
- Apple/Google sign-in skips 6-digit verify (SPT-105)
- ANZ-style step-by-step onboarding (SPT-40), one field per screen
- Custom 6-digit code via `send-verification-email` Resend edge fn (SPT-88)
- AI training wizard
- 4-slide walkthrough (manual-only post SPT-92)

### Navigation & Design
- Bottom tab bar: **Home | Jobs | Certs | Referrals** (Support moved to Settings)
- Floating tab pill, scroll-aware hide/reveal (SPT-101)
- Pinned headers above scroll content
- iOS UIMenu via `@react-native-menu/menu` on JobsList + JobDetail (SPT-95, SPT-96)
- Borderless cards across the app (SPT-254)

### Infrastructure
- **Supabase** — PostgreSQL + Auth + Realtime + Storage + 11 edge functions
- **Stripe** — Custom Connect, webhook signature verification, idempotency-key retries (SPT-83)
- **Gemini 2.5 Flash** — REST proxy edge function (key server-side), live session via WebSocket
- **PostHog** — screen tracking + event analytics
- **Expo Push** — token registration + deep-link routing
- **Universal/App Links** — AASA + assetlinks.json on tradepals.co (SPT-87)

---

## App Store State

**Bundle ID:** `com.quotepilot.app`
**Current build:** **29** (on TestFlight)
**Public release:** **NOT READY** — three engineering blockers + six operational items open in Linear.

### Build & upload rules
- **Never use EAS Build** or any third-party cloud build service.
- Always build **locally** via Xcode.
- Upload directly to App Store Connect via Xcode Organizer.
- Process: `npx expo prebuild --platform ios --clean` → Xcode → Archive → Distribute.

### Resolved rejection issues
- Account deletion (delete-account edge fn + Settings UI) ✅
- ATT privacy labels ✅
- IAP products in App Store Connect ✅

---

## Current Priorities

**Source of truth: Linear.** This file links to the live tickets; don't restate ticket detail here (it rots).

### 🚨 Launch blockers (SPT)

| Ticket | Title | Priority |
|--------|-------|----------|
| **SPT-261** | Swap test → live financial credentials (umbrella) | Urgent |
| ├─ SPT-262 | Stripe publishable key `pk_test_` → `pk_live_` | Urgent |
| ├─ SPT-263 | Rotate `STRIPE_SECRET_KEY` to live in Supabase secrets | Urgent |
| ├─ SPT-264 | Live Stripe webhook endpoint + signing secret | Urgent |
| ├─ SPT-265 | Stripe Connect onboarding live mode | Urgent |
| └─ SPT-266 | Real-card end-to-end smoke test (physical device) | Urgent |
| **SPT-267** | `DEV_UNLOCK_ALL=true` bypasses all subscription enforcement | Urgent |
| **SPT-268** | `capture-payment` still uses old 5–15% tiered commission | Urgent |

### Pre-launch polish (SPT)

| Ticket | Title | Priority |
|--------|-------|----------|
| SPT-269 | Wire Sentry or remove `EXPO_PUBLIC_SENTRY_DSN` | High |
| SPT-270 | Strip / `__DEV__`-gate 200+ console logs | High |
| SPT-271 | Sensitive-data audit on console logs | High |
| SPT-272 | `accessibilityLabel` coverage on tappable elements | Medium |
| SPT-273 | Quote counter — confirm server-side enforcement | Medium |
| SPT-274 | Test coverage baseline (zero tests today) | Medium |
| SPT-275 | Edge function rate limiting | Medium |
| SPT-276 | Hardcoded hex colors in auth/integration screens | Medium |
| SPT-277 | Tighten edge function CORS (currently `*`) | Low |

### Operational (WEB)

| Ticket | Title | Priority |
|--------|-------|----------|
| WEB-1 | App Store Connect — refresh screenshots | High |
| WEB-2 | App Store Connect — re-verify privacy nutrition labels | High |
| WEB-3 | App Store Connect — UK Trader Declaration | High |
| WEB-4 | AASA + assetlinks.json — confirm tradepals.co serves current files | High |
| WEB-5 | PostHog — confirm production project IDs in `.env` | Medium |
| **WEB-6** | **Build 30 archive + App Store submission** (final step) | Urgent |

### Longer-horizon themes (not yet ticketed)
- **The Orb** — Siri-like animated sphere for voice AI from anywhere
- AI Receptionist (calls, WhatsApp, SMS)
- Smart Scheduling / Calendar
- CRM & Service Reminders
- Analytics dashboard
- Directory / Marketplace
- Multi-trade support (plumbers, gas, HVAC)
- Xero / QuickBooks integration

---

## Revenue Model

1. **Subscription (Apple IAP)** — primary lever:
   - **Core** £15.99/mo — 50 quotes/mo
   - **Connect** £39.99/mo — 200 quotes/mo + Messaging, AI Training, Customer Portal, Live AI Session, Activity Timeline, Instant Cashout
   - **Grow** £69.99/mo — Unlimited quotes + BS 7671 Certs + Analytics

2. **Commission on invoice payments** — flat **2.9%** per Stripe-paid invoice, deducted before electrician payout. Positioned as payment processing margin (~Stripe + a hair), not the primary revenue lever.

> We do **not** hold deposits. The only money we collect: Apple IAP (electrician) and Stripe invoice payments (customer, 2.9% deducted).

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Expo 54 / React Native 0.81.5 |
| Language | TypeScript 5.9 (strict) |
| AI | Google Gemini 2.5 Flash via `@google/genai` |
| Auth + DB | Supabase (PostgreSQL + Auth + Realtime + Storage) |
| Payments | Stripe Custom Connect + Apple IAP |
| Camera | `react-native-vision-camera` 4.7 |
| Audio | `react-native-live-audio-stream` + `expo-av` |
| Navigation | React Navigation 7 |
| Analytics | PostHog |
| Notifications | `expo-notifications` |
| Email | Resend (via edge fn) |
| Native menus | `@react-native-menu/menu` |

---

## Project Structure

```
sitepilot-mobile/
├── App.tsx                  # Root navigator + auth flow
├── app.json                 # Expo config (permissions, plugins, deep link scheme)
├── .env                     # API keys
├── Design.md                # Visual design system source of truth (keep updated)
├── supabase/
│   ├── migrations/          # DB schema + RLS policies
│   └── functions/
│       ├── capture-payment          # ⚠️ SPT-268 — commission divergent from webhook
│       ├── create-payment-intent
│       ├── delete-account           # GDPR account deletion
│       ├── gemini-rest-proxy        # Gemini API proxy (key server-side)
│       ├── get-session-keys         # WebSocket keys for Live AI sessions
│       ├── send-invoice             # Stripe Checkout + push notification
│       ├── send-push-notification   # Expo Push wrapper
│       ├── send-verification-email  # Resend 6-digit code
│       ├── send-referral            # SPT-41 — match or invite
│       ├── claim-invite             # SPT-41 — claim invite on signup
│       ├── stripe-webhook           # Stripe webhook + 2.9% commission split
│       ├── validate-receipt         # Apple IAP receipt validation
│       └── issue-payouts            # Nightly Connect transfer cron
└── src/
    ├── types/        # Job, Quote, Detection, EICR, Certificate
    ├── contexts/     # AuthContext, GuestContext
    ├── constants/    # colors, typography, spacing, radii, shadows, navigation
    ├── components/   # ErrorBoundary, FloatingTabBar, ui/* (shared design system)
    ├── screens/      # auth/, customer/, eicr/, + top-level screens
    ├── hooks/        # useGeminiLive, useCameraFrames, useAudioSession, useKeyboardVisible, useVoiceFill, etc.
    └── lib/          # supabase, stripe, subscription, storage, eicr-storage, gemini-config, etc.
```

---

## Database Schema (Supabase)

| Table | Purpose |
|-------|---------|
| `electricians` | User profiles (business, contact, slug, service area, logo_url, verification_status) |
| `ai_training` | Per-electrician AI config (hourly_rate, services, custom_instructions, pricing_adjustment) |
| `ai_learning` | Per-electrician learning data (equipment_patterns, pricing_history, common_jobs) |
| `jobs` | Quotes + invoices (customer info, quote JSON, equipment, conversation, payment_status) |
| `job_events` | Append-only activity timeline (SPT-86) |
| `eicr_certificates` | EICR/EIC/MEIWC certs (all fields, circuits, observations, job_id link) |
| `push_tokens` | Expo push notification tokens |
| `quote_feedback` | Customer post-job survey |
| `customers` | Customer profiles (authenticated customer flow) |
| `referrals` | SPT-41 — passed-lead ledger + payout state |
| `pending_invites` | SPT-41 — magic-link capability table |

**Payment statuses:** `unpaid → invoiced → paid` (or `refunded`)
**Verification statuses:** `unverified → verified`
**RLS:** Electricians only access their own data. Anonymous can create jobs (customer quote flow).

---

## Coding Conventions

- TypeScript strict mode
- Functional components + hooks
- `StyleSheet.create` at bottom of file
- Colors **only** from `src/constants/colors.ts` — never hardcode hex (exception: 3rd-party brand colors in `ConnectionLogo`)
- Shadows: `shadows.sm` on cards, `shadows.button` on buttons, `shadows.lg` on modals
- Cards: `colors.bg.card` + `radii.lg` + `shadows.sm`. **No hairline border** (SPT-229)
- Money: `formatGBP()` from `lib/utils.ts`, `Inter_500Medium` font
- Types in `src/types/`, business logic in `src/lib/`
- State via React Context (`AuthContext`, `GuestContext`)

### Design system rules
- **New screens must look like the rest of the app.** Match the existing visual language: card surfaces, caps section labels via `typography.caption`, shared `ScreenHeader`. Don't invent spacing scales, radii, or button shapes — pull from `src/constants/`.
- **Primary CTAs are blue.** Every primary action (Save, Continue, Send, Pay, Confirm) uses `<Button variant="payment" />`. `colors.accent` (near-black) is for icon tints, not button fills. Exception: destructive → `variant="danger"`.
- **Voice / AI state never claims blue.** Recording = `colors.status.error`, idle = `colors.text.secondary`. Voice/recording uses red `mic` icon + `shadows.button`, no coloured glow halos (SPT-48).
- **Primary CTAs sit in a sticky bottom bar that slides with the keyboard.** Pattern: `Animated.View` at screen base wrapping `<Button variant="payment" fullWidth />`. Drive `paddingBottom` via `Animated.Value` (initial 34pt) and on `useKeyboardVisible` change run `Animated.timing(padBottom, { toValue: keyboardUp ? keyboardHeight + spacing.sm : 34, duration: meta.duration, useNativeDriver: false }).start()`. Never snap with a conditional ternary — that produces a hard jump one frame behind the keyboard. Reference: `ManualAuthoringScreen.tsx`. Don't use `KeyboardAvoidingView` + `keyboardVerticalOffset` for this.
- **Tappable elements get `activeOpacity={0.7}`.** Primary CTAs use the shared `<Button>` (already 0.7). Raw `TouchableOpacity` (icon buttons, list rows) must explicitly set 0.7. RN's 0.2 default is too fast and reads inconsistently.
- **Round icon buttons use the shared `<IconButton>` component** (40×40, white circle, hairline border, soft shadow; `variant="onDark"` for photo-hero overlays). Don't hand-roll.
- **Sheet headers** — `pageSheet` modals (Invoice, Cert, Integrations, Subscription, Refer Job, etc.) use the unified sheet header: title left-aligned `typography.h3`, 28×28 grey-circle close X on the right (`colors.bg.input` background, `Ionicons close` size 18). NOT the `ScreenHeader` with chevron-back (that's for pushed full-screen routes). Reference: `OfficialQuoteScreen.tsx`.
- **Keyboard-avoidance** — use **either** `ScreenContainer keyboardAvoiding` **or** a single `KeyboardAvoidingView`, never both. Never set `keyboardVerticalOffset` on a top-level KAV. Use the shared `useKeyboardVisible` hook — don't inline `Keyboard.addListener` per screen.
- **Tab-root scroll padding** — reserve at least `layout.tabBarHeight + spacing.xl` so the last row clears the floating tab pill.
- **Icons** — Ionicons filled (not outline), `colors.text.primary` or `colors.text.secondary`.

---

## Environment Variables

```
EXPO_PUBLIC_GEMINI_API_KEY
EXPO_PUBLIC_SUPABASE_URL
EXPO_PUBLIC_SUPABASE_ANON_KEY
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY        # ⚠️ SPT-262 — pk_test_ today, must flip to pk_live_
EXPO_PUBLIC_DEEPGRAM_API_KEY
EXPO_PUBLIC_SENTRY_DSN                    # ⚠️ SPT-269 — populated but Sentry isn't wired
EXPO_PUBLIC_POSTHOG_API_KEY
EXPO_PUBLIC_POSTHOG_HOST
```

**Supabase edge function secrets:**
```
GEMINI_API_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET_LIVE, RESEND_API_KEY
```

---

## Sibling Documents

- **`Design.md`** — visual design system source of truth. Keep updated when changes touch the aesthetic.
- **`STAGING.md`** — staging environment setup + smoke-test path (SPT-97).

---

## Related Projects

- **Marketing website**: `~/sitepilot/` — Next.js landing page (separate repo). Tracked in the **WEB** Linear team.
