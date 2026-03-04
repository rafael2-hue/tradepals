# QuotePilot — Future System Architecture
## Multi-Device, Multi-Industry Platform

---

## The Big Picture

```
ANY DEVICE → scans ANY problem → AI understands it → connects to RIGHT tradesperson → job done
```

---

## Architecture Evolution

### Current: Direct-to-Supabase
```
Mobile App → Supabase → Database
           → Gemini
           → Stripe
```

### Future: API Gateway + Microservices
```
Any Device → API Gateway → Service Layer → Databases
                         → AI Engine
                         → Payment Service
                         → Dispatch Service
```

---

```mermaid
graph TB
    subgraph DEVICES["CLIENT DEVICES"]

        subgraph PHONES["PHONES"]
            IOS[iPhone App<br/>React Native]
            AND[Android App<br/>React Native]
        end

        subgraph TABLETS["TABLETS"]
            IPAD[iPad App<br/>React Native + Split View]
            ANDT[Android Tablet<br/>React Native]
        end

        subgraph WEARABLES["WEARABLES"]
            AW[Apple Watch<br/>watchOS / Swift]
            WOS[Android Watch<br/>Wear OS / Kotlin]
        end

        subgraph SPATIAL["SPATIAL / AR"]
            AVP[Apple Vision Pro<br/>visionOS / Swift]
            MG[Meta Glasses<br/>Android SDK]
            MQ[Meta Quest<br/>Android SDK]
        end

        subgraph WEB["WEB"]
            WA[Web App<br/>Next.js / React]
            DASH[Admin Dashboard<br/>Next.js]
        end
    end

    subgraph SDK["DEVICE SDK LAYER"]
        direction LR
        CAM[Camera Abstraction<br/>photo / video / spatial scan]
        MIC[Audio Abstraction<br/>voice input / output]
        HAP[Haptics + Alerts<br/>watch taps, AR overlays]
        LOC[Location Services<br/>GPS, geofencing]
    end

    subgraph GATEWAY["API GATEWAY"]
        AG[API Gateway<br/>Auth / Rate Limit / Routing]
        WS[WebSocket Gateway<br/>Live sessions / Real-time]
    end

    subgraph SERVICES["SERVICE LAYER"]

        subgraph AI_ENGINE["AI ENGINE"]
            GM[Gemini Live API<br/>Video + Voice sessions]
            GR[Gemini REST API<br/>Photo analysis + Quotes]
            DG[Deepgram<br/>Speech-to-text]
            PE[Prompt Engine<br/>Industry-specific prompts]
            KN[Knowledge Bases<br/>Per-industry pricing + regs]
        end

        subgraph CORE["CORE SERVICES"]
            AUTH_S[Auth Service<br/>Supabase GoTrue]
            USER_S[User Service<br/>Profiles, training, learning]
            JOB_S[Job Service<br/>Quotes, jobs, status]
            PAY_S[Payment Service<br/>Stripe, revenue share]
            NOTIF_S[Notification Service<br/>Push, SMS, Email]
            CERT_S[Compliance Service<br/>EICR, Gas Safe, etc.]
        end

        subgraph DISPATCH["DISPATCH ENGINE (FUTURE)"]
            MATCH[Matching Algorithm<br/>Skill + Location + Availability]
            SCHED[Scheduling<br/>Calendar integration]
            ROUTE[Routing<br/>Optimal assignment]
        end
    end

    subgraph DATA["DATA LAYER"]

        subgraph PRIMARY["PRIMARY DB (Supabase/PostgreSQL)"]
            D_USERS[(service_providers)]
            D_CUST[(customers)]
            D_JOBS[(jobs)]
            D_TRAIN[(ai_training)]
            D_LEARN[(ai_learning)]
            D_FEED[(feedback)]
            D_CERT[(compliance_certs)]
            D_PAY[(payments)]
        end

        subgraph CACHE["CACHE + SEARCH"]
            REDIS[Redis<br/>Session cache, rate limits]
            SEARCH[Search Index<br/>Provider lookup, job matching]
        end

        subgraph STORAGE["FILE STORAGE"]
            S3[Object Storage<br/>Photos, PDFs, recordings]
        end
    end

    subgraph INDUSTRIES["INDUSTRY MODULES"]
        IND_ELEC["Electrical<br/>EICR, Part P, BS 7671"]
        IND_PLUMB["Plumbing<br/>Water regs, leak detection"]
        IND_GAS["Gas<br/>Gas Safe, CP12, boiler regs"]
        IND_HVAC["HVAC<br/>F-Gas, refrigerant regs"]
        IND_ROOF["Roofing<br/>Structural assessment"]
        IND_LOCK["Locksmith<br/>Security assessment"]
        IND_PEST["Pest Control<br/>Species ID, treatment plans"]
        IND_MORE["... More Industries"]
    end

    subgraph EXTERNAL["EXTERNAL SERVICES"]
        STRIPE_E[Stripe<br/>Payments + Payouts]
        EXPO_E[Expo Push<br/>Mobile notifications]
        TWILIO_E[Twilio<br/>SMS + WhatsApp]
        SENDGRID_E[SendGrid<br/>Email]
        MAPS_E[Google Maps<br/>Location + Routing]
        CAL_E[Calendar APIs<br/>Google / Apple / Outlook]
    end

    subgraph REVENUE["REVENUE MODEL"]
        RS[Revenue Share<br/>% per job completed]
        LIC[Licensing Fees<br/>Enterprise / Franchise access]
        RS_TRACK[Commission Tracking<br/>Per-job, per-industry rates]
    end

    %% Device connections
    PHONES --> SDK
    TABLETS --> SDK
    WEARABLES --> SDK
    SPATIAL --> SDK
    WEB --> AG

    SDK --> AG
    SDK --> WS

    %% Gateway to services
    AG --> CORE
    AG --> DISPATCH
    WS --> AI_ENGINE

    %% AI Engine internals
    PE --> KN
    KN --> INDUSTRIES
    GM --> PE
    GR --> PE

    %% Services to data
    CORE --> PRIMARY
    CORE --> CACHE
    CORE --> STORAGE
    DISPATCH --> PRIMARY
    DISPATCH --> CACHE

    %% External services
    PAY_S --> STRIPE_E
    PAY_S --> RS_TRACK
    NOTIF_S --> EXPO_E
    NOTIF_S --> TWILIO_E
    NOTIF_S --> SENDGRID_E
    DISPATCH --> MAPS_E
    SCHED --> CAL_E

    %% Revenue tracking
    RS_TRACK --> RS
    RS_TRACK --> LIC
```

