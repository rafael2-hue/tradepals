# QuotePilot Full System Architecture — Diagram Prompt

Paste everything below this line into your diagramming tool:

---

Create an extremely detailed system architecture diagram titled "QuotePilot — Full Platform Architecture" with a dark background, neon-colored section borders, and clear labeled arrows between every component. This diagram should show the CURRENT mobile app in detail AND the FUTURE multi-device, multi-industry platform it scales into.

---

## SECTION 1: CLIENT DEVICES (top of diagram, wide horizontal container)

### 1A: CURRENT DEVICES (highlighted with a bright green "LIVE" badge)

**iPhone App (React Native / Expo)**
- Full camera + video streaming
- Full microphone + speaker
- ARKit equipment overlays
- Haptic feedback
- GPS location
- Push notifications via Expo
- Stripe payment sheet
- Native Apple Sign In
- This is the primary app today

**Android App (React Native / Expo)**
- Same codebase as iPhone
- Full camera + video streaming
- Full microphone + speaker
- ARCore equipment overlays
- GPS location
- Push notifications via Expo
- Stripe payment sheet
- Google OAuth sign in

### 1B: FUTURE DEVICES (each with a dimmed "PLANNED" badge)

**iPad App (React Native / Expo — same codebase, adaptive layout)**
- Split-view UI: camera on left, form on right
- Ideal for tradespeople filling EICR/compliance forms on-site
- Larger screen for reviewing quotes and job details
- Apple Pencil support for signing compliance certificates
- Same camera/mic/GPS capabilities as iPhone

**Web App (Next.js / React)**
- Customer-facing: enter slug, describe problem, upload photos, get quote
- No camera streaming (upload only)
- No voice (text-only manual quotes)
- Stripe checkout for deposits
- Responsive: works on desktop and mobile browsers
- Entry point for customers who don't want to download the app

**Admin Dashboard (Next.js / React)**
- For QuotePilot internal team and licensed enterprise customers
- View all tradespeople, jobs, revenue, commission tracking
- Manage industry modules (add/edit knowledge bases)
- Licensing management: assign licenses, view usage
- Analytics: AI accuracy, quote-to-job conversion, customer satisfaction
- No camera, no voice, no payments — pure data and management

**Apple Watch (watchOS / Swift — native, NOT React Native)**
- Voice-only interaction: "Hey, I need a quote for a leaking pipe"
- Siri integration for hands-free activation
- Haptic tap alerts for new jobs, deposits, reminders
- Quick reply to customer reminders
- GPS for job location tracking
- No camera (too small), no video
- Syncs with iPhone app via WatchConnectivity
- Tradesperson use case: get notified of new jobs, quick-respond while on site

**Android Watch (Wear OS / Kotlin — native)**
- Same as Apple Watch: voice-only quotes
- Vibration alerts for new jobs
- Quick reply actions
- GPS tracking
- Syncs with Android phone app
- No camera, no video

**Meta Glasses (Android SDK — native)**
- First-person camera: tradesperson wears glasses, AI sees what they see
- Hands-free operation while working
- HUD overlay: equipment labels, measurements, warnings appear in field of view
- Voice commands: "Scan this consumer unit" → AI identifies and logs
- Microphone for voice interaction with AI
- GPS for location
- Use case: tradesperson doing inspection, both hands on tools, AI assists via glasses
- Use case: customer wears glasses, walks through property, AI scans everything

**Apple Vision Pro (visionOS / Swift — native)**
- Spatial scanning: walk through a room, AI builds 3D model of all electrical/plumbing/gas installations
- AR overlays: highlight every piece of equipment in the room with labels, condition ratings, estimated costs
- Hand tracking: point at equipment to select it, pinch to confirm
- Voice interaction with AI assistant
- Split view: 3D scan on one side, quote/form on the other
- Use case: premium property inspection — scan entire house in one walkthrough
- Use case: remote inspection — stream spatial view to remote expert
- Use case: training — new tradespeople learn to identify equipment in AR

**Meta Quest (Android SDK — native)**
- Similar spatial capabilities to Vision Pro
- Controller-based interaction (less natural than hand tracking)
- Use case: training simulations for new tradespeople
- Use case: remote property inspection via VR walkthrough
- Less portable than glasses — more for office/training use

---

All devices connect DOWN into a shared DEVICE SDK LAYER.

## SECTION 2: DEVICE SDK LAYER (horizontal bar below devices)

