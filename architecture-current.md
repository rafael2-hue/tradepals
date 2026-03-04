# QuotePilot — Current System Architecture

## Corrections from old diagram
- "Capture Payment" edge function is now LEGACY (payment charges immediately)
- "Create Payment" now also calculates commission and returns it
- Added `eicr_certificates` to database tables
- Payment flow: card charged immediately (no manual capture)
- Added Voice Quote to customer flow
- useVoiceFill hook added (EICR voice dictation)

---

```mermaid
graph TB
    subgraph MOBILE_APP["MOBILE APP (Expo / React Native)"]

        subgraph CUSTOMER["CUSTOMER FLOW (no account)"]
            CW[Customer Welcome]
            CQC[Customer Quote Choice]
            VQ[Voice Quote]
            FB[Feedback]
        end

        subgraph AUTH["AUTH SCREENS"]
            SU[Signup]
            LI[Login]
            OB[Onboarding]
            CP[Complete Profile]
        end

        subgraph ELECTRICIAN["ELECTRICIAN FLOW"]

            subgraph EICR["EICR FLOW"]
                EL[EICR List]
                ESH[Section Hub]
                ECS[Camera Scan]
                EFF[Field Fill]
                EVC[Voice Capture]
                ES[EICR Session]
                ER[EICR Review + PDF Export]
            end

            subgraph QUOTE["QUOTE FLOW"]
                LS[Live Session]
                MQ[Manual Quote]
                QR[Quote Review]
            end

            ST[Settings]
            TA[Train AI]
            JL[Jobs List]
            JD[Job Detail]
            RM[Reminder]
        end

        subgraph STATE["STATE"]
            GC[GuestContext]
            AC[AuthContext]
        end

        subgraph HOOKS["CORE HOOKS"]
            CF[useCameraFrames]
            AS[useAudioSession]
            GL[useGeminiLive]
            VC[useVoiceCapture]
            VF[useVoiceFill]
            EC[useElectricianContext]
        end
    end

    subgraph SUPABASE["SUPABASE"]
        PG[(PostgreSQL)]
        GA[GoTrue Auth]
        RT[Realtime]
    end

    subgraph DATABASE["DATABASE TABLES"]
        T_EL[electricians]
        T_AT[ai_training]
        T_AL[ai_learning]
        T_JB[jobs]
        T_PT[push_tokens]
        T_QF[quote_feedback]
        T_EC[eicr_certificates]
    end

    subgraph GEMINI["GOOGLE GEMINI"]
        GR[Gemini REST API]
        GLV[Gemini Live API]
    end

    DG[Deepgram]

    subgraph EDGE["EDGE FUNCTIONS"]
        CPY[Create Payment]
        SP[Send Push]
        CAP[Capture Payment - LEGACY]
    end

    STRIPE[Stripe]
    EXPO[Expo Push]
    APPLE[Apple Auth]

    %% Connections
    CW -->|load by slug| GC
    GC -->|public lookup| PG
    AC -->|CRUD operations| PG
    PG -->|RLS enforced| DATABASE
    GA -->|live updates| RT
    LI -->|Sign in with Apple| APPLE

    CF -->|video frames| GR
    AS -->|PCM audio| GLV
    GL -->|WebSocket| GLV
    VC -->|WebSocket streaming| DG
    VF -->|WebSocket streaming| DG

    QR --> CPY
    CPY -->|charge + commission| STRIPE
    SP --> EXPO
    CAP -->|legacy capture| STRIPE

    JL -->|mark complete| PG
    LS --> GL
    LS --> CF
    LS --> AS

    ECS -->|photo extract| GR
    EVC --> VC
    EFF --> VF
    ES --> GL
```

---

## Data Flow Summary

| Flow | Path |
|------|------|
| Customer scans slug | App → GuestContext → Supabase public lookup → electricians table |
| Live AI session | Camera frames → Gemini REST, Mic audio → Gemini Live WebSocket |
| Voice quote | Mic → Deepgram WebSocket → transcript → Gemini REST → quote |
| Manual quote | Photos + text → Gemini REST → quote |
| Payment | QuoteReview → create-payment-intent Edge Function → Stripe (immediate charge) |
| Push notification | Any trigger → send-push Edge Function → Expo Push API |
| EICR camera | Photo → Gemini REST → field extraction → Field Fill screen |
| EICR voice | Mic → Deepgram → transcript → field mapping → Field Fill screen |
| Mark job complete | Swipe right on JobsList → update jobs table → update ai_learning |
| AI learning | Job completion → updates ai_learning → injected into next Gemini prompt |