---

## Device Capabilities Matrix

| Device | Camera | Voice | AR Overlay | Haptics | GPS | Best For |
|--------|--------|-------|------------|---------|-----|----------|
| iPhone | Full video | Full | ARKit | Yes | Yes | Primary customer + tradesperson device |
| Android Phone | Full video | Full | ARCore | Yes | Yes | Primary customer + tradesperson device |
| iPad | Full video | Full | ARKit | No | Yes | Tradesperson on-site (split view for forms) |
| Apple Watch | No | Voice only | No | Taps | Yes | Quick voice quotes, job alerts, navigation |
| Android Watch | No | Voice only | No | Vibration | Yes | Quick voice quotes, job alerts |
| Apple Vision Pro | Spatial scan | Full | Full spatial | Hand tracking | Yes | Premium: walk through property, spatial markup |
| Meta Glasses | Photo/video | Full | HUD overlay | No | Yes | Hands-free scanning while working |
| Meta Quest | Spatial | Full | Full spatial | Controllers | No | Training simulations, remote inspections |
| Web App | Upload only | No | No | No | IP-based | Desktop quote requests, admin |
| Dashboard | No | No | No | No | No | Business analytics, licensing admin |

---

## Industry Module Structure

Each industry plugs into the same AI engine with:

```
Industry Module
├── knowledge_base.json     — pricing, materials, common jobs
├── regulations.json        — compliance rules, certifications
├── system_prompt.txt       — industry-specific AI personality + rules
├── compliance_forms/       — digital forms (like EICR for electrical)
│   ├── form_schema.json
│   └── pdf_template.json
├── equipment_catalog.json  — what the AI should recognise via camera
└── training_defaults.json  — default settings for new providers
```

### Adding a new industry:
1. Create the module files above
2. Register in the Prompt Engine
3. AI can now quote, inspect, and generate compliance docs for that trade
4. No app code changes needed — it's all data-driven

---

## Scaling Path

```
PHASE 1 (NOW)
├── iPhone + Android (React Native)
├── Electricians only
├── UK market
├── Revenue: Commission per job
└── Stack: Expo + Supabase + Gemini + Stripe

PHASE 2 (NEXT)
├── + iPad app (same codebase, adaptive layout)
├── + Web app (Next.js, customer-facing)
├── + 2-3 more trades (plumbing, gas, HVAC)
├── + Dispatch/matching engine
├── + SMS/WhatsApp notifications (Twilio)
├── Revenue: Commission + first licensing deals
└── Stack: + API Gateway, + Redis, + Search index

PHASE 3 (SCALE)
├── + Apple Watch (voice-only quick quotes)
├── + Admin dashboard (licensing customers)
├── + 5-10 industries
├── + Multi-country (regulations per region)
├── Revenue: Commission + licensing at scale
└── Stack: + Microservices, + Object storage, + CDN

PHASE 4 (VISION)
├── + Apple Vision Pro (spatial property scanning)
├── + Meta Glasses (hands-free tradesperson tool)
├── + AI dispatch (auto-match, auto-schedule)
├── + Marketplace (customers find tradespeople)
├── + Every trade, every country
├── Revenue: Revenue share + enterprise licensing
└── Stack: Full platform, industry-agnostic
```

---

## Key Architectural Decisions

### Why API Gateway matters for multi-device:
- Single entry point for all devices
- Auth handled once, not per-client
- Rate limiting, logging, analytics in one place
- Can version APIs without breaking old devices

### Why Device SDK layer:
- Camera works differently on Watch vs Phone vs Vision Pro
- Abstract it: `scanProblem()` works on any device
- Phone: video stream. Watch: voice description. Vision Pro: spatial scan.
- Same AI engine processes all input types

### Why industry modules are data-driven:
- Adding plumbing shouldn't require code changes
- System prompt + knowledge base + equipment catalog = new industry
- Compliance forms are JSON schemas rendered by a generic form engine
- Same pattern as EICR but for Gas Safety, water regs, etc.

### Why revenue share scales:
- More devices = more entry points = more jobs
- More industries = more job types = more volume
- Licensing multiplies revenue without multiplying users
- Commission tracking is per-job, per-industry, per-region