This is a shared abstraction layer. Each device implements these interfaces differently but the service layer doesn't care which device is calling.

**Camera Abstraction**
- iPhone/Android: real-time video stream (frames every 2.5s to Gemini)
- iPad: same as phone but higher resolution
- Meta Glasses: first-person continuous video stream
- Apple Vision Pro: spatial depth scan + video
- Meta Quest: spatial scan
- Apple Watch / Android Watch: NO CAMERA — skips this module
- Web: photo upload only (no streaming)
- Output: standardized image/video frames sent to AI Engine

**Audio Abstraction**
- iPhone/Android/iPad: PCM audio stream to/from Gemini Live API
- Apple Watch / Android Watch: voice input via built-in mic, audio output via speaker/BT
- Meta Glasses: ambient mic + bone conduction speaker
- Apple Vision Pro: spatial audio input/output
- Web: NO AUDIO — text only
- Output: standardized audio stream sent to AI Engine

**Haptics + Alerts Abstraction**
- iPhone/Android: push notifications + vibration
- iPad: push notifications
- Apple Watch: haptic taps (distinct patterns for new job, deposit, reminder)
- Android Watch: vibration patterns
- Meta Glasses: audio chime + HUD flash
- Apple Vision Pro: spatial audio ping + visual highlight
- Web: browser notifications
- Dashboard: email alerts

**Location Services**
- All mobile devices + wearables: GPS
- Web: IP-based geolocation (approximate)
- Dashboard: N/A
- Used for: service area matching, dispatch routing, job location tracking

**AR Overlay Abstraction**
- iPhone: ARKit — 2D bounding boxes on camera feed
- Android: ARCore — 2D bounding boxes on camera feed
- iPad: ARKit — same as iPhone
- Meta Glasses: HUD overlay in field of view
- Apple Vision Pro: full spatial 3D overlays anchored to real objects
- Others: N/A
- Used for: equipment highlighting, measurement display, safety warnings

---

Device SDK Layer connects DOWN to API GATEWAY.

## SECTION 3: API GATEWAY (below SDK layer)

**REST API Gateway**
- Authentication: validates JWT tokens from Supabase GoTrue
- Rate limiting: per-device, per-user, per-endpoint
- Request routing: directs to correct service based on endpoint
- API versioning: /v1/, /v2/ — old devices keep working
- Logging: every request logged for analytics
- CORS handling for web clients
- Currently: Supabase handles this directly (no separate gateway)
- Future: dedicated gateway (Kong / AWS API Gateway / custom)

**WebSocket Gateway**
- Manages persistent connections for live AI sessions
- Routes audio/video streams to Gemini Live API
- Routes transcription streams to Deepgram
- Handles reconnection logic
- Supports multiple concurrent sessions per user
- Currently: direct WebSocket from app to Gemini
- Future: gateway manages connection pooling and failover

---

API Gateway connects DOWN to SERVICE LAYER.

## SECTION 4: SERVICE LAYER (large center container)

### 4A: AI ENGINE (blue border)

**Gemini Live API (Google)**
- Bidirectional WebSocket: sends video frames + PCM audio, receives AI audio + tool calls
- Used for: Live quote sessions (camera + voice), EICR live sessions
- Receives frames from useCameraFrames hook (every 2.5 seconds)
- Receives PCM audio from useAudioSession hook
- Sends back: AI voice audio, equipment highlights (tool calls), quote generation (tool call)
- Connected FROM: WebSocket Gateway
- Connected TO: Prompt Engine (receives system instruction)

**Gemini REST API (Google)**
- Stateless request/response: sends photos + text, receives structured JSON
- Used for: Manual quotes (photos + description → quote JSON)
- Used for: EICR camera scan (photo of equipment → extracted field values)
- Used for: Voice quotes (transcript text → quote JSON)
- Connected FROM: REST API Gateway
- Connected TO: Prompt Engine (receives system instruction)

**Deepgram**
- WebSocket streaming: sends raw audio, receives real-time transcript
- Used for: Voice Quote screen (customer describes work by speaking)
- Used for: EICR Voice Capture (tradesperson dictates certificate fields)
- Used for: EICR Voice Fill (real-time field-by-field dictation)
- Connected FROM: WebSocket Gateway
- Connected TO: useVoiceCapture hook, useVoiceFill hook

