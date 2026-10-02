# TradePals Web Control Center — Go-Live Runbook

**Branch:** `rafaeljvj22/web-go-live`
**Target:** `app.tradepals.co` (electrician-facing desktop hub) — Next.js 16.1.6 / React 19 / Turbopack, `@supabase/ssr`.
**Backend:** the **same production Supabase project as the mobile app** — `rlvypiebdocvcqitdcmf`. This app is a frontend over the shared backend; it does **not** own a schema.

> This runbook is for the founder to run the deploy by hand. Everything below has been prepared but **nothing has been deployed, merged to main, or applied to prod.**

---

## 0. What this branch contains

Assembled off `rafaeljvj22/web-integration-review` (the furthest-along assembly, 29 feature branches) plus the **PAYG payment stack** (`web-305` → which carries `WEB-317` deployable + `WEB-324` destination charges + `WEB-326` remove subscriptions + `WEB-305` fee copy + app polish `WEB-301/304/307/308/312/319/320/322/323`).

Verified green on this branch:
- `npx tsc --noEmit` -> **pass** (0 errors)
- `npx next build` (production build) -> **pass** (all routes compiled)

The go-live model is **PAYG**: no subscription tiers/plans (every feature un-gated, `access.ts` all `"free"`), a flat **3.9%** platform fee, destination charges paid **straight to the electrician's connected bank account**, and a `payouts_not_ready` gate on the pay page when the electrician hasn't finished Stripe Connect onboarding.

---

## 1. Pre-flight

- [ ] Confirm you are deploying **`rafaeljvj22/web-go-live`** (not `main`, which is stale).
- [ ] Stripe Connect review is **approved** before flipping real payments on (Stripe is currently in sandbox on prod). The app itself can go live before this — only card payments require it.
- [ ] The 5 payment edge functions are already deployed to prod and were **hot-edited** (WEB-305 direct-to-bank model). **Do not redeploy edge functions from any branch.** (See section 5.)

---

## 2. Environment variables (Vercel → Project → Settings → Environment Variables)

Derived from the code (`grep process.env.*` over `src/` + `supabase/`). Set on the **Production** environment (and Preview if you want branch previews to work).

### Client vars — `NEXT_PUBLIC_*` (inlined into the browser bundle at **build** time; must exist when the build runs)

| Variable | Required? | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | **Required** | Prod Supabase URL: `https://rlvypiebdocvcqitdcmf.supabase.co`. Auth + all data. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Required** | Prod Supabase anon/publishable key. RLS enforces isolation; no service-role key is used by this app. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | **Required for payments** | Stripe publishable key used by the embedded Payment Element on `/pay/[id]`. Use the **live** key once Connect is approved (sandbox key until then). |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | **Required for address features** | Mapbox token for address autocomplete (`AddressAutocomplete`), geocoding, and the job map. Without it, address lookup + maps degrade. |
| `NEXT_PUBLIC_TRADEPALS_APP_URL` | Recommended | Base URL used in outbound email links. Defaults to `https://app.tradepals.co` if unset. |
| `NEXT_PUBLIC_TRADEPALS_SITE_URL` | Recommended | Marketing/site base URL in email links. Defaults to `https://tradepals.co` if unset. |
| `NEXT_PUBLIC_STRIPE_LINK_CERTIFY` · `NEXT_PUBLIC_STRIPE_LINK_BUSINESS` | Required to sell packages | The two packages' Stripe Payment Links. See `docs/billing-setup.md`. |
| `NEXT_PUBLIC_STRIPE_BILLING_PORTAL_URL` | Required to sell packages | Stripe customer portal link (switch package, card, cancel). |
| `NEXT_PUBLIC_PACKAGES_ENFORCED` | Optional | `1` = the sidebar, pages and certificate counts follow each account's package. Unset = everything open, as before. |

### Server-only vars (never shipped to the browser)

| Variable | Required? | Purpose |
|---|---|---|
| `COMING_SOON` | **Required to go live** | Marketing "coming soon" gate. **Set to `0` on Production to GO LIVE** (forces the real site). `1` = force the gate; unset = auto (gated only when `VERCEL_ENV=production`). Note: `/dashboard` (the Control Center) sits behind Supabase auth and is **never** gated by this flag — the flag governs the marketing surface. |
| `SUPABASE_URL` | Optional | Server-side fallback; code reads `NEXT_PUBLIC_SUPABASE_URL ?? SUPABASE_URL`. Not needed if the `NEXT_PUBLIC_` one is set. |
| `SUPABASE_ANON_KEY` | Optional | Server-side fallback for `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Not needed if the `NEXT_PUBLIC_` one is set. |
| `RESEND_API_KEY` | Optional | Only used by the founder-gated email QA harness (`/dashboard/dev/emails`) for test sends. Product email goes through edge functions, not this. Safe to leave unset for launch — the harness errors gracefully. |
| `FOUNDER_EMAILS` | Optional | Comma-separated allowlist that unlocks founder-only dev tools (email harness). Has a built-in default; set it to your address(es) if you want the harness reachable in prod. |
| `COMING_SOON_BYPASS` | Optional | Secret token; visiting `?preview=<token>` drops a cookie that bypasses the gate for that browser (preview prod without going live). |
| `VERCEL_ENV` | **Do not set** | Injected automatically by Vercel (`production` / `preview` / `development`). |

Notes:
- **No service-role key** is required — server actions use the anon key + the signed-in user's SSR cookies, with RLS enforcing per-account isolation.
- **PostHog is not used by this web app** (no `NEXT_PUBLIC_POSTHOG_*` references in the code) — nothing to set.
- The `/p` branded pay-link rewrite target is **hardcoded** in `next.config.ts` to the prod Supabase `pay-redirect` edge function — no env var needed.

---

## 3. Vercel deploy

1. **Project → Git:** the Vercel project deploys `rafael2-hue/tradepals` with **Root Directory `apps/web`** (moved from the old `sitepilot` repo, 1 Oct 2026). Vercel → Settings → Git → **Production Branch** must name the branch being pushed (`claude/amazing-heisenberg-i110jp` until it is merged, then `main`), or pushes build as Preview only. Commits are authored as the GitHub account so Vercel deploys them automatically.
2. **Framework preset:** Next.js. **Build command:** `next build` (default). **Install:** `npm install`. **Output:** managed by Next (no `output: export`; this is a server app). Node 20+ (developed on Node 24).
3. **Env vars:** set everything in section 2 on **Production**. Critically: **`COMING_SOON=0`**.
4. **Domain:** attach **`app.tradepals.co`** to this project. (The apex `tradepals.co` marketing site is a separate surface and is **out of scope** for this deploy — its branches were intentionally not merged; see "Skipped branches" note in the handoff.)
5. Deploy. The host-based redirect in `src/proxy.ts` sends `app.tradepals.co/` → `/dashboard` (which redirects to `/login` when signed out).

---

## 4. Post-deploy smoke test

Run against `https://app.tradepals.co` with a real account.

