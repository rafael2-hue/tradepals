# QuotePilot - Mobile App

> **Read this document fully before making any changes.** This is the source of truth for what QuotePilot is, how it works, and what we're building.

---

## Five Rules for Working on This Codebase

1. **Only touch what I asked** — Don't refactor, add features, or "improve" code beyond the task. A bug fix is a bug fix, not a cleanup sprint.
2. **Test before saying done** — Run the app, verify the change works, check for regressions. Don't call it done until it's proven.
3. **Commit after every task** — Each completed task gets its own commit. Don't batch up unrelated changes.
4. **Ask if unsure** — If the task is ambiguous or you're about to make a big decision, ask first. Don't guess.
5. **Work top-down by priority** — Tackle the highest-priority item first. Don't skip ahead to easier tasks.

## How to Handle Any Request

Before starting ANY task I'm asked to do — whether it's a bug fix, new feature, tweak, removal, or idea — follow these steps in order:

1. **Read CLAUDE.md** — Re-read this document to understand the current state, priorities, and what's already built.
2. **Check the priority list** — Is what I'm being asked to do already on the list? If yes, work on it in its current position. If no, ask me where it should sit in the priority order before starting.
3. **Check for conflicts** — Does this change break or contradict anything else in the app? Flag it before writing code.
4. **Scope the task** — Tell me what files you'll touch and what the change involves before making any edits. One sentence is fine.
5. **Build it** — Make the change. Only the change.
6. **Test it** — Run the app, verify it works, check nothing else broke.
7. **Commit it** — Git commit with a clear message.
8. **Update CLAUDE.md** — Mark it done, update the priority list, and note anything that changed.

If I give you a burst of multiple ideas or requests at once, do NOT start building immediately. Instead: add each one to the priority list, show me the updated list, and ask which one to start with.

## What is QuotePilot?

QuotePilot is a **voice-first AI business assistant for UK electricians**. The entire business cycle — quoting, invoicing, customer communication, and compliance certification — is done through natural conversation. The electrician speaks to their phone and the AI handles everything: generates quotes, sends invoices, reminds customers, and auto-completes official certificates (EICR, EIC, MEIWC).

The app also serves **customers directly** — they can have a live video + voice conversation with the AI to get an instant quote, then book the job.

The core insight: **every other tool starts with a form and tries to make it easier to fill in. QuotePilot starts with a conversation and lets the documents be a byproduct.** The electrician never thinks "I need to fill in an EICR." They think "I've just inspected this board" — and the paperwork materialises behind the scenes.

---

## Vision

**Talk to your phone, run your business. Quote it, invoice it, certify it. All by voice.**

The ultimate interface is a single screen with a **living, animated orb** in the centre of the phone — always listening, always aware of context. The electrician opens the app and speaks naturally:

- "Just done a consumer unit swap at 14 Elm Road for Mrs Patel, 12-way board with SPD and AFDD on bedrooms. Send her the invoice for eight fifty plus VAT." → AI generates invoice, sends it to the customer.
- "Ze was 0.35, Zs on the ring final 1.2, insulation all above 200 meg, RCD tripped at 18ms. Everything passed." → AI auto-fills the MEIWC/EIC certificate.
- "Remind Mrs Patel about the outstanding invoice from last week." → AI sends a reminder via SMS/email.
- "I've got a customer asking about a full rewire on a three-bed semi in Sheffield. Give me a ballpark." → AI generates a quote with materials and labour.

The orb knows what mode it's in — quoting, certifying, invoicing — based on the conversation. No menus, no forms, no typing. Just talk.

**This is a 1 of 1.** Nobody else is building a conversational AI that handles the full electrician business lifecycle end-to-end by voice.

### Two modes of operation:

1. **Electrician mode** — The electrician speaks to the AI to run their business (quote, invoice, certify, manage customers)
2. **Customer mode** — The customer speaks to the AI to get a quote and book a job (via the electrician's unique link)

---

## Two User Types

### 1. Customer (Lead) — Guest flow, no account required
- Taps the electrician's unique link (e.g. `quotepilot.com/dave-sparks`)
- Opens the QuotePilot app as a **guest** — no signup, no login
- Opens a live AI video + voice session about their electrical issue
- OR submits a manual quote (photos + text description) as a fallback
- Reviews the generated estimate → books the job
- Receives official quote + invoice from electrician after site visit
- Pays invoice via app (Apple Pay, Google Pay, card)

### 2. Electrician — Voice-first business management
- Signs up via the app (business name, contact info, email, password)
- Gets a unique branded link/slug to share with customers
- **Trains their AI** — sets pricing, conditional rules, services offered (see AI Training section)
- **Speaks to the AI to run their business** — the voice assistant handles the full job lifecycle:
  - **Quoting** — describe the job, AI generates a quote with materials and labour
  - **Invoicing** — tell the AI to send an invoice to the customer (email/SMS with payment link)
  - **Certifying** — dictate test results and observations, AI auto-fills official NAPIT/NICEIC certificates
  - **Customer management** — ask the AI to remind customers, chase payments, send updates
- Receives **push notifications** when a new lead comes in or an invoice is paid
- Views job history and earnings
- **Job completion reminders** — if a customer hasn't confirmed completion, the electrician gets notified and can "remind" the customer or contact them directly

---

## Core User Flow

```
Customer taps electrician's link
  → Opens QuotePilot app
    → Chooses: Live AI Session OR Manual Quote
      → LIVE: Points camera at electrical work, speaks with AI
      → MANUAL: Uploads photos, describes work in text
        → AI generates a detailed estimate (line items, labour, materials, total)
          → Customer reviews estimate → books the job
            → Electrician is notified (new lead)
              → Electrician visits site → creates official quote
                → Electrician sends invoice + payment link (email/SMS)
                  → Customer pays invoice via app (Apple Pay, Google Pay, card)
                    → QuotePilot deducts commission (5-15% tiered)
                      → Remaining funds sent to electrician
```

---

## MVP Feature Scope

### In MVP (build these):
- **Live AI Quote Session** - Camera + voice chat with Gemini 2.5 Flash, real-time equipment detection
- **Manual Quote** - Photo upload + text description, AI generates quote
- **Quote Review** - Detailed breakdown (line items, labour, materials, VAT, total)
- **Invoice Payment** - Customer pays electrician's invoice via Stripe (Apple Pay, Google Pay, card). Commission deducted automatically.
- **Account Deletion** - Users must be able to delete their account from within the app (App Store requirement)
- **Electrician Signup/Login** - Supabase auth, profile with slug
- **AI Training/Pricing** - Electrician sets hourly rate, callout fee, custom instructions
- **Electrician AI Training Screen** - Dedicated UI where electricians teach the AI their business rules (see AI Training section below)
- **AI Learning from Quotes** - The AI improves over time by learning from completed quotes (see AI Learning section below)
- **Push Notifications** - Notify electrician of new leads and invoice payments
- **Job History** - List of all quotes/jobs with status

### Now building:
- **Voice-first AI assistant (The Orb)** — Siri-like animated sphere button accessible from anywhere in the app. Tap it to speak and have the AI take any action on your behalf (quoting, invoicing, certs, job management). Context-aware session modes.
- **Job detail enhancements** — When viewing a lead/job, the page currently has quote breakdown, invoice, and notes tabs. Adding:
  - **Google Maps** — Show job location on a map, get directions
  - **Potential parts needed** — AI-suggested parts list with supplier links
  - **Certification** — Attach/view certificates (EICR, EIC, MEIWC) linked to that job
- **Lead search** — Search mechanism so electricians can find specific leads and browse their "folder" of jobs/quotes
- **Official compliance certificates** — Auto-populated NAPIT/NICEIC templates (EICR, EIC, MEIWC) using `pdf-lib`. Electrician dictates test results by voice, AI fills the official forms
- **Materials with supplier links** — Quote includes swipeable parts cards with direct Screwfix/Toolstation/Google Shopping links

### Future features:
- **Lead Referral Network** — When an electrician is too busy, they can refer a lead to another electrician on the platform. The customer gets booked immediately, the referring electrician earns a referral cut from the job, and the receiving electrician gets new work. Creates a network effect — more electricians on the platform = more value for everyone. Revenue split: customer pays invoice → QuotePilot commission deducted → referral fee to Electrician A → remainder to Electrician B.
- AI Receptionist (handling calls, WhatsApp, SMS)
- Smart Scheduling / Calendar
- CRM & Service Reminders
- Regulation Assistant
- Business Intelligence / Analytics dashboard
- Directory / Marketplace (customers finding electricians)
- Multi-trade support (plumbers, gas engineers, HVAC)
- Finance tool integration (Xero/QuickBooks)

---

## Revenue Model

Two revenue streams:

1. **Subscription (Apple IAP)** — Electricians pay monthly for quote volume:
   - Free tier: 5 quotes/month
   - £14.99/month: 25 quotes
   - £29.99/month: Unlimited quotes

2. **Commission on invoice payments** — When a customer pays an electrician's invoice through the app, QuotePilot takes a percentage (5-15% tiered by job size). The customer pays the full invoice amount using Stripe (Apple Pay, Google Pay, credit/debit card). Commission is deducted before the electrician receives funds.

> **Important:** We do NOT hold deposits. There is no deposit-hold flow. The only payments we collect are:
> - From electricians: subscription fees (Apple IAP)
> - From customers: invoice payments (Stripe — Apple Pay, Google Pay, card). Commission is taken from these.

---

## Market

- **UK first**, then expand internationally
- **Electricians only** for MVP, other trades (plumbers, gas, HVAC) later
- Pricing in GBP (£), UK electrical regulations (BS 7671), UK terminology

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Expo 54 / React Native 0.81.5 |
| Language | TypeScript 5.9 |
| AI | Google Gemini 2.5 Flash (native audio preview) via `@google/genai` |
| Auth & Database | Supabase (PostgreSQL + Auth + Realtime) |
| Payments | Stripe (invoice payments — Apple Pay, Google Pay, card) + Apple IAP (subscriptions) |
| Camera | `react-native-vision-camera` 4.7 |
| Audio | `react-native-live-audio-stream` + `expo-av` |
| Navigation | React Navigation 7 (bottom tabs + native stack) |
| Analytics | PostHog (`posthog-react-native`) |
| Notifications | `expo-notifications` |
| Image Picking | `expo-image-picker` |

---

## Project Structure

```
sitepilot-mobile/
├── App.tsx                          # Root: navigation setup, auth flow, DevScreenContext
├── index.ts                         # Entry point
├── app.json                         # Expo config (permissions, plugins, EAS, deep link scheme)
├── .env                             # API keys (Gemini, Supabase, Stripe)
├── supabase/
│   ├── migrations/
│   │   ├── 001_initial_schema.sql   # Full DB schema with RLS policies
│   │   └── 002_extended_schema.sql  # Extended ai_training, ai_learning, quote_feedback
│   └── functions/
│       ├── capture-payment/         # Stripe payment capture + tiered commission
│       ├── create-payment-intent/   # Stripe payment intent for invoice payments
│       └── send-push-notification/  # Expo Push API wrapper
└── src/
    ├── types/
    │   ├── job.ts                   # Job, ConversationMessage
    │   ├── quote.ts                 # Quote, LineItem
    │   ├── detection.ts             # EquipmentHighlight
    │   └── eicr.ts                  # EICR report, sections, observations
    ├── contexts/
    │   ├── AuthContext.tsx           # Auth state, user profile, AI training data
    │   └── GuestContext.tsx          # Customer guest flow, electrician loading by slug
    ├── constants/
    │   ├── colors.ts                # Design tokens: navy (#1B2D4F), amber (#F59E0B), slate
    │   ├── theme.ts                 # Composed theme object (colours + spacing + radii)
    │   ├── typography.ts            # Font sizes, weights, line heights
    │   ├── spacing.ts               # Spacing scale
    │   ├── radii.ts                 # Border radius tokens
    │   ├── shadows.ts               # Shadow presets
    │   └── navigation.ts            # Screen name constants
    ├── components/
    │   ├── ErrorBoundary.tsx        # Top-level React error boundary
    │   └── ui/                      # Shared design-system components
    │       ├── index.ts             # Barrel export
    │       ├── Button.tsx
    │       ├── Card.tsx
    │       ├── AppTextInput.tsx
    │       ├── Badge.tsx
    │       ├── Divider.tsx
    │       ├── EmptyState.tsx
    │       ├── ListRow.tsx
    │       ├── ScreenContainer.tsx
    │       ├── ScreenHeader.tsx
    │       ├── SectionHeader.tsx
    │       ├── SettingsGroup.tsx
    │       ├── SettingsRow.tsx
    │       ├── ShimmerText.tsx
    │       ├── SocialAuthButtons.tsx
    │       ├── StatusPill.tsx
    │       ├── TabFilter.tsx
    │       └── VoiceBars.tsx
    ├── screens/
    │   ├── — Auth —
    │   ├── LoginScreen.tsx
    │   ├── SignUpScreen.tsx
    │   ├── CompleteProfileScreen.tsx # Post-signup profile completion
    │   ├── OnboardingScreen.tsx      # First-run onboarding for new electricians
    │   ├── — Electrician (main app) —
    │   ├── NewQuoteScreen.tsx        # Hub: choose Live or Manual
    │   ├── LiveSessionScreen.tsx     # Camera + AI voice session
    │   ├── ManualQuoteScreen.tsx     # Photo upload + text form
    │   ├── QuoteReviewScreen.tsx     # Quote breakdown + payment
    │   ├── JobsListScreen.tsx        # All past quotes/jobs
    │   ├── JobDetailScreen.tsx       # Single job: fund release, commission breakdown
    │   ├── TrainAIScreen.tsx         # Electrician AI training (pricing, rules, services)
    │   ├── FeedbackScreen.tsx        # Post-job customer survey (3 questions)
    │   ├── SupportScreen.tsx
    │   ├── SettingsScreen.tsx        # Profile, share link, logout
    │   ├── — Customer (guest flow) —
    │   ├── CustomerWelcomeScreen.tsx       # Landing after tapping electrician link
    │   ├── CustomerQuoteChoiceScreen.tsx   # Choose Live AI vs Manual
    │   ├── — EICR (Electrical Installation Condition Report) —
    │   ├── EICRListScreen.tsx        # All EICR reports for electrician
    │   ├── EICRSessionScreen.tsx     # Live AI-assisted EICR session
    │   ├── EICRSectionHubScreen.tsx  # EICR section navigator
    │   ├── EICRCameraScanScreen.tsx  # Camera scan for individual EICR items
    │   └── EICRReviewScreen.tsx      # Final EICR report review + PDF export
    ├── hooks/
    │   ├── useGeminiLive.ts          # Gemini WebSocket, tool calls, transcript
    │   ├── useCameraFrames.ts        # Captures frames every 2.5s → Gemini
    │   ├── useAudioSession.ts        # Mic input + AI audio output (PCM→WAV)
    │   ├── useElectricianContext.ts  # Dual-mode hook: electrician (auth) or guest slug lookup
    │   └── useEICRSession.ts         # EICR session state management
    └── lib/
        ├── supabase.ts              # Supabase client init
        ├── gemini-live-client.ts    # WebSocket wrapper for Gemini Live API
        ├── gemini-config.ts         # System prompts, tool declarations, pricing (820+ lines)
        ├── gemini-manual.ts         # Non-streaming quote generation
        ├── storage.ts               # Supabase job CRUD
        ├── utils.ts                 # Base64 helpers
        ├── deep-link.ts             # URL parser for quotepilot.com/<slug> deep links
        ├── learning.ts              # AI learning: equipment patterns, pricing history
        ├── feedback.ts              # Customer quote_feedback table writes
        ├── notifications.ts         # Push token registration + Expo Push API
        ├── stripe.ts                # Stripe client helpers
        ├── eicr-storage.ts          # Supabase EICR report CRUD
        └── eicr-pdf.ts              # EICR PDF generation + export
```

---

## Database Schema (Supabase)

| Table | Purpose |
|-------|---------|
| `electricians` | User profiles (business name, contact, slug, service area) |
| `ai_training` | Per-electrician AI config (hourly_rate, callout_fee, services, custom_instructions, services_offered, working_preferences, personality_settings) |
| `ai_learning` | **NEW** — Per-electrician learning data (equipment_patterns, pricing_history, common_jobs, quote_accuracy_score, total_completed_quotes) |
| `jobs` | Quotes + invoices (customer info, quote JSON, equipment, conversation, payment_status) |
| `push_tokens` | Expo push notification tokens |

**Payment statuses:** `unpaid` → `held` → `released` (or `refunded`)

**Row-Level Security:** Electricians can only access their own data. Anonymous users can create jobs (customer quote flow).

### `ai_training` table (extended for training UI):
- `hourly_rate` — numeric
- `callout_fee` — numeric
- `deposit_type` — text (legacy field, no longer used — deposits removed)
- `deposit_value` — numeric (legacy field, no longer used — deposits removed)
- `services` — JSONB array of {name, price_low, price_high, duration_hours}
- `custom_instructions` — text (free-form IF/THEN rules from electrician)
- `services_offered` — JSONB object of {service_category: boolean} toggles
- `service_area` — text
- `certifications` — JSONB array of strings
- `vat_registered` — boolean

### `ai_learning` table (feeds back into AI prompt):
- `electrician_id` — FK to electricians
- `equipment_patterns` — JSONB {equipment_type: {seen: N, confirmed: N, dismissed: N}}
- `pricing_history` — JSONB array of {job_type, quoted_low, quoted_high, feedback_accuracy}
- `common_jobs` — JSONB array of {job_type, count, avg_price, typical_duration}
- `total_completed_quotes` — integer
- `last_updated` — timestamptz

### `quote_feedback` table (feeds into analytics, NOT into AI prompt):
- `job_id` — FK to jobs
- `electrician_id` — FK to electricians
- `quote_accuracy_rating` — enum (very_accurate, somewhat_accurate, not_accurate)
- `ai_helpfulness_rating` — enum (yes, partially, no)
- `free_text_feedback` — text (optional)
- `created_at` — timestamptz

---

## Current Development Status

**Current version:** Build 23 on TestFlight / App Store Connect (bundle ID: `com.quotepilot.app`)
**App Store status:** REJECTED (v1.0, reviewed 31 March 2026) — see App Store Rejection Issues below

### What's built:
- Full navigation structure (auth flow + tab navigator + stack screens) — 36 screens
- Login and signup screens (Supabase auth — email, Apple, Google, Facebook)
- Live AI session screen with camera, voice bars, equipment highlighting
- Manual quote screen with photo picker and text input
- Quote review screen with line item breakdown
- Two-stage quoting (customer AI estimate → electrician official quote)
- Jobs list and job detail screens with invoice sending
- Gemini integration (WebSocket live session + manual quote generation)
- Comprehensive AI system prompts (1,660 lines) with UK electrical pricing
- Supabase client and job CRUD operations
- Database schema: 13 migrations with RLS policies
- Customer guest flow — GuestContext, customer screens, dual-mode hook
- Stripe invoice payment integration (Apple Pay, Google Pay, card)
- Train Your AI screen — pricing, services, rules
- AI learning feedback loop — equipment patterns, pricing history, common jobs fed into Gemini prompt
- Customer feedback survey — 3-question post-job survey
- Push notifications — token registration, alerts, deep link routing
- Deep linking — `quotepilot.com/<slug>` and `quotepilot://<slug>` URLs
- EICR/EIC/MEIWC certificate workflow with AI voice-fill and PDF generation
- Invoice PDF generation + email/SMS sending
- Subscription screen UI (but IAP not wired up — see below)

### App Store Rejection Issues (must fix before next submission):

**1. Guideline 5.1.2(i) — App Tracking Transparency**
- Privacy labels in App Store Connect say the app tracks users (Product Interaction, Crash Data, Performance Data, Other Diagnostic Data)
- But the app does NOT use AppTrackingTransparency framework to request permission
- **Fix:** Either update the privacy labels in App Store Connect to indicate we don't track (if true), OR implement ATT permission prompt if we do track. Most likely we just need to correct the privacy labels since we don't actually track users for advertising.

**2. Guideline 2.1(b) — In-App Purchase products not submitted**
- The app references subscription tiers but the IAP products haven't been created/submitted in App Store Connect
- **Fix:** Create the IAP subscription products in App Store Connect (Free/5, £14.99/25, £29.99/unlimited), add screenshots, and submit them for review alongside the binary.

**3. Guideline 5.1.1(v) — No account deletion option**
- The app supports account creation but has no way to delete an account
- **Fix:** Add account deletion flow in Settings. Must fully delete the account (not just deactivate). Can include a confirmation step but cannot require contacting support. Need to record a demo video for App Review showing the full flow.

### What's NOT done yet (priority order):
1. ~~Account deletion~~ DONE — `delete-account` edge function + Delete Account button in SettingsScreen
2. ~~App Tracking Transparency fix~~ DONE — Privacy labels updated in App Store Connect
3. ~~Apple IAP subscription products~~ DONE — Products created in App Store Connect + code wired with receipt validation
4. ~~Deposit/callout cleanup~~ DONE — All deposit, callout fee, and fund release references removed from code
5. ~~PostHog analytics~~ DONE — PostHogProvider wrapping app, autocapture enabled, custom event helpers in analytics.ts
6. ~~SPT-7 Invoice email fixes~~ DONE — HTML email body with blue payment button, payment section added to invoice PDF, both PDFs converted from flexbox to table layout for reliable print rendering, palette switched from orange accent to white/onyx/blue for invoices
7. **The Orb (voice AI button)** — Siri-like sphere accessible from anywhere, takes any action by voice
7. **Job detail enhancements** — Google Maps, potential parts, certification tabs
8. **Lead search** — Search/filter across all leads and jobs
9. **Quote counter/limits per subscription tier**

### Stripe setup:
- Stripe publishable key set in `.env` (`EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY`) ✅
- Stripe secret key set as Supabase Edge Function secret ✅
- Edge Functions deployed for payment processing ✅
- Apple Pay merchant ID (`merchant.com.quotepilot`) configured in app.json ✅

### Build & Upload Rules:
- **NEVER use EAS Build** or any third-party cloud build service
- **Always build locally** using Xcode
- **Upload directly to TestFlight/App Store Connect** using Xcode's Organizer or `xcrun altool`
- The process is: `npx expo prebuild --platform ios` → Open `ios/` in Xcode → Archive → Upload to App Store Connect
- No middleman. No Expo servers. Direct to Apple.

---

## AI System Prompt Philosophy

**Reference standard:** The system prompts in https://github.com/x1xhlol/system-prompts-and-models-of-ai-tools (Cursor, Lovable, Claude Code, etc.) contain thousands of lines of exhaustive instructions covering every edge case, conversation flow, error recovery, tool usage, and behavioural rule. **QuotePilot's Gemini system prompt must match this level of detail.**

The system prompt in `src/lib/gemini-config.ts` is now **1,660 lines** with all 12 sections implemented. It is dynamically built by `buildSystemInstruction()` and should be treated as a **living document** — the most important file in the codebase. It covers:

### What the system prompt MUST include:
1. **Identity & Role** - Who the AI is, who it represents, what it can/cannot do
2. **Conversation Flow** - Step-by-step structure with branching logic for different scenarios
3. **Camera & Vision Rules** - Exhaustive rules for what to do when the image is dark, blurry, moving, showing nothing relevant, showing non-electrical items, etc.
4. **Equipment Recognition Catalogue** - Comprehensive list of every UK electrical item the AI should recognise, with descriptions, common issues, and typical pricing
5. **Quoting Rules** - Detailed rules for pricing, ranges, caveats, line item formatting, minimum/maximum thresholds, when to recommend site visits
6. **Safety & Compliance** - BS 7671 references, Part P notifications, EICR recommendations, emergency procedures, specific dangerous scenarios
7. **Communication Style** - British English rules, tone, pacing, sentence length, how to handle frustrated/confused/off-topic customers
8. **Error Recovery** - What to do when the camera fails, audio drops, customer is silent, AI is uncertain, connection is lost
9. **Edge Cases** - Customer asks for non-electrical work, customer asks about pricing for other trades, customer tries to negotiate, customer asks the AI to do something it shouldn't
10. **Tool Call Rules** - Exactly when to call `generate_electrical_quote` vs `highlight_equipment`, what parameters are required vs optional, when NOT to call them
11. **Electrician-Specific Overrides** - How custom rules from the electrician's training data override defaults (IF X THEN Y rules, custom pricing, service restrictions)
12. **Learning Context** - How to incorporate insights from past quotes (equipment patterns, pricing accuracy, common job types for this electrician)

### Prompt architecture:
- The system prompt is **dynamically built** by `buildSystemInstruction()` in `gemini-config.ts`
- It injects the electrician's business name, pricing, custom rules, and (future) learning data
- Static sections live as string constants; dynamic sections are built from the `ElectricianTraining` type and (future) `AILearningData` type
- The prompt should be **modular** — broken into clearly labelled sections so it's easy to maintain and extend

---

## Voice-First Architecture (The Orb)

QuotePilot's differentiator is that the **entire business cycle runs through voice conversation**. The cognitive load of typing, navigating forms, and managing paperwork is eliminated. The electrician talks, the AI does.

### The Orb — Primary Interface (NOW BUILDING)

A **Siri-like animated sphere button** accessible from anywhere in the app. Tap it to activate voice mode — the AI can take any action on the electrician's behalf. The orb is a pulsing, breathing circle that responds to voice input. It is the electrician's AI assistant, always ready.

The orb is context-aware. It understands what the electrician needs based on what they say:
- Mentions a new job or customer problem → **Quoting mode**
- Mentions test results, Ze, Zs, insulation resistance → **Certification mode**
- Mentions sending, invoicing, charging → **Invoicing mode**
- Mentions reminding, chasing, contacting → **Customer action mode**

### Voice Session Modes

The AI operates in distinct modes, each with its own Gemini system prompt and tool declarations:

1. **Quote Session** (exists today) — Customer or electrician describes work, AI generates quote with line items, materials, and pricing. Camera can be used for visual assessment.

2. **Certificate Session** (building) — Electrician dictates test results and observations. AI knows the exact structure of EICR/EIC/MEIWC forms and asks for missing fields. Produces official NAPIT/NICEIC PDF.
   - For small jobs (socket install, light fitting): AI fills MEIWC from a brief voice description
   - For medium jobs (consumer unit swap, rewire): AI fills EIC with full test results dictated by voice
   - For inspections (periodic, landlord, commercial): AI fills EICR section by section, circuit by circuit
   - Commercial jobs (retail, offices): handles multiple distribution boards, hundreds of circuits, three-phase

3. **Invoice Session** (planned) — Electrician says who to invoice, how much, for what. AI generates invoice and sends via email/SMS with Stripe payment link.

4. **Action Session** (planned) — Electrician tells AI to take actions: remind customer, chase payment, send job update, schedule follow-up.

### How voice flows into documents

The key principle: **the electrician describes reality, the AI produces documents.**

- "Consumer unit swap, 12-way with SPD, Mrs Patel, 14 Elm Road" → Quote with line items + Materials list with supplier links
- "Ze 0.35, Zs ring final 1.2, insulation 200 meg plus, RCD 18ms, all satisfactory" → MEIWC certificate auto-filled
- "Send her the invoice for eight fifty plus VAT" → Invoice emailed with payment link
- "Job done, mark it complete" → Job status updated, customer notified

### Official Certificate Templates

Certificates MUST use official NAPIT or NICEIC templates — not generic HTML. The approach:
- Store blank official PDF templates in `assets/certificates/` (NAPIT and NICEIC versions for each cert type)
- Use `pdf-lib` to overlay electrician's data at exact field coordinates
- Electrician selects their certification body (NAPIT/NICEIC) in their profile
- AI maps dictated test results to the correct fields on the official form
- Supported cert types: EICR, EIC, MEIWC (expandable to more)

---

## AI Learning System (Continuous Improvement)

The AI must get smarter over time. The goal is to see the **overall performance of the AI for each electrician** — pricing accuracy, customer satisfaction, and pattern recognition.

### Two data sources:

#### 1. Automatic Data (from completed quotes)
- Track equipment confirmed vs dismissed by customers during sessions
- Track pricing ranges quoted vs job outcomes
- Track common job types per electrician
- This data feeds back into the system prompt to improve future sessions

#### 2. Customer Feedback (post-job survey)
After the customer confirms "Job Completed", prompt them with quick questions:
- **"How accurate was the quote?"** — (e.g. Very accurate / Somewhat accurate / Not accurate)
- **"Was the AI able to assist you today?"** — (Yes / Partially / No)
- Optional free-text: "Anything we could improve?"

This feedback feeds into a **separate analytics system** (not the AI prompt) so we can monitor what's actually happening — where the AI is strong, where it's failing, and per-electrician performance trends.

### Database requirements:

#### `ai_learning` table (feeds back into AI prompt):
- `electrician_id` — FK to electricians
- `equipment_patterns` — JSONB {equipment_type: {seen: N, confirmed: N, dismissed: N}}
- `pricing_history` — JSONB array of {job_type, quoted_low, quoted_high, feedback_accuracy}
- `common_jobs` — JSONB array of {job_type, count, avg_price, typical_duration}
- `total_completed_quotes` — integer
- `last_updated` — timestamptz

#### `quote_feedback` table (feeds into analytics dashboard):
- `job_id` — FK to jobs
- `electrician_id` — FK to electricians
- `quote_accuracy_rating` — enum (very_accurate, somewhat_accurate, not_accurate)
- `ai_helpfulness_rating` — enum (yes, partially, no)
- `free_text_feedback` — text (optional)
- `created_at` — timestamptz

### How learning data flows into the prompt:
- `buildSystemInstruction()` accepts an optional `AILearningData` parameter
- When available, inject a `LEARNING CONTEXT` section into the prompt:
  - "Based on 47 completed quotes, this electrician's most common jobs are: consumer unit replacements (38%), socket installations (25%), rewires (12%)..."
  - "Equipment recognition confidence: Consumer units (98%), light fittings (92%), junction boxes (76%)..."
  - "Pricing accuracy: Quotes for consumer unit replacements have been rated 'very accurate' in 35/38 cases"

### How feedback data is used:
- Customer feedback does NOT go into the AI prompt — it goes into an analytics tool
- This lets us (QuotePilot) monitor AI performance across all electricians
- Identify electricians where the AI is underperforming and investigate why
- Spot systemic issues (e.g. "AI consistently underquotes consumer unit replacements")

---

## Electrician AI Training (Custom Rules)

Electricians must be able to "teach" the AI how their specific business works. This goes beyond basic pricing — they should be able to set conditional rules, preferences, restrictions, and personality adjustments.

### Training UI Location:
A dedicated **"Train Your AI" screen** accessible from Settings or as a prominent tab. This is NOT a hidden settings page — it's a key feature of the product.

### Design principle: Only expose what's absolutely necessary.
Don't overwhelm electricians with options. Every setting must directly affect quote quality or business accuracy. If the AI can figure it out without the electrician configuring it, don't add a setting for it.

### What electricians can configure:

#### 1. Pricing
- **Hourly rate** — base rate for labour
- **Callout fee** — fixed fee for attending site
- **Service-specific pricing** — custom prices for specific job types (overrides defaults)
- **VAT registered?** — whether to include VAT in quotes

#### 2. Conditional Rules (IF X THEN Y)
The electrician should be able to add plain-English rules that the AI follows. Examples:
- "If the job is in London, add 20% to all prices"
- "If the customer mentions it's a rental property, always recommend a full EICR"
- "If it's an emergency, my callout fee is £150 instead of £75"
- "Never quote for commercial work — tell them I only do domestic"
- "If they need a consumer unit replacement, always include testing and certification in the quote"
- "If the property was built before 1970, recommend a full rewire assessment"

**Implementation:** These rules are stored as free-text in the `custom_instructions` field of `ai_training` table. They get injected into the system prompt under a `BUSINESS-SPECIFIC RULES` section. The AI must follow these rules as if they were hard requirements, not suggestions.

**UI:** A list of rules with an "Add Rule" button. Each rule is a text input. Electricians can add, edit, and delete rules. Show examples to guide them.

#### 3. Services Offered / Not Offered
- Toggle list of service categories: "I do / I don't do" for each
- E.g. "EV Chargers: Yes", "Commercial: No", "Solar: No", "Smart Home: Yes"
- When a customer asks about a service the electrician doesn't offer, the AI should politely decline and suggest they find a specialist

#### 4. Service Area & Certifications
- **Service area** — "I only cover within 20 miles of Bristol"
- **Certifications held** — so the AI can confidently say "Yes, [electrician] is Part P certified" etc.

> **Deliberately excluded from V1:** Personality sliders (tone, upsell level, detail level), working hours, materials markup, minimum job charge. These add complexity without clear value for MVP. The AI defaults to a professional, helpful tone. Can be added later if electricians request them.

### How training data flows into the prompt:
All of this feeds into `buildSystemInstruction()`:
- Pricing rules → `PRICING` section
- Conditional rules → `BUSINESS-SPECIFIC RULES` section
- Services → `SERVICES OFFERED` section
- Service area + certifications → `WORKING PREFERENCES` section

---

## Coding Conventions

- TypeScript strict mode
- Functional components with hooks
- Styles defined inline or with `StyleSheet.create` at bottom of file
- Colors from `src/constants/colors.ts`
- Types in `src/types/`
- Business logic in `src/lib/`
- State management via React Context (`AuthContext`)
- Navigation params typed inline

---

## Environment Variables Needed

```
EXPO_PUBLIC_GEMINI_API_KEY=<Google Gemini API key>
EXPO_PUBLIC_SUPABASE_URL=<Supabase project URL>
EXPO_PUBLIC_SUPABASE_ANON_KEY=<Supabase anon/public key>
STRIPE_SECRET_KEY=<Stripe secret key (server-side only)>
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=<Stripe publishable key>
```

---

## Related Projects

- **Marketing Website**: `~/sitepilot/` — Next.js landing page at https://sitepilot-prjt.vercel.app (separate repo)