**Prompt Engine**
- Dynamically builds system instructions for every AI session
- Injects: tradesperson's business name, pricing, custom rules, services offered
- Injects: AI learning data (equipment patterns, pricing history, common jobs)
- Injects: industry-specific knowledge base (regulations, pricing, equipment catalog)
- Injects: device context (e.g. "user is on Apple Watch, voice-only, no camera available")
- Function: buildSystemInstruction(training, learning, industry, deviceType) → string
- Connected FROM: Gemini Live API, Gemini REST API
- Connected TO: Knowledge Bases, Industry Modules

**Knowledge Bases**
- Per-industry structured data loaded by Prompt Engine
- Electrical: BS 7671 regulations, Part P rules, UK electrical pricing (labour + materials), equipment catalog (consumer units, RCDs, switches, sockets, etc.)
- Plumbing: Water regulations, common fixtures, pipe materials, pricing
- Gas: Gas Safe regulations, boiler types, CP12 requirements, pricing
- Each knowledge base is a JSON/text file that gets injected into the system prompt
- Connected FROM: Prompt Engine
- Connected TO: Industry Modules

### 4B: CORE SERVICES (green border)

**Auth Service (Supabase GoTrue)**
- Email + password sign up / sign in
- Apple OAuth (native Sign in with Apple)
- Google OAuth (via WebBrowser redirect)
- JWT token management
- Session persistence across app restarts
- Connected TO: Apple Auth (external), Google Auth (external)
- Connected TO: User Service (creates profile after auth)

**User Service**
- Manages: electricians table (profile, slug, business name, contact info)
- Manages: ai_training table (pricing, deposit, services, custom rules, certifications)
- Manages: ai_learning table (equipment patterns, pricing history, common jobs)
- Slug generation: business name → URL-safe slug (e.g. "dave-sparks")
- Guest lookup: anonymous users can look up tradesperson by slug (public, no auth)
- Profile completion flow: OAuth users → CompleteProfileScreen → creates profile
- Connected TO: Primary Database

**Job Service**
- Manages: jobs table (quotes, equipment, conversation, payment status)
- Create job: saves after quote generation (works for both authenticated and guest users via RPC)
- Update payment status: unpaid → captured → released
- Mark complete: sets payment_status='released' + completed_at timestamp
- Delete job: soft delete with RLS enforcement
- Load jobs: filtered by electrician_id, ordered by created_at
- Triggers AI learning update on job completion
- Connected TO: Primary Database, AI Learning (on completion)

**Payment Service**
- Create Payment Intent: calls Stripe API, charges immediately, calculates commission
- Commission calculation: tiered rates (10% under £200, 8% £200-500, 6% £500-1000, 5% over £1000)
- Stores commission amount and rate on job record
- Legacy: Capture Payment function (for old held deposits)
- Revenue share tracking: per-job commission logged
- Connected TO: Stripe (external), Job Service, Revenue Tracking
- Implemented as: Supabase Edge Functions (create-payment-intent, capture-payment)

**Notification Service**
- Push notifications: registers Expo push tokens per device
- Sends via: Supabase Edge Function → Expo Push API
- Triggers: new quote generated, deposit paid, job completed
- Future: SMS via Twilio, Email via SendGrid, WhatsApp via Twilio
- Future: watch haptic notifications, glasses HUD alerts
- Connected TO: Expo Push (external), push_tokens table
- Implemented as: Supabase Edge Function (send-push-notification)

**Compliance Service**
- Manages: eicr_certificates table (EICR reports with 16 sections)
- CRUD: create, update, delete certificates
- Camera extraction: photo → Gemini REST → field values
- Voice extraction: audio → Deepgram → transcript → field mapping
- PDF generation: certificate data → formatted PDF → native share sheet
- Current: EICR only (Electrical Installation Condition Report)
- Future: Gas Safety Certificate (CP12), Water Regulations compliance, etc.
- Connected TO: Primary Database, File Storage (PDFs)

### 4C: DISPATCH ENGINE (orange border, "FUTURE" badge)

**Matching Algorithm**
- Input: customer job request (location, trade needed, urgency, job type)
- Matches against: available tradespeople (location, skills, certifications, availability, rating)
- Scoring: proximity + skill match + availability + past performance
- Output: ranked list of best-fit tradespeople
- Connected TO: User Service (tradesperson profiles), Location Services

**Scheduling**
- Calendar integration: reads tradesperson availability from Google/Apple/Outlook calendar
- Books job slots: creates calendar events for both customer and tradesperson
- Handles conflicts: suggests alternative times if preferred slot unavailable
- Connected TO: Calendar APIs (external), Job Service

