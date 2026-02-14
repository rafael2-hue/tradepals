# QuotePilot - Mobile App

> **Read this document fully before making any changes.** This is the source of truth for what QuotePilot is, how it works, and what we're building.

## What is QuotePilot?

QuotePilot is an AI-powered quoting platform for UK electricians. **The customer (lead) uses the app to get an instant quote** by having a live video + voice conversation with an AI assistant powered by Google Gemini. If they're happy with the quote, they pay a deposit. The electrician gets notified, does the work, and the customer confirms completion to release the funds.

**This is NOT a tool the electrician uses to create quotes.** The AI creates the quote for the customer autonomously, using the electrician's pricing rules and the visual/audio information from the session.

---

## Vision

An AI assistant that helps **leads/customers** quote electrical jobs instantly using Gemini's live AI video + voice chat. If the customer wants to proceed after reviewing the quote, they put down a deposit that is held by QuotePilot and released when the customer confirms the job is completed.

---

## Two User Types

### 1. Customer (Lead) — Guest flow, no account required
- Taps the electrician's unique link (e.g. `quotepilot.com/dave-sparks`)
- Opens the QuotePilot app as a **guest** — no signup, no login
- Opens a live AI video + voice session about their electrical issue
- OR submits a manual quote (photos + text description) as a fallback
- Reviews the generated quote
- Pays a deposit to book the job (deposit amount is set by the electrician via AI Training)
- Confirms job completion to release funds to the electrician

### 2. Electrician
- Signs up via the app (business name, contact info, email, password)
- Gets a unique branded link/slug to share with customers
- **Trains their AI** — sets pricing, deposit amount, conditional rules, services offered (see AI Training section)
- Receives **push notifications** when a new quote is generated or a deposit is paid
- Views job history and earnings (basic for MVP)
- **Job completion reminders** — if a customer hasn't confirmed completion, the electrician gets notified and can "remind" the customer or contact them directly (call/email) for unique cases

---

## Core User Flow (MVP)

```
Customer taps electrician's link
  → Opens QuotePilot app
    → Chooses: Live AI Session OR Manual Quote
      → LIVE: Points camera at electrical work, speaks with AI
      → MANUAL: Uploads photos, describes work in text
        → AI generates a detailed quote (line items, labour, materials, total)
          → Customer reviews quote
            → Customer pays deposit (amount set by electrician via AI Training)
              → QuotePilot holds the funds (Stripe)
                → Electrician is notified, does the work
                  → Customer confirms "Job Completed"
                    → QuotePilot deducts commission (scales with job size)
                      → Remaining funds released to electrician
                  → OR: Customer doesn't confirm?
                    → Automation notifies electrician
                    → Electrician can "Remind" customer
                    → For unique cases: electrician can call/email customer directly
```

---

## MVP Feature Scope

### In MVP (build these):
- **Live AI Quote Session** - Camera + voice chat with Gemini 2.5 Flash, real-time equipment detection
- **Manual Quote** - Photo upload + text description, AI generates quote
- **Quote Review** - Detailed breakdown (line items, labour, materials, VAT, total)
- **Deposit Payment** - Stripe integration, customer pays deposit to hold
- **Fund Release** - Customer confirms job completion, funds released
- **Electrician Signup/Login** - Supabase auth, profile with slug
- **AI Training/Pricing** - Electrician sets hourly rate, callout fee, custom instructions
- **Electrician AI Training Screen** - Dedicated UI where electricians teach the AI their business rules (see AI Training section below)
- **AI Learning from Quotes** - The AI improves over time by learning from completed quotes (see AI Learning section below)
- **Push Notifications** - Notify electrician of new quotes and deposits
- **Job History** - List of all quotes/jobs with status

### NOT in MVP (future features):
- AI Receptionist (handling calls, WhatsApp, SMS)
- Smart Scheduling / Calendar
- Invoicing system
- Compliance Certificates (EIC, MEIWC, EICR)
- CRM & Service Reminders
- Parts & Materials supplier pricing
- Regulation Assistant
- Business Intelligence / Analytics dashboard
- Directory / Marketplace (customers finding electricians)
- Multi-trade support (plumbers, gas engineers, HVAC)
- Finance tool integration (Xero/QuickBooks) — deferred to post-MVP