- [ ] `/` redirects to `/dashboard`, and signed-out lands on `/login`.
- [ ] **Log in** with a real electrician account (email/password + Google OAuth).
- [ ] **Inbox** (landing) loads; sidebar nav renders; no console errors.
- [ ] **Create a Job** (Workspace → Jobs → `+`) — lands on the inline-editable detail page; address autocomplete works (Mapbox); the job saves.
- [ ] **Create a Customer** and a **Project**; confirm inline edit + save (WEB-338 update path).
- [ ] **Create / open an Invoice**; the builder shows the **3.9%** fee and a net figure; "Send" surfaces the `payouts_not_ready` message + a link to Settings → Payments if Stripe Connect isn't finished.
- [ ] Open a **pay link** `/pay/<jobId>` in an incognito window — the branded **embedded** payment page renders (paid / refunded / not-found / not-ready states all handled). Do a sandbox card payment if Connect is live.
- [ ] **Settings → Payments** (was "Billing & plan") shows Stripe Connect / bank setup — **no plan/tier/subscription UI anywhere** (WEB-326), no "Core/Grow" pricing.
- [ ] **Certificates**: open the editor, create an EICR/EIC; specialist certs (Solar PV / battery / G98-G99 DNO, PAT, EV, etc.) appear.
- [ ] **Tools** catalog: Calculators, Circuit Schedule, EDN, Handover pack, Service report, RAMS all open.
- [ ] **Schedule** shows jobs + project deadlines + cert re-inspection dates.
- [ ] Verify **dark mode** toggles cleanly (onyx buttons keep readable labels — WEB-307).
- [ ] Confirm the marketing "coming soon" gate is **off** (real content served), i.e. `COMING_SOON=0` took effect.

---

## 5. Migrations present in this repo but NOT applied to prod

**Do not auto-apply.** Prod migrations for `rlvypiebdocvcqitdcmf` were **hot-edited and are untracked in this repo** (WEB-316), and **migration numbers collide** — the canonical migration home is the **mobile repo** (`~/sitepilot-mobile/supabase/migrations`). Review each of these by hand, renumber to avoid collisions, and apply against prod yourself if still needed:

| File | Ticket | What it does | Risk / notes |
|---|---|---|---|
| `supabase/migrations/080_recurrence_rule.sql` | WEB-208 | Adds an RFC-5545 `rrule` column to jobs/projects for recurring records. | Additive + idempotent. **Renumber if `080` is already taken in prod.** Occurrence expansion is app-side (`src/lib/rrule.ts`), not in the migration. Needed for recurring jobs/projects to persist. |
| `supabase/migrations/090_retire_vestigial_customers.sql` | WEB-259 | Drops the vestigial `customers` table + `customer_id` columns (superseded by `contacts`). | **Destructive** (drops a table/columns). File states `customers` is empty (0 rows) — **verify 0 rows in prod before applying.** Renumber if `090` collides. Optional cleanup, not launch-blocking. |
| `supabase/migrations/web338_projects_admin_update_with_check.sql` | WEB-338 | Makes the `WITH CHECK` on the projects admin-UPDATE RLS policy explicit. | **Manual / optional defense-in-depth** — intentionally has no numeric prefix. Not a live hole (NULL `WITH CHECK` already defaults to the `USING` expression). Apply by hand if you want it explicit. |

**Never run** `supabase db push`, `supabase migration up`, `supabase functions deploy`, or `vercel deploy` from these branches. The 5 payment edge functions (`send-invoice`, `create-payment-intent`, `mint-payment-link`, `stripe-webhook`, `capture-payment`) already run the direct-to-bank 3.9% model in prod from a hot-edited deploy — redeploying from a branch would overwrite them.

---

## 6. Rollback

If anything is wrong post-deploy, set `COMING_SOON=1` (re-gate the marketing surface) and/or roll the Vercel deployment back to the previous production build in the Vercel dashboard. No DB or edge-function change is involved in this deploy, so a Vercel rollback fully reverts it.