**Routing**
- Optimizes daily job order for tradespeople with multiple jobs
- Considers: travel time, job duration, urgency, customer preferences
- Connected TO: Google Maps API (external), Job Service

---

## SECTION 5: DATA LAYER (bottom of diagram)

### 5A: PRIMARY DATABASE (Supabase PostgreSQL)

**electricians table** (was: single-trade; future: service_providers)
- id, email, business_name, contact_name, phone, slug, service_area
- Row Level Security: users can only access their own row
- Future: add trade_type, certifications array, availability_calendar, rating

**ai_training table**
- electrician_id (FK), hourly_rate, callout_fee, deposit_type, deposit_value
- services (JSONB array of {name, price_low, price_high, duration_hours})
- custom_instructions (free text IF/THEN rules)
- services_offered (JSONB {category: boolean} toggles)
- service_area, certifications (JSONB array), vat_registered
- Future: per-industry training profiles

**ai_learning table**
- electrician_id (FK)
- equipment_patterns (JSONB {type: {seen, confirmed, dismissed}})
- pricing_history (JSONB array of {job_type, quoted_low, quoted_high, feedback_accuracy})
- common_jobs (JSONB array of {job_type, count, avg_price, typical_duration})
- total_completed_quotes, last_updated
- Injected into Gemini system prompt to improve accuracy over time

**jobs table**
- id, electrician_id, customer_name, customer_phone, customer_email
- source ('live' | 'manual' | 'voice')
- quote (JSONB: full quote with line items, totals, summary)
- equipment (JSONB array: detected equipment highlights)
- conversation (JSONB array: transcript messages)
- payment_status ('unpaid' → 'captured' → 'released'; legacy: 'held')
- payment_intent_id, amount_held, commission_amount, commission_rate
- urgency, created_at, completed_at

**push_tokens table**
- electrician_id (FK), token (Expo push token), created_at

**quote_feedback table**
- job_id (FK), electrician_id (FK)
- quote_accuracy_rating ('very_accurate' | 'somewhat_accurate' | 'not_accurate')
- ai_helpfulness_rating ('yes' | 'partially' | 'no')
- free_text_feedback, created_at
- Used for analytics only — NOT injected into AI prompt

**eicr_certificates table**
- id, electrician_id (FK), status ('in_progress' | 'completed')
- All 16 EICR sections stored as JSONB columns
- circuits (JSONB array), observations (JSONB array)
- inspection_schedule (JSONB), overall_assessment
- created_at, updated_at

**Future tables:**
- customers (persistent customer profiles across multiple jobs)
- service_providers (renamed from electricians, with trade_type field)
- compliance_templates (per-industry form schemas)
- scheduling_slots (availability and bookings)
- licensing (enterprise customer accounts and usage)

### 5B: CACHE + SEARCH (future)

**Redis**
- Session cache: active WebSocket session state
- Rate limiting counters
- Frequently accessed tradesperson profiles
- Job matching cache

**Search Index (Elasticsearch / Meilisearch)**
- Tradesperson search by: location, trade, certification, rating, availability
- Job search by: type, status, date range, customer
- Used by: Dispatch Engine matching algorithm

### 5C: FILE STORAGE

**Supabase Storage / S3**
- Customer photos (uploaded for manual quotes)
- EICR certificate PDFs (generated and exported)
- Session recordings (future: stored for quality review)
- Profile images (future)

---

## SECTION 6: INDUSTRY MODULES (right side, connected to Knowledge Bases)

Each industry is a pluggable module. Adding a new industry requires NO app code changes — just new data files.

**Electrical (CURRENT — green "LIVE" badge)**
- Knowledge base: BS 7671, Part P, 18th Edition Wiring Regulations
- Equipment catalog: consumer units, RCDs, MCBs, sockets, switches, light fittings, junction boxes, distribution boards, meter tails, earthing, bonding
- Pricing: UK electrical labour rates, materials pricing, common job ranges
- Compliance forms: EICR (16 sections, observations, circuits, inspection schedule)
- AI personality: professional, safety-first, references BS 7671 by clause number
- Certifications recognized: Part P, 18th Edition, City & Guilds 2391, NICEIC, NAPIT