---

## Revenue Model

- **Monthly subscription** from electricians (pricing TBD — price accordingly for UK sole-trader electricians)
- **Commission on fund release** — QuotePilot takes a small fee before releasing funds to the electrician. The commission scales with job size (larger jobs = larger commission). This is deducted automatically when the customer confirms "Job Completed" and funds are released.

> **Note:** The Pricing.tsx component on the marketing site shows 4 tiers (Solo £39, Team £29/user, Business £24/user, Enterprise custom) but these are aspirational/future — they include features far beyond MVP. The actual MVP pricing should be set appropriately for the features we're shipping.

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
| Payments | Stripe (deposit holds, fund release) |
| Camera | `react-native-vision-camera` 4.7 |
| Audio | `react-native-live-audio-stream` + `expo-av` |
| Navigation | React Navigation 7 (bottom tabs + native stack) |
| Notifications | `expo-notifications` |
| Image Picking | `expo-image-picker` |

---

## Project Structure

```
sitepilot-mobile/
├── App.tsx                          # Root: navigation setup, auth flow
├── index.ts                         # Entry point
├── app.json                         # Expo config (permissions, plugins, EAS)
├── .env                             # EXPO_PUBLIC_GEMINI_API_KEY (needs Supabase keys too)
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql   # Full DB schema with RLS policies
└── src/
    ├── types/
    │   ├── job.ts                   # Job, ConversationMessage
    │   ├── quote.ts                 # Quote, LineItem
    │   └── detection.ts             # EquipmentHighlight
    ├── contexts/
    │   └── AuthContext.tsx           # Auth state, user profile, AI training data
    ├── constants/
    │   └── colors.ts                # Design tokens (teal/blue accent)
    ├── screens/
    │   ├── LoginScreen.tsx
    │   ├── SignUpScreen.tsx
    │   ├── NewQuoteScreen.tsx       # Hub: choose Live or Manual
    │   ├── LiveSessionScreen.tsx    # Camera + AI voice session
    │   ├── ManualQuoteScreen.tsx    # Photo upload + text form
    │   ├── QuoteReviewScreen.tsx    # Quote breakdown + deposit payment
    │   ├── JobsListScreen.tsx       # All past quotes/jobs
    │   ├── JobDetailScreen.tsx      # Single job detail
    │   ├── SupportScreen.tsx
    │   └── SettingsScreen.tsx
    ├── hooks/
    │   ├── useGeminiLive.ts         # Gemini WebSocket, tool calls, transcript
    │   ├── useCameraFrames.ts       # Captures frames every 2.5s → Gemini
    │   └── useAudioSession.ts       # Mic input + AI audio output (PCM→WAV)
    └── lib/
        ├── supabase.ts              # Supabase client init
        ├── gemini-live-client.ts    # WebSocket wrapper for Gemini Live API
        ├── gemini-config.ts         # System prompts, tool declarations, pricing
        ├── gemini-manual.ts         # Non-streaming quote generation
        ├── storage.ts               # Supabase job CRUD
        ├── utils.ts                 # Base64 helpers
        └── coco-labels.ts           # Object detection labels (unused)
```

---

## Database Schema (Supabase)

| Table | Purpose |
|-------|---------|
| `electricians` | User profiles (business name, contact, slug, service area) |
| `ai_training` | Per-electrician AI config (hourly_rate, callout_fee, services, custom_instructions, services_offered, working_preferences, personality_settings) |
| `ai_learning` | **NEW** — Per-electrician learning data (equipment_patterns, pricing_history, common_jobs, quote_accuracy_score, total_completed_quotes) |
| `jobs` | Quotes + deposits (customer info, quote JSON, equipment, conversation, payment_status) |
| `push_tokens` | Expo push notification tokens |

**Payment statuses:** `unpaid` → `held` → `released` (or `refunded`)

