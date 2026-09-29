# TradePals — Manual QA Checklist

> Use this before every TestFlight build, after every Supabase migration, and after merging anything in the In Review queue. Tick boxes as you go. If a step fails, file it as an SPT issue in **Backlog** and link the line below.
>
> **Setup once before testing:**
> - Run `make smoke ENV=staging` from the repo root → must pass before any frontend tests.
> - Open these tabs and keep them visible:
>   1. Supabase Dashboard → **Logs → Edge Functions** (filter as you go)
>   2. Supabase Dashboard → **Table Editor** (`jobs`, `electricians`, `referrals`, `pending_invites`, `eicr_certificates`, `job_events`)
>   3. Stripe Dashboard (test mode) → Payments + Webhooks
>   4. Resend Dashboard → Logs
>   5. Expo Push tool (`https://expo.dev/notifications`) for token verification
> - Boot two simulators: **iPhone 17 Pro** (electrician) and **iPhone 17** (customer).
> - Have a second physical device ready for push-notification testing (the simulator can't receive real Expo pushes reliably).

---

## A. In Review tickets — verify FIRST

These are the six items waiting on tap-test (Linear snapshot 2026-04-26). Knock them out before anything else.

### A1. SPT-100 — `saveJob` deferred until book
- [ ] Open Quote tab → start a Voice Quote → land on QuoteReview → tap back/cancel.
- [ ] Open Jobs tab → confirm **no orphan row** appeared.
- [ ] Repeat with Manual Quote → back out → confirm no orphan.
- [ ] Repeat with Live Session → back out → confirm no orphan.
- [ ] Generate any quote → tap **Book This Job** → confirm row appears in Jobs with status `lead` (or correct initial status).
- [ ] **Backend verify:** `select * from jobs where electrician_id = '<your id>' order by created_at desc limit 5` — no rows for the back-outs, one row for the booking.
- [ ] Confirm push notification received on the second device (lead push).

### A2. SPT-115 — JobDetail Estimate Breakdown restyle
- [ ] Open any booked job → scroll to **Estimate Breakdown**.
- [ ] Total row reads at 14px (h3 weight), not the old heavy banner.
- [ ] A hairline divider sits above the total instead of a coloured banner block.
- [ ] Visual regression: also check on a job with very long line-item names — does the layout still hold?

### A3. SPT-105 — Apple/Google sign-in skips 6-digit verify
- [ ] Sign out → Sign In → tap **Continue with Apple** → land directly inside the app, no 6-digit screen.
- [ ] Sign out again → Sign In → tap **Continue with Google** → same: no 6-digit screen.
- [ ] Sign out again → Sign In → use **email** flow → 6-digit screen appears → tap **back arrow** at top → confirm a sign-out option is offered (not just dropping you somewhere weird).
- [ ] **Backend verify:** `select email, verification_status from electricians where id = '<id>'` — Apple/Google users land with `verification_status = 'verified'` immediately.

### A4. SPT-104 — Jobs cards stagger animation
- [ ] Force-quit the app from app switcher → relaunch → open Jobs tab.
- [ ] Cards fade + slide up in sequence (35ms per row, capped at 220ms total).
- [ ] Scroll down → scroll back up → animation does NOT re-trigger on already-rendered rows.
- [ ] On an empty Jobs list, no animation glitch — clean empty state.

### A5. SPT-106 — VerificationScreen keyboard-aware
- [ ] Settings → Verification → tap any text input field.
- [ ] Field stays visible above the keyboard (no hidden under).
- [ ] Footer button stays flush to the keyboard (no floating gap).
- [ ] Dismiss keyboard → footer returns to its rest position with safe-area padding.
- [ ] Repeat on the 6-digit code entry screen — same behaviour.

### A6. SPT-116 — `append_job_event` RPC (migration 023)
- [ ] **Pre-flight:** Confirm migration applied — Supabase SQL editor: `select proname from pg_proc where proname = 'append_job_event';` returns one row.
- [ ] Open a booked job → Send Invoice (any path: Collect Now or Payment Link).
- [ ] Open the activity timeline on JobDetail → confirm an `invoice_sent` event row now appears.
- [ ] **Backend verify:** `select event_type, created_at from job_events where job_id = '<id>' order by created_at desc` — `invoice_sent` row present.
- [ ] Re-send the invoice → another `invoice_sent` row appears (no silent dedupe unless that's intended).

---

## B. Auth & Onboarding

### B1. Email signup
- [ ] Sign up with a fresh email → **Verify Email** screen with 6-digit code.
- [ ] **Backend verify:** Resend dashboard shows the verification email delivered + Supabase `send-verification-email` function log shows `success:true`.
- [ ] Enter wrong code → clear error message, no crash.
- [ ] Enter correct code → continue to Complete Profile.
- [ ] Fill business name + contact name → continue to ANZ-style onboarding wizard.
- [ ] Walk through every step (one field per screen): pricing, services, service area, **company logo (SPT-99)**, notifications.
- [ ] Skip the optional logo step → onboarding still completes.
- [ ] Upload a logo → next step → confirm the image actually uploaded (Supabase Storage → `avatars` bucket has the file; `electricians.logo_url` populated).
- [ ] After onboarding, the help walkthrough auto-shows (only for new users — see SPT-92, may be removed).
- [ ] **Backend verify:** `select * from electricians where email = '<test email>'` row exists with all fields populated; `select * from ai_training where electrician_id = '<id>'` row exists (SPT-72 fix).

### B2. Email login (returning user)
- [ ] Sign out → sign in with same email + password → drops into the app at Quote tab.
- [ ] Help walkthrough does NOT auto-show (returning user).
- [ ] Tap the help button on any screen → walkthrough shows on demand.

### B3. Apple sign-in
- [ ] Sign out → tap **Continue with Apple** → Apple sheet → confirm.
- [ ] First-time: lands at Complete Profile (or onboarding); returning: lands in app.
- [ ] No 6-digit verification step (SPT-105).

### B4. Google sign-in
- [ ] Sign out → tap **Continue with Google** → Google sheet → confirm.
- [ ] Same expectations as Apple.

### B5. Forgot password (SPT-61)
- [ ] On Login screen → tap **Forgot password?** below Sign In button.
- [ ] Enter email → submit → success message shown.
- [ ] Check inbox → reset link arrives via Supabase Auth.
- [ ] **Backend verify:** Supabase Auth → Logs shows the recovery email request.

### B6. Privacy & Terms links (SPT-62)
- [ ] On Login screen → tap **Privacy** → opens `tradepals.co/privacy` in browser.
- [ ] Tap **Terms** → opens `tradepals.co/terms`.
- [ ] On the password-reset screen, both links also present.

### B7. Walkthrough behaviour (SPT-54 / SPT-92)
- [ ] Brand new account: walkthrough auto-shows on first app open.
- [ ] Force-quit + relaunch as same user: walkthrough does NOT auto-show.
- [ ] Tap help button anywhere: walkthrough shows.

### B8. Account deletion
- [ ] Settings → Account → Delete Account → confirm.
- [ ] App signs out, returns to Login.
- [ ] **Backend verify:** Edge function `delete-account` log shows success; `electricians` row gone; related `jobs`, `ai_training`, `eicr_certificates` rows cascade-deleted.
- [ ] Try to sign in with the same email → "no account" error.
- [ ] Sign up again with the same email → fresh account, no leftover data.

---

## C. Verification flow

- [ ] Settings → Verification → step indicator shows current state.
- [ ] Add phone number → submit → "Sent" confirmation.
- [ ] Receive SMS code → enter → step ticks off.
- [ ] Complete business details → submit → step ticks off.
- [ ] Final state: `verification_status = 'verified'` in `electricians` table.
- [ ] Verified badge appears on profile/customer view.
- [ ] Keyboard never covers an input (SPT-106).

---

## D. Quote — Voice flow

- [ ] Quote tab → **Voice Quote**.
- [ ] Tap mic → record button is **red** with mic icon, no coloured glow halo (SPT-48).
- [ ] Speak a job description (e.g. "consumer unit swap, 12-way board, two-bed flat in Camden").
- [ ] Stop → AI generates quote → land on QuoteReview.
- [ ] **Estimated Total** range card visible at top; **AI Quote** summary card below; fine-print notes anchored above the bottom bar (SPT-58).
- [ ] No line-item prices visible to customer (SPT-58).
- [ ] Inline calibration buttons (👍 / 👎 / "too high" / "too low") work and feed back into AI training (SPT-84).
- [ ] **Backend verify:** `gemini-rest-proxy` log shows the request; `ai_learning.pricing_history` updated after calibration tap.
- [ ] Tap **Book This Job** → push received, jumps to JobDetail.

---

## E. Quote — Manual flow

- [ ] Quote tab → **Manual Quote**.
- [ ] Upload 1+ photos via image picker.
- [ ] Type job description.
- [ ] Submit → AI generates quote → QuoteReview.
- [ ] **Failure path (SPT-73):** Disconnect Wi-Fi briefly to force a Gemini 503 → branched error state appears with **Try Again** button → form data preserved → reconnect → Try Again → quote generates.
- [ ] Photos uploaded to Supabase Storage (check `job-photos` bucket if exists, or wherever `gemini-config.ts` references).

---

## F. Quote — Live Session

- [ ] Quote tab → **Live Session** → camera permission prompt (allow).
- [ ] Mic permission prompt (allow).
- [ ] Camera feed appears (dark theme).
- [ ] AI greets via voice → speak back → conversation flows.
- [ ] Equipment detection highlights appear over camera frames.
- [ ] **Backend verify:** `get-session-keys` log entry; Gemini Live websocket frames flowing (browser DevTools network if proxying).
- [ ] End session → land on QuoteReview with generated quote.
- [ ] **Edge case:** Deny camera permission → graceful error, not crash.
- [ ] **Edge case:** Deny mic permission → graceful error.
- [ ] **Edge case:** Background the app mid-session → return → session reconnects or cleanly exits (don't zombie).

---

## G. Jobs list

- [ ] Jobs tab → fixed header with avatar + title + search bar.
- [ ] Tab filter: All / Active / Completed (iOS segmented control).
- [ ] Cards stagger-animate on first mount (SPT-104).
- [ ] Search bar filters rows by customer name / job title.
- [ ] Header → tap **Sort/Filter menu** (UIMenu, SPT-96) → select Sort by Date / Price → list re-orders → preference persists across app restart (AsyncStorage).
- [ ] Scroll-aware floating tab bar: scroll down → tab bar hides; scroll up → reveals (SPT-101).
- [ ] Last row clears the floating tab pill (no overlap).
- [ ] **Referred** micro-badge shows on jobs where `referred_by` is set.

---

## H. Job Detail

- [ ] Open a booked job.
- [ ] Segmented progress bar at top reflects current state (lead → quote → invoice → paid).
- [ ] Hero price card uses `Inter_500Medium 34pt`, GBP formatting.
- [ ] Sections: Invoice / Payment / Notes / Certificates collapse + expand.
- [ ] Activity timeline (SPT-86) shows chronological events.
- [ ] **Ellipsis menu (SPT-95)** → iOS UIMenu opens with: Edit, Refer, Delete, etc.
- [ ] Refer flow tested in section M.
- [ ] If referred, blue "Referred by / Referred to" card at top of scroll.
- [ ] Linked certificates show in Certificates section; tap → opens cert.
- [ ] **Estimate Breakdown** styled per SPT-115 (verified in A2).
- [ ] Resend Invoice (SPT-78) works without forcing a new quote.

---

## I. Official Quote / Invoice send

- [ ] JobDetail → **Create Official Quote** or equivalent → OfficialQuoteScreen.
- [ ] Voice fill: hold mic → speak items → AI populates line items.
- [ ] Manual edit: tap any line item → edit → confirm.
- [ ] Total updates with line item changes.
- [ ] Tap **Save & Send** → bottom sheet:
  - [ ] **Collect Now (Apple Pay)** path (SPT-68): Stripe sheet opens → tap pay → confirmation.
  - [ ] **Send Payment Link** path: customer email + SMS sent → "Did you send?" confirm prompt (SPT-76 / SPT-102).
  - [ ] **Open Payment Page** path (SPT-77): Stripe Checkout opens in-app webview.
- [ ] **Backend verify:**
  - [ ] `jobs.invoice_status` updates only AFTER Stripe checkout session AND email both succeed (SPT-76).
  - [ ] `job_events` row of type `invoice_sent` written (SPT-116).
  - [ ] Resend dashboard shows email delivery.
  - [ ] Stripe dashboard shows checkout session created.
- [ ] Invoice preview → tap back → no "Priview Error" crash (SPT-67 regression check).

---

## J. Customer guest flow (iPhone 17 simulator)

> Use the second sim. Open the electrician's link via Safari on the sim:
> `https://tradepals.co/<your-slug>` → should deep-link into TradePals as guest.
> If deep-link doesn't fire, paste `quotepilot://customer/<slug>` into the URL bar.

- [ ] Welcome screen accepts electrician slug → loads electrician profile (logo + name).
- [ ] Choose: Voice Quote / Manual Quote / Live Session.
- [ ] Each path matches electrician NewQuoteScreen visual (parity check).
- [ ] Voice Quote → record → AI quote → contact info capture → submit.
- [ ] **Backend verify:** New row in `jobs` with `electrician_id = <electrician>`, `customer_*` fields populated, no auth required (anon RLS works).
- [ ] Electrician sim receives push notification within ~5s.
- [ ] Electrician opens Jobs tab → new lead row at top.
- [ ] Customer "Request Sent" screen → New Request CTA is brand blue (SPT-74).
- [ ] Customer Inbox → list of their submitted quotes/jobs with status.
- [ ] Customer Invoice screen: amount card, breakdown, **Pay** button.
- [ ] Tap Pay → Stripe sheet (Apple Pay / Google Pay / card).
- [ ] Complete payment in Stripe test mode (use card `4242 4242 4242 4242`).
- [ ] **Backend verify:**
  - [ ] `stripe-webhook` log fires `payment_intent.succeeded`.
  - [ ] `jobs.payment_status = 'paid'`.
  - [ ] Commission deducted: `jobs.commission_amount` matches the tier (5–15%).
  - [ ] Push to electrician received: "Payment received".
  - [ ] If job was referred: `referrals.status = 'paid'`, `referrals.payout_amount` recorded, push to referrer.

---

## K. Certificates (EICR / EIC / MEIWC)

- [ ] Certs tab → search bar + iOS segmented filter (All / EICR / EIC / MEIWC).
- [ ] Tap **+** → new certificate → choose type → land on Section Hub.
- [ ] Progress tracker shows section completion %.
- [ ] **Voice Fill** path:
  - [ ] Hold mic on a section → speak field values naturally.
  - [ ] Release → AI populates fields → review.
  - [ ] **Backend verify:** `gemini-rest-proxy` log shows the structured-output request.
- [ ] **Camera Scan** path:
  - [ ] Tap camera → photograph existing paperwork → AI extracts values → fields populated.
- [ ] Section-by-section manual fill works without voice/camera.
- [ ] **Link to Job:** Bottom sheet picker with search → select a job → confirmation → cert appears in JobDetail Certificates section.
- [ ] **Review screen:** All fields editable, save draft, mark complete.
- [ ] **Export PDF:** Generates downloadable PDF with all fields rendered.
- [ ] **Live AI EICR session** (dark theme): camera + voice → real-time guidance.
- [ ] **Backend verify:** `eicr_certificates` row populated; `job_id` set if linked.

---

## L. AI Training

- [ ] Settings → Train Your AI.
- [ ] Set hourly rate → save → reflected in next quote.
- [ ] Add custom IF/THEN rule → save → next quote applies it.
- [ ] Set service area → save.
- [ ] Add certifications → save.
- [ ] Set preferred supplier → save → quote materials use that supplier.
- [ ] **Backend verify:** `ai_training` row reflects every change.
- [ ] **Test AI** screen: send test prompts → AI responds with current config applied.
- [ ] Inline calibration on QuoteReview (SPT-84): thumb up/down updates `ai_learning.pricing_history`.

---

## M. Refer a Job (SPT-41 / SPT-70 / SPT-87)

### M1. Match path (target electrician already exists)
- [ ] JobDetail → ellipsis → **Pass to another electrician** → ReferJobScreen.
- [ ] Enter email of an existing electrician (use a second test account).
- [ ] Add optional note → submit.
- [ ] **Backend verify:**
  - [ ] `jobs.electrician_id` flips to target.
  - [ ] `jobs.referred_by` set to original.
  - [ ] `referrals` row with `status = 'active'`.
  - [ ] Target receives push + email.
- [ ] Original electrician's JobDetail still shows "Referred to" card.

### M2. Invite path (target email has no account)
- [ ] Same flow but enter a brand-new email.
- [ ] **Backend verify:**
  - [ ] `pending_invites` row with `invite_token`.
  - [ ] Resend log shows magic-link email: `tradepals.co/invite/<token>`.
- [ ] Open the link in Safari on the second sim → universal link → opens TradePals → invite landing.
- [ ] Sign up through the link.
- [ ] **Backend verify:**
  - [ ] `claim-invite` edge function fires (SPT-89).
  - [ ] `referrals` row written (atomic via SPT-91 RPC).
  - [ ] Job reassigned to new account.
  - [ ] Push back to original referrer.

### M3. Commission split on payment
- [ ] Pay the referred job invoice (customer flow).
- [ ] **Backend verify:**
  - [ ] `referrals.payout_amount` = referrer's cut (default 10% of net).
  - [ ] `referrals.status = 'paid'`.
  - [ ] Stripe transfer math: invoice − platform commission − referrer cut = electrician payout.
- [ ] Open ReferralEarningsScreen → paid + pending breakdown updated.

### M4. Refund-after-payout (SPT-85)
- [ ] In Stripe dashboard → refund a paid referred job.
- [ ] **Backend verify:** Stripe transfers reversed (no silent platform loss).
- [ ] `referrals.status` updates accordingly.

---

## N. Subscription (Apple IAP)

- [ ] Settings → Subscription → tier list (Free / Starter / Pro).
- [ ] Tap a paid tier → Apple sandbox purchase sheet.
- [ ] Complete sandbox purchase → tier reflected in app.
- [ ] **Backend verify:** `validate-receipt` edge function log shows valid receipt; `electricians.subscription_tier` updated.
- [ ] Hit free tier limit (5 quotes) → next quote shows PaywallScreen.
- [ ] Restore Purchases works.

---

## O. Push notifications

- [ ] Allow notifications on first prompt.
- [ ] **Backend verify:** `push_tokens` row written for the device.
- [ ] Send a test push from `expo.dev/notifications` to that token → received.
- [ ] Tap the push → app deep-links to the right screen (lead → JobDetail, paid → JobDetail Payment section).
- [ ] **Edge case:** Deny notifications on first prompt → app still works → re-enable from Settings → token registers.

---

## P. Deep linking

- [ ] Cold-start app from `tradepals.co/<slug>` link → CustomerWelcome with electrician loaded.
- [ ] From `tradepals.co/invite/<token>` → Invite landing screen.
- [ ] From `quotepilot://job/<id>` → JobDetail (electrician must be signed in).
- [ ] Universal Links: tap a tradepals.co link in Mail/Messages → opens app, not Safari (SPT-87).

---

## Q. Settings & Profile polish

- [ ] Profile avatar appears top-left on every tab root (Quote, Certs, Jobs, Support).
- [ ] Tap avatar → Settings stack pushes.
- [ ] Edit Details → change company name → save → reflected in tab headers + customer-facing pages.
- [ ] Upload company image → reflected immediately on avatar.
- [ ] Settings → Support is now nested (SPT-70: Referrals replaced Support in primary nav).
- [ ] Support screen reached via Settings has chevron-back IconButton (SPT-118).

---

## R. Cross-cutting failure modes

These are the bugs you'll never find by happy-path tapping. Try each on at least one critical screen:

- [ ] **Airplane mode mid-quote-generation** → graceful retry, not hang.
- [ ] **Airplane mode mid-Stripe-checkout** → clear error, no double-charge on retry.
- [ ] **Cold start with expired auth** → either silent refresh or clean redirect to Login (no white screen).
- [ ] **Background app mid-Live-Session** → return after 30s → session cleanly reconnects or exits.
- [ ] **Force-quit during invoice send** → state on JobDetail accurately reflects what actually happened (no "Sent" lie if Stripe never got it — SPT-76).
- [ ] **Two users acting on the same job** (e.g. customer paying while electrician edits) → realtime updates or last-write-wins, no corruption.
- [ ] **Permission denial paths**: deny camera, mic, notifications, photo library at first prompt → app degrades gracefully with clear messaging.
- [ ] **RLS isolation:** Sign in as electrician A, query electrician B's jobs in Supabase SQL editor with A's JWT → empty result, not error or leak.
- [ ] **Idempotency:** Re-send the same invoice twice in quick succession → no duplicate Stripe sessions or duplicate `job_events` (unless intentional).
- [ ] **Migration sanity:** `select count(*) from pg_proc where proname in ('append_job_event', 'claim_referral_atomic');` returns 2.

---

## S. Final smoke before TestFlight

- [ ] `make smoke ENV=staging` → all green.
- [ ] `npx expo prebuild --platform ios` clean (no warnings).
- [ ] Xcode Archive succeeds.
- [ ] Upload to TestFlight via Xcode Organizer (NOT EAS).
- [ ] Install on a physical device → repeat sections A, D, F, J, M3, N (the ones that need real hardware: Apple Pay, push, IAP, deep links).

---

## How to use this checklist

- Copy this file into a new draft (`QA_<DATE>.md`) for each test session — keep the master clean.
- Tick boxes inline (`- [x]`).
- For any failure: open SPT issue in **Backlog**, paste the section anchor + repro steps, link from this checklist.
- After every TestFlight build, archive the completed checklist as evidence.