**Plumbing (PLANNED)**
- Knowledge base: Water Supply (Water Fittings) Regulations, Building Regulations Part H
- Equipment catalog: pipes (copper, PEX, PVC), valves, taps, cisterns, water heaters, waste traps, soil stacks, radiators, manifolds
- Pricing: UK plumbing labour rates, materials pricing
- Compliance forms: Unvented Hot Water Certificate, Water Regulations notification
- Certifications: WRAS approved, City & Guilds 6035

**Gas (PLANNED)**
- Knowledge base: Gas Safety (Installation and Use) Regulations, Building Regulations Part J
- Equipment catalog: boilers (combi, system, regular), gas hobs, gas fires, flues, gas meters, thermostats, radiator valves, expansion vessels
- Pricing: UK gas engineer rates, boiler pricing, service costs
- Compliance forms: Gas Safety Certificate (CP12), Landlord Gas Safety Record
- Certifications: Gas Safe registered (mandatory), OFTEC

**HVAC (PLANNED)**
- Knowledge base: F-Gas Regulations, Building Regulations Part L
- Equipment catalog: AC units (split, multi-split, ducted), heat pumps (air source, ground source), ventilation units, ductwork, refrigerant lines, thermostats
- Pricing: UK HVAC rates, equipment pricing, installation costs
- Compliance forms: F-Gas certificate, commissioning certificate
- Certifications: F-Gas qualified, MCS certified (for heat pumps)

**Roofing (PLANNED)**
- Knowledge base: Building Regulations Part A (structure), BS 5534 (slating and tiling)
- Equipment catalog: tiles (clay, concrete, slate), felt, battens, ridge tiles, flashing, guttering, fascia, soffit, valleys, chimneys
- Pricing: UK roofing rates, materials per m²
- Compliance forms: structural assessment report, warranty certificate
- Certifications: NFRC, CompetentRoofer, TrustMark

**Locksmith (PLANNED)**
- Knowledge base: BS 3621 (thief resistant locks), insurance requirements
- Equipment catalog: cylinder locks, mortice locks, deadbolts, smart locks, safes, CCTV, alarm systems, intercom systems, access control
- Pricing: UK locksmith rates, lock pricing, emergency callout rates
- Compliance forms: security assessment report
- Certifications: MLA (Master Locksmiths Association), CRB checked

**Pest Control (PLANNED)**
- Knowledge base: COSHH regulations, Wildlife and Countryside Act
- Equipment catalog: traps, bait stations, insecticides, fumigation equipment, proofing materials, bird netting, CCTV for wildlife
- AI special ability: species identification from camera (rats, mice, wasps, bedbugs, pigeons, squirrels, foxes, moths)
- Pricing: UK pest control rates, treatment pricing, ongoing contract rates
- Compliance forms: treatment report, COSHH assessment
- Certifications: BPCA (British Pest Control Association), RSPH Level 2

**General Building (PLANNED)**
- Knowledge base: Building Regulations (all parts), CDM Regulations
- Equipment catalog: structural elements, insulation, windows, doors, plastering, flooring, painting
- Pricing: UK building rates per trade
- Compliance forms: building control notification, structural engineer report
- Certifications: NHBC, FMB, TrustMark

---

## SECTION 7: EXTERNAL SERVICES (bottom right)

**Stripe** — connected FROM Payment Service
- Payment intents (immediate charge)
- Commission calculation and tracking
- Future: Connect (payouts directly to tradesperson bank accounts)
- Future: Subscriptions (for licensing tier)

**Expo Push API** — connected FROM Notification Service
- Push notifications to iPhone and Android
- Token-based, per-device registration

**Apple Auth** — connected FROM Auth Service
- Native Sign in with Apple (iOS)
- Returns identity token → exchanged for Supabase session

**Google Auth** — connected FROM Auth Service
- OAuth via WebBrowser redirect
- Returns auth code → exchanged for Supabase session

**Twilio (FUTURE)** — connected FROM Notification Service
- SMS notifications to customers and tradespeople
- WhatsApp Business API for job updates
- Voice calls for automated reminders

**SendGrid (FUTURE)** — connected FROM Notification Service
- Transactional emails: quote received, deposit paid, job complete
- Marketing emails: weekly digest for tradespeople
- Branded per-tradesperson (from their business name)

**Google Maps (FUTURE)** — connected FROM Dispatch Engine
- Geocoding: address → lat/lng
- Distance matrix: calculate travel time between jobs
- Service area validation: is customer within tradesperson's radius?

