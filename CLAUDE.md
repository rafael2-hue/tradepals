# TradePals — Mobile App

> **Read this document fully before making any changes.** This is the source of truth for what TradePals is, how it works, and what we're building.

---

## Five Rules for Working on This Codebase

1. **Only touch what I asked** — Don't refactor, add features, or "improve" code beyond the task. A bug fix is a bug fix, not a cleanup sprint. Don't sweep the codebase for similar patterns unless asked — I'll flag other instances when I notice them.
2. **Test before saying done** — Run the app, verify the change works, check for regressions. Don't call it done until it's proven.
3. **Commit after every task** — Each completed task gets its own commit. Don't batch up unrelated changes.
4. **Ask if unsure** — If the task is ambiguous or you're about to make a big decision, ask first. Don't guess.
5. **Work top-down by priority** — Tackle the highest-priority item first. Don't skip ahead to easier tasks.

## How to Handle Any Request

Before starting ANY task I'm asked to do — whether it's a bug fix, new feature, tweak, removal, or idea — follow these steps in order:

1. **Read CLAUDE.md** — Re-read this document to understand the current state, priorities, and what's already built.
2. **Check the priority list** — Is what I'm being asked to do already on the list? If yes, work on it in its current position. If no, ask me where it should sit in the priority order before starting.
3. **Check for conflicts** — Does this change break or contradict anything else in the app? Flag it before writing code.
4. **Scope the task** — Tell me what files you'll touch and what the change involves before making any edits. One sentence is fine. **Do NOT ask "OK to build?" after scoping** — once we've agreed on the ticket, the scope is a heads-up, not a second approval gate. Just proceed into step 5. If something *changes* mid-scope (a conflict surfaces, the fix needs to expand beyond what we discussed, a destructive action is required), that's when to pause and ask.
5. **Build it** — Make the change. Only the change.
6. **Test it** — Run the app, verify it works, check nothing else broke.
7. **Commit it** — Git commit with a clear message.
8. **Update CLAUDE.md** — Mark it done, update the priority list, and note anything that changed.

If I give you a burst of multiple ideas or requests at once, do NOT start building immediately. Instead: add each one to the priority list, show me the updated list, and ask which one to start with.

**Default behaviour on any new request — Backlog first, build later.** When I mention a bug, feature, tweak, idea, or anything that could become work, **do not start on it**. Create it as a new SPT issue in Linear's **Backlog** state and confirm it's been added. Only start building when I explicitly say "start", "work on it now", "do it", or similar. If I was mid-task when I mentioned the new thing, stay on the current task. The only exception: if I'm actively describing a bug in something you just built this session and we're still testing it, treat it as part of the current task.

## Linear hygiene (always keep state honest)

Linear is the source of truth. Keep its state in sync with reality as we work — don't let it drift.

1. **Tick state as you move.** When we start work on an SPT issue, flip it to **In Progress**. When it ships and is committed, flip it to **Done** (or **In Review** if it's waiting on me to verify). Don't leave "Backlog" tickets that we're live-testing. Workspace IDs + state IDs are in the assistant's `reference_linear.md` memory; API key is in `~/.claude/settings.local.json` under the `LINEAR_API_KEY` allowlist entry.
2. **Related issues become subtasks, not siblings.** If we're working on SPT-X and discover a related bug or gap (copy is stale, column is missing, a screen isn't wired in, etc.), create it as a **child issue of SPT-X** via Linear's `parentId`. Don't mint fresh top-level SPT tickets for work that's really part of the parent. Floating siblings lose their link; subtasks keep the context permanently glued.
3. **Only split into a sibling if it's genuinely separate.** Different feature area, different user flow, or work that will ship independently on a different timeline → new top-level SPT. Same flow as the parent, discovered while fixing the parent → subtask.

## What is TradePals?

TradePals is a **voice-first AI business assistant for UK electricians**. The entire business cycle — quoting, invoicing, customer communication, and compliance certification — is done through natural conversation. The electrician speaks to their phone and the AI handles everything: generates quotes, sends invoices, and auto-completes official certificates (EICR, EIC, MEIWC).

The app also serves **customers directly** — they can have a live video + voice conversation with the AI to get an instant quote, then book the job.

The core insight: **every other tool starts with a form and tries to make it easier to fill in. TradePals starts with a conversation and lets the documents be a byproduct.** The electrician never thinks "I need to fill in an EICR." They think "I've just inspected this board" — and the paperwork materialises behind the scenes.

---

## Vision

**Talk to your phone, run your business. Quote it, invoice it, certify it. All by voice.**

The ultimate interface is a single screen with a **living, animated orb** in the centre of the phone — always listening, always aware of context. The electrician opens the app and speaks naturally:

- "Just done a consumer unit swap at 14 Elm Road for Mrs Patel, 12-way board with SPD and AFDD on bedrooms. Send her the invoice for eight fifty plus VAT." → AI generates invoice, sends it to the customer.
- "Ze was 0.35, Zs on the ring final 1.2, insulation all above 200 meg, RCD tripped at 18ms. Everything passed." → AI auto-fills the MEIWC/EIC certificate.
- "I've got a customer asking about a full rewire on a three-bed semi in Sheffield. Give me a ballpark." → AI generates a quote with materials and labour.

**This is a 1 of 1.** Nobody else is building a conversational AI that handles the full electrician business lifecycle end-to-end by voice.

### Two modes of operation:

1. **Electrician mode** — The electrician speaks to the AI to run their business (quote, invoice, certify, manage customers)
2. **Customer mode** — The customer speaks to the AI to get a quote and book a job (via the electrician's unique link)

---

## Two User Types

### 1. Customer (Lead) — Guest flow, no account required
- Taps the electrician's unique link (e.g. `TradePals.co/dave-sparks`)
- Opens the TradePals app as a **guest** — no signup, no login
- Gets a voice/manual quote via the AI
- Reviews the generated estimate → books the job
- Receives official quote + invoice from electrician after site visit
- Pays invoice via app (Apple Pay, Google Pay, card)

### 2. Electrician — Voice-first business management
- Signs up via the app (business name, contact info, email, password)
- Gets a unique branded link/slug to share with customers
- **Trains their AI** — sets pricing, conditional rules, services offered
- **Speaks to the AI to run their business** — quoting, invoicing, certifying
- Receives **push notifications** when a new lead comes in or an invoice is paid
- Views job history, earnings, and linked certificates
- **Verification flow** — email + phone + business details verification for trust

---

## Core User Flow

```
Customer taps electrician's link
  → Opens TradePals app
    → Chooses: Voice Quote, Manual Quote, or Live Session
      → AI generates a detailed estimate
        → Customer reviews estimate → books the job
          → Electrician is notified (new lead)
            → Electrician visits site → creates official quote
              → Electrician sends invoice + payment link (email/SMS)
                → Customer pays invoice via app
                  → TradePals deducts commission (5-15% tiered)
                    → Remaining funds sent to electrician
```

---

## What's Built (Production-Ready)

### Core Quoting
- **Live AI Quote Session** — Camera + voice chat with Gemini 2.5 Flash, real-time equipment detection
- **Voice Quote** — Speak to describe the job, AI generates the quote
- **Manual Quote** — Photo upload + text description, AI generates quote
- **Quote Review** — Simplified customer-facing summary: `Estimated Total` range card + `AI Quote` summary card (matching hero shell) + fine-print notes anchored above the `Book This Job` bar. Line-item prices live on the `Job.quote` object for the electrician's Official Quote / invoice but are no longer rendered to the customer (SPT-58)
- **Two-stage quoting** — Customer AI estimate → Electrician official quote after site visit

### Invoicing & Payments
- **Official Quote Builder** — Electrician creates/edits the final invoice with voice or manual input
- **Invoice PDF generation** — Professional PDF with line items, sent via email/SMS
- **Stripe payment** — Customer pays via Apple Pay, Google Pay, or card
- **Commission system** — 5-15% tiered commission deducted automatically

### Certificates (EICR, EIC, MEIWC)
- **Certificate list** — All certs with search, type filter (iOS segmented control), status badges
- **Section hub** — Progress tracker, voice fill, camera scan, section-by-section checklist
- **Voice fill** — Hold-to-speak, AI populates fields automatically from natural speech
- **Camera scan** — Photo of existing paperwork → AI extracts field values
- **Review & export** — Edit all fields, save draft, mark complete, export as PDF
- **Link to job** — Associate any certificate with a customer job (bottom sheet picker with search)
- **Certs on lead page** — Job detail shows linked certificates in a collapsible section

### Jobs & Leads
- **Jobs list** — Search bar, tab filter (All/Active/Completed), semantic status colours
- **Job detail** — Segmented progress bar, hero price card, collapsible Invoice/Payment/Notes/Certificates sections
- **Currency formatting** — All money values use `formatGBP()` with 2dp + comma separators

### AI Training
- **Train Your AI** — Electrician sets hourly rate, services, custom IF/THEN rules, service area, certifications, preferred supplier
- **AI learning** — Equipment patterns, pricing history, common jobs fed back into the Gemini prompt
- **1,660-line system prompt** — Dynamically built with 12 sections covering pricing, safety, communication, tool calls

### Settings & Profile
- **Profile avatar** — Company logo upload to Supabase Storage, displayed on every tab root header
- **Edit details** — Editable form for business name, contact name, email, phone
- **Verification** — Step-by-step flow: email confirmed → phone added → details complete → email code → verified
- **Forgot password** — Dedicated `ForgotPasswordScreen` + `AuthContext.resetPassword(email)` using Supabase `resetPasswordForEmail`; link surfaces under the Sign In button (SPT-61)
- **Privacy & Terms** — Tappable links to `TradePals.co/privacy` and `/terms` under the forgot-password link and on the reset screen itself (SPT-62)
- **Referral Earnings** — SettingsStack screen showing paid + pending referral payouts and a unified list of outgoing referrals / pending invites (SPT-41)
- **Subscription** — Free/Starter/Pro tiers with Apple IAP
- **Account deletion** — Full GDPR-compliant deletion via edge function

### Everyone Earns (referral mechanism — SPT-41)
- **Pass a lead** — JobDetail ellipsis menu → "Pass to another electrician" opens `ReferJobScreen`. Electrician enters a target email + optional note.
- **Two paths behind one button:**
  - **Match** — email belongs to an existing electrician → job reassigned instantly (`jobs.electrician_id` flips, `jobs.referred_by` set), target gets push + email, referrals row with `status='active'`.
  - **Invite** — email has no account → `pending_invites` row minted with an unguessable `invite_token`, magic-link email sent (`TradePals.co/invite/<token>`). On signup through that link the `claim-invite` edge function claims: attaches the lead, writes the referrals row, pushes back to the referrer.
- **Commission split on payment** — `stripe-webhook.handlePaymentCompleted` computes referrer cut from `referrals.referrer_commission_rate` (default 10%). Flow: invoice total − platform commission (existing 5–15% tier) − referrer cut = electrician payout. `referrals.status` flips to `'paid'`, `payout_amount` recorded, referrer push-notified.
- **No Stripe Connect yet** — payouts accrue in the `referrals` ledger and settle manually for now. Auto-disbursement is a follow-up ticket.
- **Data model** — `referrals` (the ledger + relationship) and `pending_invites` (magic-link capability table) with RLS policies in `supabase/migrations/015_referrals.sql`. `jobs.referred_by` is a convenience pointer for capture-time lookups.
- **Context surfaces** — JobDetail renders a blue "Referred by / Referred to" card at the top of the scroll; JobsList row shows a "Referred" micro-badge when `job.referredBy` is set.

### Navigation
- **Bottom tab bar** — Quote | Certs | Jobs | Support (floating pill with blue active state)
- **Profile avatar** — Top-left on every tab root, pushes Settings as a modal stack
- **Fixed headers** — All tab roots pin their header (avatar + title + search/filter) above scrollable content
- **Settings stack** — Pushed from avatar: Train AI, Test AI, Edit Details, Verification, Subscription

### Design System
- **Palette** — White / Onyx (#0D0D0D) / Blue (#007AFF). **Blue is reserved for money-moving actions only** (Book This Job, Pay, Sign In, Send Invoice). AI / voice / recording do NOT use blue.
- **Typography** — Inter font family (300-900 weights), design tokens in `typography.ts`. Price displays use `Inter_500Medium` 34pt with `-1` letter-spacing across QuoteReview and JobDetail for a consistent weight once a job is booked
- **Cards** — `colors.bg.card` + 1px `border.light` + `radii.lg` (14) + `shadows.sm`
- **Icons** — Ionicons filled style, black for primary, grey for secondary
- **Round icon buttons** — use the shared `IconButton` component (40×40 white circle, hairline border, soft `shadows.button`; `variant="onDark"` for photo-hero overlays). Don't hand-roll this — every back / help / header action button across the app goes through it (SPT-52)
- **Voice / recording buttons** — red (`colors.status.error`) + `mic` Ionicon + standard `shadows.button`. No coloured glow halos anywhere (SPT-48)
- **Tab filter** — iOS-native segmented control (light grey container, white active pill, blue text)
- **Shadows** — `shadows.sm` on content cards, `shadows.button` on action + icon buttons, `shadows.lg` on modals only
- **Status colours** — Green (success/paid), Orange (warning/pending), Red (error/urgent, recording), Blue (info/invoiced)

### Customer Flow
- **Welcome screen** — Enter electrician's code to connect
- **Quote choice** — Voice Quote, Manual Quote, Live Session (matching electrician NewQuoteScreen)
- **Voice quote** — Record, AI generates quote, contact info capture
- **Invoice payment** — Amount card, breakdown, Pay button with Stripe
- **Customer inbox** — List of jobs/quotes with status

### Auth & Onboarding
- **Login/Signup** — Email, Apple, Google, Facebook via Supabase Auth. Sign-in landing shows Apple + Google pills with "or sign in with email" fallback (SPT-53). Email flow has a "Forgot password?" link below the Sign In button (SPT-61/62)
- **Complete profile** — Business name + contact name
- **ANZ-style onboarding** — Guided step-by-step signup + verification (one field per screen, conversational tone, blue CTAs) (SPT-40)
- **AI training** — Onboarding wizard for pricing, services, service area
- **Walkthrough** — 4-slide feature intro carousel. Only auto-shows for **new** users (`user.created_at` within 10 minutes); returning users see it only on manual help-button tap. `isNewUser` is exposed synchronously on `AuthContext` so the per-screen `useEffect` reads no race against AsyncStorage (SPT-54)

### Infrastructure
- **Supabase** — PostgreSQL + Auth + Realtime + Storage (avatars bucket) + 9 Edge Functions
- **Stripe** — Checkout sessions, payment capture, tiered commission
- **PostHog** — Analytics with screen tracking and custom events
- **Push notifications** — Expo Push API, token registration, deep link routing
- **Deep linking** — `TradePals.co/<slug>` and `quotepilot://` URL handling
- **Gemini proxy** — REST API proxied through edge function (API key stays server-side)
- **Session keys** — WebSocket API keys fetched from edge function, held in memory only

---

## Revenue Model

Two revenue streams:

1. **Subscription (Apple IAP)** — Electricians pay monthly for quote volume:
   - Free tier: 5 quotes/month
   - £14.99/month: 25 quotes
   - £29.99/month: Unlimited quotes

2. **Commission on invoice payments** — When a customer pays an electrician's invoice through the app, TradePals takes a percentage (5-15% tiered by job size). Commission is deducted before the electrician receives funds.

> **Important:** We do NOT hold deposits. The only payments we collect are:
> - From electricians: subscription fees (Apple IAP)
> - From customers: invoice payments (Stripe — Apple Pay, Google Pay, card). Commission is taken from these.

---

## Market

- **UK first**, then expand internationally
- **Electricians first**, other trades (plumbers, gas, HVAC) planned
- Pricing in GBP (£), UK electrical regulations (BS 7671), UK terminology

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Expo 54 / React Native 0.81.5 |
| Language | TypeScript 5.9 |
| AI | Google Gemini 2.5 Flash (native audio preview) via `@google/genai` |
| Auth & Database | Supabase (PostgreSQL + Auth + Realtime + Storage) |
| Payments | Stripe (invoice payments — Apple Pay, Google Pay, card) + Apple IAP (subscriptions) |
| Camera | `react-native-vision-camera` 4.7 |
| Audio | `react-native-live-audio-stream` + `expo-av` |
| Navigation | React Navigation 7 (bottom tabs + native stack) |
| Analytics | PostHog (`posthog-react-native`) |
| Notifications | `expo-notifications` |
| Image Picking | `expo-image-picker` |
| Email | Resend (transactional emails via edge function) |

---

## Project Structure

```
sitepilot-mobile/
├── App.tsx                          # Root: ElectricianRootNavigator + tab nav + auth flow
├── index.ts                         # Entry point
├── app.json                         # Expo config (permissions, plugins, deep link scheme)
├── .env                             # API keys (Gemini, Supabase, Stripe)
├── supabase/
│   ├── migrations/                  # DB schema + RLS policies
│   └── functions/
│       ├── capture-payment/         # Stripe payment capture + tiered commission
│       ├── create-payment-intent/   # Stripe payment intent
│       ├── delete-account/          # GDPR account deletion
│       ├── gemini-rest-proxy/       # Gemini API proxy (key stays server-side)
│       ├── get-session-keys/        # WebSocket API keys for live sessions
│       ├── send-invoice/            # Stripe Checkout + push notification
│       ├── send-push-notification/  # Expo Push API wrapper
│       ├── send-verification-email/ # Resend API for verification codes
│       ├── send-referral/           # SPT-41 — send a referral (match path reassigns, invite path creates pending_invites)
│       ├── claim-invite/            # SPT-41 — called after signup through an invite magic-link
│       ├── stripe-webhook/          # Stripe payment webhook handler (incl. SPT-41 referrer commission split)
│       └── validate-receipt/        # Apple IAP receipt validation
└── src/
    ├── types/
    │   ├── job.ts                   # Job, ConversationMessage
    │   ├── quote.ts                 # Quote, LineItem, Material
    │   ├── detection.ts             # EquipmentHighlight
    │   ├── eicr.ts                  # EICRCertificate, circuits, observations (with jobId link)
    │   └── certificate.ts           # CertificateType info + section configs
    ├── contexts/
    │   ├── AuthContext.tsx           # Auth state, electrician profile (incl. verification_status, logo_url)
    │   └── GuestContext.tsx          # Customer guest flow, electrician loading by slug
    ├── constants/
    │   ├── colors.ts                # Design tokens: White/Onyx/Blue palette + semantic status colours
    │   ├── typography.ts            # Inter font family (300-900), display/h1-h3/body/label/caption/overline
    │   ├── spacing.ts               # Spacing scale (xs-xxxl) + layout constants
    │   ├── radii.ts                 # Border radius tokens (xs-pill)
    │   ├── shadows.ts               # Shadow presets (sm/md/lg/button)
    │   ├── navigation.ts            # Tab bar style constants
    │   ├── eic-fields.ts            # EIC section/field definitions
    │   └── meiwc-fields.ts          # MEIWC section/field definitions
    ├── components/
    │   ├── ErrorBoundary.tsx         # Top-level React error boundary
    │   ├── FloatingTabBar.tsx        # Custom bottom tab bar (blur pill, blue active state)
    │   └── ui/                      # Shared design-system components
    │       ├── index.ts             # Barrel export (~24 components)
    │       ├── Button.tsx           # primary/payment/secondary/outline/ghost/danger variants
    │       ├── IconButton.tsx       # 40×40 round icon button (light + onDark variants) — canonical back/help/header action
    │       ├── Card.tsx             # Standard card (bg.card + border + radii.lg + shadows.sm)
    │       ├── TabFilter.tsx        # iOS segmented control pill
    │       ├── ProfileAvatarButton.tsx # Company logo avatar → pushes Settings
    │       ├── ListRow.tsx          # Reusable list row (title/subtitle/right/status bar)
    │       ├── ScreenContainer.tsx  # SafeAreaView + scroll/KAV wrapper
    │       ├── ScreenHeader.tsx     # Header with blur, back button (IconButton), title, right action
    │       ├── HelpWalkthrough.tsx  # Onboarding carousel modal
    │       ├── LiveWaveform.tsx     # Voice recording waveform visualiser
    │       ├── NumericTextInput.tsx # Decimal-safe numeric input
    │       ├── PartCard.tsx         # Materials/parts card with supplier links
    │       └── ... (Badge, Divider, EmptyState, SettingsGroup, SettingsRow, etc.)
    ├── screens/
    │   ├── — Auth —
    │   ├── auth/LoginScreen.tsx, SignUpScreen.tsx, CompleteProfileScreen.tsx, OnboardingScreen.tsx, ForgotPasswordScreen.tsx
    │   ├── WalkthroughScreen.tsx
    │   ├── — Electrician (main app) —
    │   ├── NewQuoteScreen.tsx        # Quote tab root: Voice/Manual/Live Session cards
    │   ├── LiveSessionScreen.tsx     # Camera + AI voice session (dark theme)
    │   ├── ManualQuoteScreen.tsx     # Photo upload + text form
    │   ├── QuoteReviewScreen.tsx     # Quote breakdown + book job
    │   ├── JobsListScreen.tsx        # Jobs tab root: search + filter + list
    │   ├── JobDetailScreen.tsx       # Lead page: pipeline, hero price, sections, certs
    │   ├── OfficialQuoteScreen.tsx   # Invoice builder (voice + manual)
    │   ├── TrainAIScreen.tsx         # AI pricing/rules/services config
    │   ├── SettingsScreen.tsx        # Profile card, subscription, account, verification
    │   ├── EditDetailsScreen.tsx     # Edit business name/contact/email/phone + company image
    │   ├── VerificationScreen.tsx    # Step-by-step identity verification
    │   ├── SupportScreen.tsx         # Support tab root: FAQ + contact
    │   ├── SubscriptionScreen.tsx    # IAP subscription plans
    │   ├── PaywallScreen.tsx         # Feature gate upgrade prompt
    │   ├── FeedbackScreen.tsx        # Post-job customer survey
    │   ├── — Customer (guest flow) —
    │   ├── customer/CustomerWelcomeScreen.tsx, CustomerLoginScreen.tsx, CustomerEmailLoginScreen.tsx
    │   ├── customer/CustomerHomeScreen.tsx, CustomerInboxScreen.tsx
    │   ├── customer/CustomerQuoteChoiceScreen.tsx  # Matching electrician NewQuoteScreen style
    │   ├── customer/CustomerVoiceQuoteScreen.tsx
    │   ├── customer/CustomerInvoiceScreen.tsx
    │   ├── customer/CustomerJobDetailScreen.tsx
    │   ├── — Certificates (EICR/EIC/MEIWC) —
    │   ├── eicr/EICRListScreen.tsx        # Certs tab root: search + type filter + list
    │   ├── eicr/EICRSectionHubScreen.tsx  # Section navigator + voice fill + camera scan + link to job
    │   ├── eicr/EICRFieldFillScreen.tsx   # Voice/camera field fill with hold-to-speak
    │   ├── eicr/EICRVoiceCaptureScreen.tsx # Full voice dictation session
    │   ├── eicr/EICRCameraScanScreen.tsx  # Camera scan for sections
    │   ├── eicr/EICRSessionScreen.tsx     # Live AI-assisted EICR (dark theme)
    │   ├── eicr/EICRReviewScreen.tsx      # Full form review + save/complete/export PDF
    │   ├── ReferJobScreen.tsx              # SPT-41 — pass a lead to another electrician (email + note)
    │   └── ReferralEarningsScreen.tsx      # SPT-41 — referrer ledger: paid/pending/lifetime + row list
    ├── hooks/
    │   ├── useGeminiLive.ts          # Gemini WebSocket, tool calls, transcript
    │   ├── useCameraFrames.ts        # Captures frames every 2.5s → Gemini
    │   ├── useAudioSession.ts        # Mic input + AI audio output (PCM→WAV)
    │   ├── useElectricianContext.ts   # Dual-mode hook: electrician (auth) or guest slug lookup
    │   ├── useEICRSession.ts         # EICR session state management
    │   ├── useKeyboardVisible.ts     # Boolean for "is keyboard up" — drives bottom-bar flush-to-keyboard behaviour
    │   ├── useVoiceCapture.ts        # Voice recording + transcription
    │   └── useVoiceFill.ts           # Hold-to-speak field fill for certs
    └── lib/
        ├── supabase.ts              # Supabase client init
        ├── referrals.ts              # SPT-41 — referral CRUD + sendReferral edge-fn wrapper
        ├── api-keys.ts              # Secure API key management (edge function → memory cache)
        ├── gemini-live-client.ts    # WebSocket wrapper for Gemini Live API
        ├── gemini-config.ts         # System prompts, tool declarations, pricing (1,660+ lines)
        ├── gemini-manual.ts         # Non-streaming quote generation with retry
        ├── storage.ts               # Supabase job CRUD
        ├── eicr-storage.ts          # Certificate CRUD (incl. loadCertificatesForJob)
        ├── eicr-pdf.ts              # Certificate PDF generation + export
        ├── invoice-pdf.ts           # Invoice PDF generation + email/SMS sending
        ├── utils.ts                 # generateUUID, base64 helpers, formatGBP
        ├── deep-link.ts             # URL parser for TradePals.co/<slug> deep links
        ├── learning.ts              # AI learning: equipment patterns, pricing history
        ├── feedback.ts              # Customer quote_feedback table writes
        ├── notifications.ts         # Push token registration + Expo Push API
        ├── stripe.ts                # Stripe client helpers + retry logic
        ├── subscription.ts          # IAP tier config, feature gating, quote counting
        ├── analytics.ts             # PostHog event helpers
        └── suppliers.ts             # Supplier link generation (Screwfix, Toolstation)
```

---

## Database Schema (Supabase)

| Table | Purpose |
|-------|---------|
| `electricians` | User profiles (business name, contact, slug, service area, logo_url, verification_status) |
| `ai_training` | Per-electrician AI config (hourly_rate, services, custom_instructions, pricing_adjustment, etc.) |
| `ai_learning` | Per-electrician learning data (equipment_patterns, pricing_history, common_jobs) |
| `jobs` | Quotes + invoices (customer info, quote JSON, equipment, conversation, payment_status) |
| `eicr_certificates` | EICR/EIC/MEIWC certificates (all fields, circuits, observations, job_id link) |
| `push_tokens` | Expo push notification tokens |
| `quote_feedback` | Customer post-job survey responses |
| `customers` | Customer profiles (for authenticated customer flow) |
| `referrals` | SPT-41 — ledger for passed leads + referrer payouts (status, rate, payout_amount) |
| `pending_invites` | SPT-41 — invite_token capability table for referrals to unregistered emails |

**Payment statuses:** `unpaid` → `invoiced` → `paid` (or `refunded`)

**Verification statuses:** `unverified` → `verified`

**Row-Level Security:** Electricians can only access their own data. Anonymous users can create jobs (customer quote flow).

---

## App Store Status

**Bundle ID:** `com.quotepilot.app`

**Previous rejection issues — ALL RESOLVED:**
1. ~~Guideline 5.1.2(i) — ATT~~ — Privacy labels corrected
2. ~~Guideline 2.1(b) — IAP products~~ — Created in App Store Connect
3. ~~Guideline 5.1.1(v) — Account deletion~~ — delete-account edge function + Settings UI

**Stripe setup:** ✅ Complete (publishable key, secret key, Apple Pay merchant ID, Edge Functions deployed)

### Build & Upload Rules:
- **NEVER use EAS Build** or any third-party cloud build service
- **Always build locally** using Xcode
- **Upload directly to TestFlight/App Store Connect** using Xcode's Organizer
- Process: `npx expo prebuild --platform ios` → Xcode → Archive → Upload
- No middleman. No Expo servers. Direct to Apple.

---

## Current Priorities

Source of truth: **Linear** (SPT team). Workspace ID + state IDs cached in the assistant's `reference_linear.md` memory.

### Recently shipped (since last CLAUDE.md refresh)
- **SPT-96** JobsList header → iOS UIMenu via the SPT-95 lib. Groups: Sort (date newest/oldest, price hi/lo, customer A-Z) + Filter (All, Active, Completed, Unpaid, Paid, Referred). Checkmarks reflect current state. Sort + filter persist in AsyncStorage. Folded the old All/Active/Completed TabFilter into the new Filter group. Ships in the same Xcode rebuild as SPT-95.
- **SPT-95** JobDetail ellipsis → real iOS UIMenu via `@react-native-menu/menu`. Pass / Download Invoice / Delete (destructive) with SF Symbols. **Requires `npx expo prebuild --platform ios` + Xcode rebuild** before it loads — native dep added.
- **SPT-92** Removed the HelpWalkthrough auto-popup for new users — stripped the `useEffect` auto-trigger from NewQuote, EICRSectionHub, EICRReview; dropped the per-screen AsyncStorage "onboarded" keys and `isNewUser` from `AuthContext`. Manual help button still opens the walkthrough. SPT-54's synchronous `isNewUser` plumbing is now moot.
- **SPT-91** Atomic referral claim — migration `022_referral_claim_rpc.sql` adds a `public.claim_referral` SECURITY DEFINER RPC that bundles the referrals insert and the `jobs.electrician_id` / `jobs.referred_by` update into one transaction. Both `send-referral` and `claim-invite` edge fns now call it instead of doing two separate writes (the non-atomic two-step was leaving the referred job stuck on the old owner's list). `loadJobs` in `src/lib/storage.ts` also got a defensive filter that strips out jobs where the current user is the referrer with an active/paid referral — belt-and-braces in case the table ever diverges again. Ship steps: apply migration 022, redeploy `send-referral` + `claim-invite` edge fns, run the one-off backfill SQL for job `1b46dbfe-f3ef-4417-900c-a744669e11be` (snippet is in the session notes, not in git).
- **SPT-81** BankDetailsScreen footer — footer was transparent (referenced `colors.bg.primary`, which doesn't exist on the token → undefined bg) and was being double-shifted up when the keyboard appeared (manual `bottom: keyboardHeight` on top of the wrapping KAV's `behavior="padding"`). Swapped bg to `colors.bg.screen` and dropped the manual shift; kept the home-indicator padding collapse on keyboard-up. Awaiting on-device verification (In Review).
- **SPT-87** `/invite/<token>` landing on tradepals.co + AASA / assetlinks.json. Universal Links auto-open the app when installed; iOS/Android fallback copies the token to the clipboard for post-install claim; desktop shows a QR hand-off. Committed to `~/sitepilot`. Still to do before shipping: replace placeholder App Store URL, fill Android release-cert SHA-256 into `assetlinks.json`, deploy site, then `supabase secrets unset INVITE_BASE_URL`. Awaiting deploy + device test (In Review).
- **SPT-74** Customer Request Sent screen — "New Request" CTA switched from default (onyx) to `variant="payment"` so it matches the brand blue used across the booking flow. Awaiting on-device verification (In Review).
- **SPT-73** Manual Quote graceful fallback — branch on error type (transient / quota / generic), Try Again button re-runs submit with preserved form state
- **SPT-41** Everyone Earns referral mechanism (schema + ReferJobScreen + send-referral + receiver-side context + invite deep link + claim-invite + commission split in stripe-webhook + ReferralEarningsScreen ledger)
- **SPT-57** Invoicing + official quotes unlocked on the free tier so commission accrues from all users
- **SPT-40** ANZ-style onboarding + verification + auth hardening
- **SPT-47** Support tab scroll clears the floating tab bar
- **SPT-48** Voice record buttons unified to red + mic + no glow (across all voice surfaces)
- **SPT-52** `IconButton` design-system component + migration of every back/help/header icon
- **SPT-53** Apple / Google options on the "already have an account" screen
- **SPT-54 v2** Returning-user tutorial race-condition fix (synchronous `isNewUser`)
- **SPT-55** Link-to-Job popup avoids the keyboard
- **SPT-56** EICR form buttons sit flush against the keyboard (dropped nested KAV + collapse home-indicator padding on keyboard show)
- **SPT-58** QuoteReview polish — AI Quote card, matched price weight, fine-print notes, line items removed
- **SPT-59** Estimate breakdown matches the hero £low–£high range
- **SPT-61** Forgot password flow (ForgotPasswordScreen + `AuthContext.resetPassword`)
- **SPT-62** Privacy & Terms links under forgot-password / login footer
- **New AppIcon** Three-layer Liquid Glass bundle (iOS 26+) with flat PNG fallback for iOS ≤25 (iPhone XR, etc.)

### Launch-cut priorities (in order)
1. **SPT-86** Stripe-style activity timeline on JobDetailScreen — P1 Urgent. This IS the electrician's dashboard (they never see Stripe's). Append-only `job_events` table + collapsible Activity section. Writes from every webhook/handler. In launch cut.
2. **SPT-84** Inline quote calibration buttons (−£30 / +£10 / +£30 etc.) that train per-electrician pricing model — P1 Urgent. The real moat: labelled pricing data nobody can replicate. Every week of launch traffic without this is free training data thrown away.
3. **SPT-80** Live-mode Stripe parity — register live webhook endpoint, rotate keys to live values, delete orphan legacy test-mode endpoint. Mandatory before launch.
4. **SPT-82** Apply migration 017 + set `app.payouts_cron_secret` GUC so nightly pg_cron sweep authenticates. Mandatory before launch.
5. **SPT-85** Refund-after-payout reversal — block or reverse, no silent platform loss. High priority before live traffic.
6. **SPT-83** `issue-payouts` idempotency-key retry semantics — transient transfer failures pollute the key for 24h.

### Open — Todo (post-launch)
- **SPT-42** Course module — industry learning content
- **SPT-50** Full voice control mode feature
- **SPT-100** Generated quote gets added to Jobs list even when user backs out without booking (Backlog)

### Backlog (future polish / bigger calls)
- **SPT-63** Rethink the AI-generated notes bullets under the estimate on the lead detail page
- **SPT-64** Actor-aware copy sweep (customer vs electrician wording) across every shared screen
- **SPT-65** Duplicate jobs appearing in Jobs list for the same quote — investigation ticket
- **SPT-66** Tab bar covers the last row on every scrollable tab root (app-wide sweep of the SPT-47 pattern)

### Longer-horizon themes (not yet ticketed)
- **The Orb** — Siri-like animated sphere button for voice AI from anywhere
- Lead Referral Network — busy electricians refer leads to others on the platform (will likely subsume SPT-41)
- AI Receptionist (calls, WhatsApp, SMS)
- Smart Scheduling / Calendar
- CRM & Service Reminders
- Business Intelligence / Analytics dashboard
- Directory / Marketplace (customers finding electricians)
- Multi-trade support (plumbers, gas engineers, HVAC)
- Finance tool integration (Xero/QuickBooks)

---

## Coding Conventions

- TypeScript strict mode
- Functional components with hooks
- Styles defined with `StyleSheet.create` at bottom of file
- Colors from `src/constants/colors.ts` — never hardcode hex values
- Shadows: `shadows.sm` on cards, `shadows.button` on buttons, `shadows.lg` on modals only
- Cards: `colors.bg.card` + `borderWidth: 1` + `colors.border.light` + `radii.lg` + `shadows.sm`
- Footer buttons: `variant="payment"` (blue), inside `KeyboardAvoidingView`
- Money-moving buttons only use blue (`colors.payment`). AI / voice state never claims blue.
- Voice record circles: `colors.status.error` + `mic` Ionicon + `shadows.button` — no coloured glow halos
- Tab root headers: fixed above scroll, `ProfileAvatarButton` top-left
- Icons: Ionicons filled style (not outline), `colors.text.primary` or `colors.text.secondary`. Round tappable icon buttons go through the shared `IconButton` component — don't hand-roll 40×40 white circles with inline shadow arrays
- Keyboard-avoidance: use **either** `ScreenContainer keyboardAvoiding` **or** a single `KeyboardAvoidingView`, never both. **Never set `keyboardVerticalOffset`** on a top-level KAV — it floats bottom bars above the keyboard. Bottom bars that carry home-indicator padding (`paddingBottom: 34`) must collapse that padding to `spacing.sm` when the keyboard is visible so the row sits flush. Use the shared **`useKeyboardVisible`** hook (`src/hooks/useKeyboardVisible.ts`) — don't inline `Keyboard.addListener` per screen
- Tab-root scroll padding: reserve at least `layout.tabBarHeight + spacing.xl` so the last list row clears the floating tab pill
- Money values: `formatGBP()` from `lib/utils.ts`, `Inter_500Medium` font
- Types in `src/types/`, business logic in `src/lib/`
- State management via React Context (`AuthContext`, `GuestContext`)

---

## Environment Variables Needed

```
EXPO_PUBLIC_GEMINI_API_KEY=<Google Gemini API key>
EXPO_PUBLIC_SUPABASE_URL=<Supabase project URL>
EXPO_PUBLIC_SUPABASE_ANON_KEY=<Supabase anon/public key>
STRIPE_SECRET_KEY=<Stripe secret key (server-side only)>
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=<Stripe publishable key>
```

**Supabase Edge Function secrets:**
```
GEMINI_API_KEY, STRIPE_SECRET_KEY, RESEND_API_KEY
```

---

## Related Projects

- **Marketing Website**: `~/sitepilot/` — Next.js landing page at https://sitepilot-prjt.vercel.app (separate repo)

---

## Design Resources

- **Apple iOS 26 UI Kit (Figma)** — https://www.figma.com/design/bftUZimsw4MLykcyh1EgBf/iOS-and-iPadOS-26--Community-?node-id=221-56229&t=qtln3eycXSFfv557-1 — source of truth for Liquid Glass tab bar, native search, share sheet, context menu, alerts. Reference frame names in PRs when implementing native chrome (SPT-112 / 113 / 114).
- **Apple Design Resources** — https://developer.apple.com/design/resources/
- **SF Symbols 7** — installed locally (v7.2). Use the app to copy SwiftUI/UIKit/source for any system icon when migrating from Ionicons.
