# TradePals — Marketing Website

> **Read this document fully before making any changes.** This is the source of truth for the TradePals marketing site.

## What is this project?

This is the **marketing website** for TradePals — a landing page + waitlist at **`TradePals.co`**. It exists to:

1. Explain what TradePals does
2. Collect waitlist signups from tradespeople
3. Show pricing tiers
4. Build trust and social proof around the "Everyone Earns" network

**For the full product vision, read the CLAUDE.md in `~/sitepilot-mobile/`.** That document is the master spec for the entire TradePals platform.

---

## Quick Summary of TradePals

TradePals is a **voice-first AI business assistant and referral network for UK trades** — electricians first, then plumbers, gas engineers, HVAC. The tradesperson talks to their phone, the AI handles quoting, invoicing, certification, and payment. Leads that are too busy to take can be **passed to another trade** in the network — the original referrer earns 10% of the final invoice. **Everyone earns.**

- **Target:** UK electricians (MVP), then plumbers / HVAC / gas
- **Revenue:** Monthly subscription (Free / £14.99 / £29.99) + 5–15% commission on invoice payments + referrer-commission layer on the network
- **Product:** one mobile app — electrician mode (manage business by voice) + customer mode (get a quote via voice/video/photo)

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js (latest) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Email | Resend |
| Analytics | Vercel Analytics |
| Hosting | Vercel (TradePals.co) |
| Testing | Playwright |

---

## Project Structure

```
sitepilot/
├── src/
│   ├── app/
│   │   ├── layout.tsx              # Root layout, metadata, fonts, analytics
│   │   ├── page.tsx                # Main landing page
│   │   ├── globals.css             # Tailwind + TradePals theme tokens
│   │   ├── opengraph-image.tsx     # Dynamic OG image (Nodes logo + voice headline)
│   │   ├── icon.svg                # Favicon — Nodes mark
│   │   ├── privacy/page.tsx        # Privacy policy
│   │   ├── terms/page.tsx          # Terms of service
│   │   └── api/
│   │       └── waitlist/route.ts   # Waitlist signup API (POST + GET)
│   └── components/
│       ├── Navbar.tsx              # Sticky nav, Nodes logo, Everyone Earns announcement bar
│       ├── Hero.tsx                # "Talk to your phone. Run your business."
│       ├── Features.tsx            # Tabbed feature showcase
│       ├── HowItWorks.tsx          # 4-step process
│       ├── AISection.tsx           # AI intelligence dashboard mockup
│       ├── Pricing.tsx             # Free / Starter / Pro tiers
│       ├── FAQ.tsx                 # Expandable FAQ
│       ├── Footer.tsx              # Nodes mark, feature list, accreditations
│       ├── WaitlistForm.tsx        # Reusable waitlist form
│       ├── Recognition.tsx         # Testimonials
│       ├── TradeSpecific.tsx       # Per-trade feature spotlights
│       ├── Integrations.tsx        # Integration categories
│       ├── NewsSection.tsx         # Resources / articles
│       ├── CustomerResults.tsx     # Success metrics
│       ├── LogoBar.tsx             # Logo carousel
│       ├── AppShell.tsx            # App container
│       ├── Sidebar.tsx             # Navigation sidebar
│       └── panels/
│           ├── PanelDashboard.tsx   # Dashboard UI mockup
│           ├── PanelQuote.tsx       # Quote review panel
│           ├── PanelSupport.tsx     # Support panel
│           ├── PanelFeedback.tsx    # Feedback panel
│           └── PanelSettings.tsx    # Settings panel
├── public/
│   ├── logo.svg                    # Nodes logo (onyx + white discs + blue lens)
│   ├── mockups/                    # App screenshots
│   ├── screenshots/
│   └── download-on-the-app-store-badge.png
├── waitlist.json                   # File-based waitlist storage
├── .env.local                      # RESEND_API_KEY
└── package.json                    # "tradepals"
```

---

## Design System

Matches the mobile app — one brand, one palette.

- **Colours** — `#0D0D0D` (onyx) / `#FFFFFF` / `#007AFF` (blue, reserved for primary actions / money). Status green / amber / red for paid / pending / urgent. No orange — the old `#F96900` is gone.
- **Typography** — Inter (Google Fonts), weights 300–900. Hero uses heavy weights with negative letter-spacing.
- **Logo** — the Nodes mark: onyx rounded square with two overlapping white discs + a blue vesica-piscis lens at the intersection. Lives in `src/app/icon.svg` and `public/logo.svg`.
- **Style** — professional B2B SaaS, dark hero with charcoal gradient, light content sections. Liquid Glass aesthetic on the app icon.
- **Responsive** — mobile-first, Tailwind breakpoints.

---

## Waitlist System

- File-based persistence (`waitlist.json`)
- POST `/api/waitlist` — validates email, checks duplicates, saves entry, sends confirmation email via Resend + admin notification
- GET `/api/waitlist` — returns waitlist count
- Admin notifications go to `rafael.jvj22@gmail.com`

---

## Coding Conventions

- TypeScript strict
- `"use client"` for interactive components
- Tailwind utility classes (no CSS modules)
- Components are self-contained; Tailwind tokens come from `@theme` in `globals.css`
- SEO: proper meta tags, OG images, semantic HTML

---

## Related Projects

- **Mobile App**: `~/sitepilot-mobile/` — The main TradePals product (Expo/React Native). See its CLAUDE.md for the full product spec.