**Calendar APIs (FUTURE)** — connected FROM Scheduling Service
- Google Calendar, Apple Calendar, Outlook
- Read availability, create job bookings
- Two-way sync: changes in calendar reflect in app and vice versa

---

## SECTION 8: REVENUE MODEL (bottom left, gold border)

**Revenue Share (CURRENT)**
- Commission taken on every deposit paid through the platform
- Tiered rates: 10% (under £200), 8% (£200-500), 6% (£500-1000), 5% (over £1000)
- Calculated at payment time, stored on job record
- Deducted before payout to tradesperson
- Scales with: more devices → more customers → more jobs → more revenue

**Licensing Fees (FUTURE)**
- Enterprise customers pay monthly/annual fee for platform access
- Property management companies: license for all tenants to scan issues
- Insurance companies: license for claimants to get instant repair quotes
- Trade franchises: white-label license for their entire network
- Tiers: per-seat, per-property, or unlimited based on contract size

**Commission Tracking**
- Per-job: amount, rate, tradesperson, industry, device used, timestamp
- Per-tradesperson: total commission paid, average job size, volume
- Per-industry: commission by trade type
- Per-device: which devices generate the most revenue
- Feeds into: Admin Dashboard analytics

---

## SECTION 9: DEVICE-SPECIFIC WORKFLOWS (show as flow arrows)

### iPhone/Android Workflow (CURRENT):
```
Customer taps link → Welcome Screen → enters slug → Quote Choice Screen
  → Option A: Live Session → camera + voice with AI → auto-generates quote → Quote Review → Pay Deposit → Feedback
  → Option B: Voice Quote → speaks to describe work → AI generates quote → Quote Review → Pay Deposit → Feedback
  → Option C: Manual Quote → photos + text → AI generates quote → Quote Review → Pay Deposit → Feedback
```

### iPad Workflow (FUTURE):
```
Same as iPhone but with split-view:
  → Left panel: camera feed or photo upload
  → Right panel: live quote building / EICR form
  → Apple Pencil: sign compliance certificates directly on screen
  → Optimized for tradespeople doing on-site inspections
```

### Apple Watch Workflow (FUTURE):
```
Haptic tap → "New job request" notification
  → Raise wrist → see job summary (customer name, job type, location)
  → Tap "Accept" or "Decline"
  → If accepted: tap "Navigate" → opens Maps with job location
  → On arrival: tap "Start Job" → timer begins
  → Job done: tap "Complete" → job marked as released

OR:

Customer speaks to watch: "I need a quote for 3 new sockets"
  → AI voice response: asks clarifying questions
  → AI generates voice quote: "That would be approximately £180-£240"
  → Customer says "Book it" → finds nearest available electrician → sends job
```

### Meta Glasses Workflow (FUTURE):
```
Tradesperson puts on glasses → opens QuotePilot
  → Voice command: "Start inspection"
  → Walks through property
  → AI identifies equipment in real-time via HUD:
    "Consumer unit detected — Hager 18-way, circa 2015, condition: good"
    "Socket outlet — double gang, surface mounted, minor damage to faceplate"
  → Voice command: "Add observation — C2 — socket cracked at kitchen worktop"
  → AI logs observation into EICR form automatically
  → Voice command: "Generate report"
  → EICR PDF created, sent to customer via email

OR (customer use case):

Customer puts on glasses → opens QuotePilot link
  → Looks around room → AI identifies all electrical installations
  → AI voice: "I can see your consumer unit, it looks like it may need upgrading"
  → Conversation continues hands-free
  → Quote generated → sent to customer's phone for payment
```

### Apple Vision Pro Workflow (FUTURE):
```
Tradesperson enters property → opens QuotePilot in spatial mode
  → Spatial scan: room is mapped in 3D
  → All electrical/plumbing/gas installations highlighted with floating labels
  → Pinch to select any item → see details, condition, estimated replacement cost
  → Wave hand to dismiss
  → Voice: "Create quote for full rewire of this room"
  → AI builds quote from spatial scan data
  → Floating quote card appears in space → review line items
  → Pinch "Send to Customer" → customer receives quote on their phone

OR (remote inspection):

Customer wears Vision Pro → starts spatial scan
  → Remote tradesperson sees the scan in real-time on their device
  → Tradesperson can annotate: "That junction box needs replacing"
  → Annotations appear as floating labels in customer's view
  → Quote generated collaboratively
```