**Row-Level Security:** Electricians can only access their own data. Anonymous users can create jobs (customer quote flow).

### `ai_training` table (extended for training UI):
- `hourly_rate` — numeric
- `callout_fee` — numeric
- `deposit_type` — text ('fixed' or 'percentage')
- `deposit_value` — numeric (e.g. 100 for £100, or 50 for 50%)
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

### What's built:
- Full navigation structure (auth flow + tab navigator + stack screens)
- Login and signup screens (Supabase auth)
- Live AI session screen with camera, voice bars, equipment highlighting
- Manual quote screen with photo picker and text input
- Quote review screen with line item breakdown
- Jobs list and job detail screens
- Gemini integration (WebSocket live session + manual quote generation)
- Comprehensive AI system prompts with UK electrical pricing
- Supabase client and job CRUD operations
- Database migration with RLS policies

### What's NOT done yet:
1. **Supabase credentials missing** - `.env` needs `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`
2. **Stripe integration** - `QuoteReviewScreen.tsx` has `TODO: Replace with real Stripe PaymentIntent`
3. **Fund release flow** - No "Job Completed" button/flow for customers to release deposits. Needs commission deduction before release. Needs reminder automation when customer doesn't confirm.
4. **Customer vs Electrician flow** - App currently assumes electrician login; needs **guest flow** (no account) for customers arriving via electrician link
5. **Electrician's unique link/slug** - Slug exists in DB but no deep linking or sharing implemented
6. **Push notifications** - DB table exists, no client implementation
7. **Settings screens incomplete** - "Your Details" and "Saved Addresses" are empty
8. **Finance tool integration (NOT V1)** - Xero/QuickBooks integration deferred to post-MVP
9. **AI Training UI** - No "Train Your AI" screen for electricians to set custom rules, conditional logic, services, preferences
10. **AI Learning System** - No feedback loop from completed quotes; no `ai_learning` table; learning data not injected into prompts
11. **Customer Feedback Survey** - No post-completion feedback flow ("How accurate was the quote?", "Was the AI helpful?"); no `quote_feedback` table
12. **System prompt expansion** - Current prompt (~270 lines) needs to be expanded to thousands of lines covering all edge cases (see AI System Prompt Philosophy section)
13. **Git** - Source code is untracked, needs proper commit

### Priority order for remaining work:
1. Set up Supabase project and add credentials
2. Implement the customer guest flow (electrician link → quote → deposit, no account needed)
3. Integrate Stripe for deposit holds (deposit amount from electrician's training config)
4. Build the fund release mechanism (commission deduction + completion reminders for electricians)
5. Build the "Train Your AI" screen for electricians (pricing, deposit, rules, services, service area, certifications)
6. Expand the Gemini system prompt to production quality (thousands of lines, every edge case)
7. Build the AI learning feedback loop (track quote outcomes, equipment accuracy, pricing accuracy)
8. Build customer post-job feedback survey ("How accurate was the quote?", "Was the AI helpful?") + analytics table
9. Add push notifications
10. Implement deep linking for electrician slugs
11. Commit all code properly

---

## AI System Prompt Philosophy

**Reference standard:** The system prompts in https://github.com/x1xhlol/system-prompts-and-models-of-ai-tools (Cursor, Lovable, Claude Code, etc.) contain thousands of lines of exhaustive instructions covering every edge case, conversation flow, error recovery, tool usage, and behavioural rule. **QuotePilot's Gemini system prompt must match this level of detail.**

The current prompt in `src/lib/gemini-config.ts` (~270 lines) is a solid foundation but needs to be expanded significantly. The system prompt should be treated as a **living document** — the most important file in the codebase — and should cover:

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

#### 1. Pricing & Deposit
- **Hourly rate** — base rate for labour
- **Callout fee** — fixed fee for attending site
- **Deposit amount** — how much the customer pays upfront (fixed amount OR percentage of quote). This is what the AI tells the customer to pay when presenting the quote.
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
- Pricing + deposit rules → `PRICING` section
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