### Web App Workflow (FUTURE):
```
Customer visits quotepilot.com/dave-sparks
  → Sees electrician's profile (business name, services, rating)
  → Option A: Upload photos + describe problem → AI generates quote
  → Option B: Text chat with AI (no voice, no camera)
  → Reviews quote → pays deposit via Stripe checkout
  → Receives confirmation email with job details
```

---

## SECTION 10: DETAILED CONNECTION MAP

### Current connections (solid lines):
- Customer Welcome → GuestContext: "load by slug"
- GuestContext → PostgreSQL: "public lookup (no auth)"
- AuthContext → PostgreSQL: "CRUD operations (authenticated)"
- PostgreSQL → all database tables: "RLS enforced"
- Login/Signup → GoTrue Auth: "email/password or OAuth"
- Login → Apple Auth: "Sign in with Apple"
- Login → Google Auth: "Google OAuth"
- GoTrue Auth → Realtime: "session updates"
- useCameraFrames → Gemini REST API: "video frames (base64, every 2.5s)"
- useAudioSession → Gemini Live API: "PCM audio stream (bidirectional)"
- useGeminiLive → Gemini Live API: "WebSocket (config, tool calls, transcript)"
- useVoiceCapture → Deepgram: "WebSocket streaming (raw audio → transcript)"
- useVoiceFill → Deepgram: "WebSocket streaming (raw audio → transcript)"
- Live Session screen → useCameraFrames + useAudioSession + useGeminiLive
- EICR Session screen → useCameraFrames + useAudioSession + useGeminiLive
- EICR Camera Scan → Gemini REST API: "photo → field extraction"
- EICR Voice Capture → useVoiceCapture
- EICR Field Fill (voice mode) → useVoiceFill
- Manual Quote screen → Gemini REST API: "photos + text → quote JSON"
- Voice Quote screen → useVoiceCapture → then Gemini REST API: "transcript → quote JSON"
- Quote Review → Create Payment edge function: "deposit amount + job ID"
- Create Payment → Stripe: "charge + commission calculation"
- Create Payment → jobs table: "stores payment_intent_id, commission"
- Send Push edge function → Expo Push API: "notification payload"
- Quote Review → Send Push: "triggers on quote generated + deposit paid"
- Jobs List → jobs table: "load all, filtered by electrician_id"
- Jobs List → jobs table: "mark complete (swipe right → payment_status = released)"
- Jobs List → ai_learning table: "update learning on job completion"
- Train AI screen → ai_training table: "save pricing, rules, services"
- Prompt Engine → ai_training: "reads business config"
- Prompt Engine → ai_learning: "reads learning data"
- Prompt Engine → Knowledge Bases: "reads industry-specific data"
- EICR Review → eicr_certificates table: "save draft / complete"
- EICR Review → File Storage: "generate + export PDF"
- Capture Payment (LEGACY) → Stripe: "capture held funds"
- Feedback screen → quote_feedback table: "submit survey responses"

### Future connections (dashed lines):
- All devices → Device SDK Layer: "standardized input"
- Device SDK Layer → API Gateway: "REST + WebSocket"
- API Gateway → all services: "authenticated routing"
- Notification Service → Twilio: "SMS + WhatsApp"
- Notification Service → SendGrid: "transactional email"
- Dispatch Engine → Google Maps: "distance + routing"
- Dispatch Engine → Calendar APIs: "availability + booking"
- Payment Service → Revenue Tracking: "per-job commission logged"
- Revenue Tracking → Admin Dashboard: "analytics feed"
- Prompt Engine → all Industry Modules: "loads industry-specific knowledge"
- Compliance Service → compliance_templates: "per-industry form schemas"
- Search Index → Dispatch Engine: "tradesperson matching queries"

---

## VISUAL STYLE NOTES:
- Dark background (#1a1a2e or similar)
- Current/live components: bright borders (green, blue, yellow, red)
- Future/planned components: dimmed or dashed borders with "PLANNED" badge
- Section borders: neon colors matching the original diagram
- Arrows: solid for current data flow, dashed for WebSocket/bidirectional, dotted for future
- Each database table should have a small icon (person, briefcase, bell, star, etc.)
- Devices should have recognizable silhouette icons (phone, watch, glasses, headset, laptop)
- External services should have their brand logos (Stripe S, Apple logo, Google G, etc.)
- Legend in top-right corner: solid arrow = data flow, dashed = WebSocket, dotted = future, badge colors explained
