# /how-it-works — copy spec
Status: draft, authored by the marketing-site-v2 copy workflow 2026-07-30; adversarially fact-checked and corrected the same day (see Corrections log at the foot of this file)
Purpose: Show a stranger one real electrical job travelling all the way through TradePals, enquiry to money in the bank, so they can picture their own week in it and see which surface does which half.
Primary CTA: Get started free -> https://app.tradepals.co/signup

Secondary CTA (everywhere the primary appears): Try the live demo -> /demo

## Metadata
title: How TradePals works: one job, enquiry to paid
description: See one electrical job move through TradePals: enquiry in the Inbox, quote, schedule, certificate, invoice, card payment, money in your bank. Free to use.

---

## Section 1 — Hero  [layout: hero, light ground #f6f7f9, no image on the left, one wide app screenshot below the copy]
H1: One job, from the first email to the money in your bank.
Sub: This is the whole route through TradePals. Ten steps, in the order the software actually does them. The office runs on the web. The field runs on the phone. Both are looking at the same job record.
Body: Nothing below is a plan for a future version. Every step is a screen that exists in the product today.
Detail:
- Buttons: `Get started free` (onyx) · `Try the live demo` (white, faint border)
- Under the buttons, one line of small muted text: Free to use. 3.9% only when an invoice is paid through the app.
Visual: `public/screenshots/app-dashboard-jobs-desktop.png` — the Jobs list, full width, cropped to a 16:9 band under the copy. It is the one screen every step in this page eventually writes to.
Evidence: PLATFORM_FEE_RATE = 0.039 — `src/lib/fees.ts:11`. Signup URL — `src/lib/links.ts:24`. Demo route exists — `src/app/demo/page.tsx:3-5` (redirects to `/demo/jobs`).
Note for the implementation agent: the page's ten STEPS are not the same list as the job's stages. The job pipeline is eleven settable stages (`src/lib/jobs-types.ts:24-35`) and is quoted in Section 6 only. Do not label the hero's ten steps as "ten stages".

---

## Section 2 — Two surfaces, one record  [layout: 2-col, white cards on the light ground]
H2: The office runs on the web, the field runs on the phone.
Body: Both surfaces read and write the same job on the same database. Add a note on site and it appears in the office Inbox under that job's thread. Change a job at the desk and the phone has it the next time the engineer opens their list. There is no export, no sync button and no second version of the truth.
Detail:
- Card 1 title: The web Control Center
  Card 1 subtitle: app.tradepals.co. Inbox, schedule, jobs, projects, customers, tools, certificates, documents, quotes, invoices, money, team, reporting. This is where the business is run.
- Card 2 title: The iPhone app
  Card 2 subtitle: The jobs you are assigned, their status, notes and photos as you go, and the certificate filled on site. The office side — quoting, invoicing, money — is done on the web.
- Small print under the pair: Android is not launched yet.
Visual: Two stacked screenshots side by side. Left: `public/screenshots/app-dashboard-inbox-desktop.png`. Right: a NEW phone screenshot from the LIVE App Store build (see Assets note below) — do not use `public/mockups/*-portrait.png`, they are pre-rebrand and off-palette.
Evidence: Shared backend, one schema, different frontends — `CLAUDE.md:3`. A note added on the phone surfaces in the web Inbox thread — `/Users/admin/sitepilot-mobile/src/screens/JobDetailScreen.tsx:31` (`updateJobNotes`), read back into the thread at `src/lib/inbox.ts:295-311`. Phone re-reads its job list on focus — `/Users/admin/sitepilot-mobile/src/screens/JobsListScreen.tsx:188-190` (branch `main`). Web pushes live row changes — `src/app/dashboard/schedule/page.tsx:40` (`RealtimeRefresh subs=[{table:"jobs"}]`). Android listing not live — `src/lib/links.ts:9-15`. Web surfaces list — `src/app/dashboard/assistant/actions.ts:79-104`.
Do NOT write, and here is why:
- Do not enumerate the phone's tabs, and do not write "no money, no quoting, no invoicing on the phone". The four-tab field-only IA (Today · Certs · Team · Settings) and the SPT-485 removal of money/quoting/invoicing exist ONLY on the unmerged branch `rafaeljvj22/spt-487-mobile-remove-all-referral-lead-passing-code-field-only-app` (`App.tsx:249-278`). Mobile `main` still ships Home (the quote stack) · Jobs · Certs · Network (`main:App.tsx:469-480`), main's HEAD is 2026-05-29 and `app.json` is on buildNumber 29, so the app a reader downloads today does not match that description. See Open question 1.
- Do not write "change a status at the desk and it is on the engineer's phone" as a live push. The phone's realtime subscription filters `electrician_id=eq.${user.id}` (`main:src/screens/JobsListScreen.tsx:206-220`), and an employee's assigned jobs carry the OWNER's `electrician_id` (`src/lib/jobs.ts:19-23`), so an employee is not pushed to — they get it on the focus re-read. The copy above is written to that limit.

---

## Section 3 — Step 1  [layout: step row, screenshot left, copy right]
H2: The enquiry lands in your Inbox.
Eyebrow: Step 1 · Web
Body: Connect the Gmail account the work comes into. TradePals reads that mailbox live and groups everything by job, so a customer's emails and your team's site notes sit in one thread instead of two systems. If the sender is already a customer with one open job, the email attaches to that job on its own. If it could be two jobs, or none, it drops into a "Needs linking" queue so nothing quietly disappears.
Detail:
- Small caption under the shot: One thread per job. Emails and notes in the same timeline.
- SPARK can: reply on a thread, mark a thread read, mark the whole inbox read, link an email to a job.
Visual: `public/features/inbox.png` — a real thread crop showing an inbound customer email asking for an EICR. Already on-palette.
Evidence: Gmail connect button — `src/components/dashboard/InboxView.tsx:971-984`. Live-fetched, not stored — `src/app/dashboard/inbox/link-actions.ts:122-124`. Gmail backend live in prod — edge functions `gmail-auth-url`, `gmail-oauth-callback`, `gmail-messages`, `gmail-send`, `gmail-modify`, `gmail-attachment`, all ACTIVE on project `rlvypiebdocvcqitdcmf` (verified 2026-07-30). One thread per job, emails plus notes interleaved — `src/lib/inbox.ts:13-34`, `src/lib/inbox.ts:279-326`. Auto-attach on a single open job — `src/app/dashboard/inbox/link-actions.ts:209-224`. Needs-linking queue — `src/app/dashboard/inbox/link-actions.ts:229` and `src/components/dashboard/InboxView.tsx:759`. Bulk recovery — `src/app/dashboard/inbox/link-actions.ts:250`. SPARK's inbox actions — `src/app/dashboard/assistant/actions.ts:161-167`.
Do NOT write: "SPARK can read the inbox." SPARK has no inbox read tool. `READ_TOOLS = ["search","get_record"]` (`src/app/dashboard/assistant/actions.ts:108`) and `search` covers only `jobs|invoices|quotes|customers|projects|certificates|staff|documents` (`:288`). Gmail is a write/act surface for SPARK, not a read surface.
Do NOT write: Outlook. Only Gmail is wired.

---

## Section 4 — Step 2  [layout: step row, copy left, screenshot right]
H2: The email becomes a job.
Eyebrow: Step 2 · Web
Body: On the email, choose Create job from email. One screen opens with the customer and the job already started from the message: the sender's name and email address, the subject as the job title, the message as the description. Add the address from the built-in lookup, pick who is doing it, and press create. You land on the job record, and the email you started from is attached to it.
Detail:
- The screen's sections, in order: Customer · Job · Assign to · Documents · Prepare an invoice (optional)
- The address field is a real address lookup, so the job carries coordinates and shows on its map.
- SPARK can: open a job off an email and attach the email to it, or link an email to a job that already exists.
- You confirm: SPARK proposes the action and shows the details. It only runs when you press Confirm.
Visual: A NEW screenshot of the "New job from email" modal (`JobSetupModal`) over the Inbox. Nothing existing captures it.
Evidence: Menu item — `src/components/dashboard/InboxView.tsx:1151`, handler at `:683-696`. Guided one-screen flow and its section order — `src/components/dashboard/JobSetupModal.tsx:39-44`; the section headings in order at `:167`, `:202`, `:221`, `:235`, `:258`. Seeded from the email — `src/components/dashboard/JobSetupModal.tsx:47-53`. Assign, coordinates, then link the source email — `src/components/dashboard/JobSetupModal.tsx:131-143`. Address lookup carries coordinates — `src/components/dashboard/JobSetupModal.tsx:11-12`, persisted at `:132-134`. SPARK tools `create_job_from_email` and `link_email_to_job` — `src/app/dashboard/assistant/actions.ts:166-167`. Confirm gate — `src/components/dashboard/AssistantChat.tsx:334-346`.
Do NOT write, and here is why:
- Do not say the address or the assignment arrive pre-filled. `JobSetupModal.tsx:47-57` seeds name, email, job title and description only; `address`, `phone` and `assigneeId` all start empty.
- Do not say the "body" becomes the description. It is the message snippet (`:53`, `email.snippet`).
- Do not say SPARK creates the job with the customer and job details filled in. `create_job_from_email` calls `createEmptyJob()` and then links the email (`src/app/dashboard/assistant/actions.ts:1050-1067`); the tool's own description says "creates a blank job and links the email to it" (`:346`). Filling the details from the message is the by-hand flow above.

---

## Section 5 — Step 3  [layout: step row, screenshot left, copy right]
H2: The quote gets built by speaking or by typing.
Eyebrow: Step 3 · Web
Body: Open the quote and type the lines, or press Record voice, describe the job the way you would to a mate, then press Autofill with AI. It comes back as labour lines and material lines with quantities and prices you can edit. For parts on their own, say "two double sockets, twenty metres of 2.5 twin and earth, one 32 amp RCBO" and they arrive as priced lines. Nothing is sent yet.
Detail:
- Before you send, the quote shows the total, the TradePals fee at 3.9%, and what you receive.
- Small print, exact words: The 3.9% fee is only taken when the customer pays through TradePals.
- SPARK can: create the quote, patch it field by field.
Visual: `public/screenshots/app-dashboard-quotes-new-desktop.png` — the quote builder with the Record voice and Autofill with AI buttons in the header.
Evidence: Header voice and autofill cluster wired to the quote draft — `src/components/dashboard/NewQuote.tsx:68-106`, buttons at `src/components/dashboard/NewQuote.tsx:155`, labels at `src/components/dashboard/ToolAssist.tsx:191-214`. Draft generated from voice or text — `src/app/dashboard/quotes/actions.ts:95-107`; labour and material lines split back into editable qty × unit price — `src/components/dashboard/NewQuote.tsx:83-100`. Parts by voice — `src/components/dashboard/VoiceMaterials.tsx:8-13`, used at `src/components/dashboard/QuoteEditor.tsx:151`, parsed at `src/app/dashboard/quotes/actions.ts:171-176`. Fee, net and the exact small print — `src/components/dashboard/NewQuote.tsx:267-277` (the sentence itself at `:276`). Fee rate — `src/lib/fees.ts:11`. SPARK tools `create_quote` and `patch_quote` — `src/app/dashboard/assistant/actions.ts:111`, `:186`.
Note: the prices the AI returns are typical UK trade prices for the electrician to adjust, not a live supplier feed (`src/app/dashboard/quotes/actions.ts:171-174`). Do not imply live supplier pricing. Parts ordering is not built at all — it is roadmap only and must not appear on this page.

---

## Section 6 — Step 4  [layout: step row, copy left, screenshot right]
H2: The quote goes out, and the answer comes back however the customer likes.
Eyebrow: Step 4 · Web
Body: Save the official quote and the job moves to Quoted, with "Official quote saved" on its timeline. Send it and the customer gets it by email. There is no portal for them to register for and no chat thread to keep an eye on. They ring you, or they reply, and you move the job on. That is deliberate: the customer should not have to learn your software to say yes.
Detail:
- Job stages, in order: New · Quoted · Scheduled · On the way · On site · In progress · Awaiting parts · Completed · Invoiced · Paid. Cancelled sits off the pipeline.
- SPARK can: send the quote, set the job's stage.
Visual: `public/hero/job-detail.png` — the job record with its stage and timeline. Crop to the stage row and the first two timeline entries.
Evidence: Saving the official quote sets `work_status: "quoted"` and appends the "Official quote saved" timeline event — `src/app/dashboard/quotes/actions.ts:62-74`. Email send via the `send-quote` edge function — `src/app/dashboard/quotes/actions.ts:280-310`; `send-quote` is ACTIVE in prod on `rlvypiebdocvcqitdcmf` (verified 2026-07-30). The stage list, with no "accepted" stage and no customer login — `src/lib/jobs-types.ts:24-35`, `:51-54`. Timeline reads — `src/lib/jobs.ts:310-320`. SPARK tools `send_quote`, `set_job_status` — `src/app/dashboard/assistant/actions.ts:118`, `:126`.
Do NOT write: "the send is written into its timeline." `sendQuote` writes no stage and no timeline event — it emails and records a `quote_sent` analytics event only (`src/app/dashboard/quotes/actions.ts:305-309`). The stage change and the timeline entry belong to the SAVE, which is what the copy above says.
Note: Invoiced and Paid are only selectable by someone who can see money (`src/lib/jobs-types.ts:56-59`). The list above is the owner's view.

---

## Section 7 — Step 5  [layout: step row, screenshot left, copy right]
H2: It goes on the calendar with a name against it.
Eyebrow: Step 5 · Web
Body: Drag the job from the unscheduled rail onto the day. Drag the bottom edge to set how long it will take. Slots snap to fifteen minutes and the block shows its start and finish. Click the avatar on the block to hand it to an engineer. Each engineer gets a private calendar link they can subscribe to in Google, Apple or Outlook, so the day shows up next to everything else in their life.
Detail:
- Every engineer has their own colour on the calendar, so a week reads at a glance.
- Project deadlines and certificate re-inspection dates sit on the same calendar, read-only.
- A staff member sees only the jobs assigned to them, and no job values. That is enforced on the server: the money columns are not even read for them.
- SPARK can: schedule the job, reassign it.
Visual: `public/features/schedule.png` — the week grid with coloured engineer blocks. Already on-palette.
Evidence: Drag to move, drag to set duration, 15-minute snap, start-finish label — `src/components/dashboard/ScheduleView.tsx:26-33`. Assign from the block — `src/components/dashboard/ScheduleView.tsx:98-125`. Per-engineer colour — `src/components/dashboard/ScheduleView.tsx:61-68`. Calendar feed: token issued per user (`src/app/dashboard/schedule/page.tsx:25-28`), rotatable (`src/app/dashboard/schedule/actions.ts:8-16`), served as iCalendar at `src/app/api/schedule/[token]/route.ts:1-44`, subscribe UI at `src/components/dashboard/ScheduleView.tsx:480` → `SubscribeMenu`. The `calendar_token` column and the `rotate_calendar_token` / `schedule_feed` functions are all present in prod `rlvypiebdocvcqitdcmf` (verified 2026-07-30 — the "null until migration 066 is applied" comment at `schedule/page.tsx:25` is stale). Deadlines and re-inspections on the same calendar — `src/app/dashboard/schedule/page.tsx:31-34`, `src/components/dashboard/ScheduleView.tsx:39-42`. Staff see only their own jobs — `src/app/dashboard/schedule/page.tsx:16-18`, `src/lib/jobs.ts:16-24`. Money hidden in the read, not the UI — `src/lib/jobs.ts:132-147`, `:199`; the write-side trigger `jobs_guard_mutation` on `public.jobs` is live and enabled in prod (verified 2026-07-30), documented at `CLAUDE.md:71`. Employee default access bundle — `src/lib/team-types.ts:95-102`. SPARK tools `schedule_job`, `reassign_job` — `src/app/dashboard/assistant/actions.ts:119-121`.

---

## Section 8 — Step 6  [layout: step row, copy left, phone screenshot right]
H2: The work happens, and the record fills itself in.
Eyebrow: Step 6 · Phone and web
Body: On site the engineer opens the job on their phone, reads what the customer asked for and adds notes as they go. Those notes come back into the office Inbox under that job's thread, so nobody has to ask how it went. Back at the desk, before and after photos with a caption of what was done attach to the same job.
Detail:
- Small caption: Notes on the phone. Photo pairs on the record. One job, one history.
- SPARK can: add a note to the job, reply on the job thread.
Visual: Left, a NEW phone screenshot of a job's notes, shot from the LIVE App Store build. Right, `public/hero/job-detail.png` cropped to the proof-of-work photo pairs.
Evidence: Notes written from the phone — `/Users/admin/sitepilot-mobile/src/screens/JobDetailScreen.tsx:31` and the commit path at `:463-477` (present on `main` too, at `main:31` and `main:855`). Same notes surfaced in the web Inbox timeline — `src/lib/inbox.ts:295-326`. Before and after photo pairs with a caption — `src/components/dashboard/JobProofOfWork.tsx:10-15`, stored at `src/app/dashboard/jobs/actions.ts:91-105`, signed for display at `src/lib/jobs.ts:241-263`. SPARK tools `add_job_note`, `reply_on_job` — `src/app/dashboard/assistant/actions.ts:136`, `:122`.
Gap: general job photos are captured on the web, not the phone — the phone's camera is used for certificates. Copy above is written to that limit; do not widen it.
Gap: a note written on the phone lands in the quote's notes field and is shown in the Inbox thread dated at the JOB's created_at, not at the moment it was written (`src/lib/inbox.ts:295-311`). Do not claim a per-note timestamp for phone notes. Notes authored on the web carry their own time and author (`:313-326`).

---

## Section 9 — Step 7  [layout: step row, screenshot left, copy right — the longest step, this is the differentiator]
H2: The certificate gets filled on site, not at the kitchen table.
Eyebrow: Step 7 · Phone and web
Body: Pick the certificate the job needs. Then either talk through the installation and press Autofill with AI, or photograph the board, the circuit labels and any paperwork, several photos at once, and let it read them together. It drafts the header details, a row per way on the consumer unit for the schedule of test results, and the observations coded C1, C2, C3 and FI. You check every field, correct what it got wrong, and set it complete. Nothing is issued in your name that you have not read.
Detail:
- Certificates in the app, by name: EIC · EICR · Minor Works · PAT · Fire alarm (BS 5839) · Emergency lighting (BS 5266) · EV charger · Solar PV · Battery storage · G98/G99 DNO notification
- The certificate hangs off the live job record, not a separate forms library. Open the job and it is listed there.
- When the job is done, bundle its completed certificates and saved test-result and RAMS files into one branded handover pack for the client.
- Also on the tool shelf: schedule of test results, circuit schedule, RAMS, danger notification, service and callout report, and the design calculators.
- SPARK can: set a certificate's status, link a certificate to the job, unlink it.
Visual: `public/hero/certificate.png` for the editor, and `public/screenshots/app-dashboard-tools-desktop.png` for the shelf. A NEW phone screenshot of the certificate camera scan would strengthen the "on site" claim.
Evidence: The certificate types and their standards — `src/app/dashboard/tools/page.tsx:59-68`. Voice and multi-photo autofill, and exactly what it drafts, including one row per circuit/way and the C1/C2/C3/FI observations — `src/app/dashboard/certificates/actions.ts:452-495` (the instruction to the model at `:474` and `:476`); the specialist-type version — `:515-537`. The buttons and their labels — `src/components/dashboard/CertHeaderActions.tsx:74-127`, `src/components/dashboard/ToolAssist.tsx:191-243`; wired at `src/components/dashboard/CertificateEditor.tsx:200-205` and `src/components/dashboard/SpecialistCertEditor.tsx:118-124`. "Set it complete" — `CertStatus = "in_progress" | "completed"`, `src/lib/certificates-types.ts:14`. On the phone: the certificate voice-capture and camera-scan screens are on `main`, not only on a branch — `/Users/admin/sitepilot-mobile/main:App.tsx:114-116`, `:340-351`. Linked to the job — `src/app/dashboard/jobs/actions.ts:138`, read at `src/lib/jobs.ts:322-333`. Handover pack — `src/app/dashboard/tools/page.tsx:123`, `src/app/dashboard/tools/handover/page.tsx:9-10`. Other tools — `src/app/dashboard/tools/page.tsx:74-118`. SPARK tools `set_certificate_status`, `link_cert_to_job`, `unlink_cert_from_job` — `src/app/dashboard/assistant/actions.ts:157`, `:134-135`.
Note for the implementation agent: never put a number on the certificate list. Name the types, count nothing. A competitor ships far more forms than we do; the argument here is the layer above the form, never the tally.
Note: the multimodal autofill drafts. It does not sign, issue or certify anything. Keep "you check every field" in the copy — it is both true and the point.

---

## Section 10 — Step 8  [layout: step row, copy left, screenshot right]
H2: The invoice follows the quote.
Eyebrow: Step 8 · Web
Body: Once your bank is connected, mark the job complete and the invoice goes out on its own, carrying the amount from the quote. Do it by hand if you would rather, and the builder shows you the finished PDF as you edit, the real document rather than a preview of it. The customer gets the PDF attached, the lines itemised in the email, and a link to pay. The amount is always worked out on our server from the job, never taken from the browser.
Detail:
- Before you send, the invoice shows the total, the TradePals fee at 3.9%, and what you receive.
- SPARK can: draft the invoice, edit it, send it, mark it paid, mark the job complete.
- You confirm: every one of those runs only after you press Confirm.
Visual: `public/hero/invoice.png` — the invoice builder with the live PDF alongside it. Or `public/screenshots/app-dashboard-invoices-new-desktop.png`.
Evidence: Auto-send on completion — `src/app/dashboard/jobs/actions.ts:470-477`. Amount derived server-side from the job, never the client — `src/app/dashboard/invoices/actions.ts:22-29`, `:61-63`. PDF generated, attached, and stored — `:75-105`. Itemised lines in the email body — `:79-81`, `:124-126`. Live preview is the real artifact — `src/app/dashboard/invoices/actions.ts:283-291`. Fee and net shown pre-send, and the small print — `src/components/dashboard/InvoiceBuilder.tsx:435-447`. `send-invoice` is ACTIVE in prod on `rlvypiebdocvcqitdcmf` (verified 2026-07-30). SPARK tools `create_invoice`, `edit_invoice`, `send_invoice`, `mark_invoice_paid`, `mark_complete` — `src/app/dashboard/assistant/actions.ts:110`, `:156`, `:114-117`.
Why "Once your bank is connected": the auto-send is best-effort and no-ops when there is no amount, no customer email, it was already sent, or the firm has no payout-ready Stripe Connect account — that last case returns `payouts_not_ready` (`src/app/dashboard/invoices/actions.ts:129-147`; the edge function's pre-flight check is in prod `create-payment-intent` / `send-invoice`). Do not write "the invoice always goes out" without that condition.
Do NOT write voice-to-invoice on this page, even though the code supports it. See Open question 2.

---

## Section 11 — Step 9  [layout: step row, screenshot left, copy right]
H2: The customer pays by card without leaving the page.
Eyebrow: Step 9 · Customer
Body: The pay link opens a plain page with a card field on it. No account to create, no password, no redirect to somebody else's checkout — the card form is on the page, so they finish where they started. Your firm is the merchant on the charge, so your business name is what shows on their card statement and on the receipt. When the payment clears, the invoice marks itself paid and the job moves to Paid. If they hand you cash or do a bank transfer instead, you mark it paid yourself.
Detail:
- The page handles every state honestly: payable, already paid, refunded, link not found, bank not connected yet.
Build note, not copy: blue #007AFF may appear on the Pay action in this section's screenshot and in the fee figures of Section 12, and nowhere else on the page.
Visual: A NEW screenshot of `/pay/<id>` with the card field. `src/app/pay/[id]/EmbeddedPayment.tsx` renders it; nothing existing captures it.
Evidence: Embedded card payment on our own page rather than a redirect to Stripe-hosted checkout — `src/app/pay/[id]/page.tsx:14-22`, `src/app/pay/[id]/EmbeddedPayment.tsx:3-20`. Every state — the union at `src/app/pay/[id]/EmbeddedPayment.tsx:68-83`, mapped from the response at `:153-160`. Confirmation arrives through the webhook, the page never marks anything paid itself — `src/app/pay/[id]/EmbeddedPayment.tsx:18-20`; `stripe-webhook` is ACTIVE in prod on `rlvypiebdocvcqitdcmf` (verified 2026-07-30). Your firm is the merchant on the charge, and its name is pushed onto the connected Stripe account's `business_profile.name` and statement descriptor on every payment — prod `create-payment-intent` v43, the `on_behalf_of` block and `syncBusinessProfileName` (verified 2026-07-30). Paid out-of-band path — `src/app/dashboard/invoices/actions.ts:182-195`, and the job stage write at `src/app/dashboard/jobs/actions.ts:522-543`.
Do NOT write, and here is why:
- Do not write "on your page" or "with your business name on it". The page is on tradepals.co and it renders a neutral TradePals shell. `EmbeddedPayment.tsx:140-146` reads `businessName` / `logoUrl` out of the edge function's response, but prod `create-payment-intent` v43 returns only `{ clientSecret, paymentIntentId }`, so both are always null and the footer reads "TradePals · tradepals.co" (`:187`). The component's own note says exactly this at `:24-28`. The branding that IS real is the card statement and the receipt, which is what the copy above claims. See Open question 3.

---

## Section 12 — Step 10  [layout: onyx stat panel, full width, the one blue figure on the page]
H2: The money goes to your bank, and we take 3.9%.
Eyebrow: Step 10 · Money
Body: Payments settle straight into the firm's own bank account. We are not a middleman holding your takings for a week. The fee comes off at that moment. There is no monthly bill, no per-seat fee and no charge for a quiet month. Connect the bank once in Settings, then never think about it again.
Detail:
- Three figures across the panel: `£0 a month` · `3.9% when an invoice is paid through the app` (this figure in blue) · `£0 per extra person`
- Exact line to carry, the same words the app uses: The 3.9% fee is only taken when the customer pays through TradePals.
- One line under the figures: Every feature is included for everyone. There are no plans and no tiers to compare.
- The Money page shows what came in, what you earned, what is available to pay out and what is still outstanding.
Visual: `public/screenshots/app-dashboard-money-desktop.png` inside the onyx panel, or no image at all — the figures are the visual.
Evidence: Fee rate — `src/lib/fees.ts:11`, matching the edge-function constant `PLATFORM_FEE_RATE = 0.039` in prod `create-payment-intent`'s `_shared/fees.ts` (verified 2026-07-30). Settles direct to the electrician's bank via destination charges — `src/app/dashboard/money/page.tsx:47-49`, and `transfer_data.destination` in prod `create-payment-intent`. Bank connected once in Settings, and the states it reports — `src/app/dashboard/settings/billing/page.tsx:29-44`, `src/components/dashboard/ConnectOnboarding.tsx:32-36`. No plans or tiers anywhere — `src/app/dashboard/settings/billing/page.tsx:9-11`, `CLAUDE.md:70`. Exact fee sentence — `src/components/dashboard/InvoiceBuilder.tsx:445`. Money page figures — `src/lib/finances.ts:16-22`, `src/app/dashboard/money/page.tsx:52-56` (money in · your earnings · available to pay out) and `:58-70` (unpaid invoices · cash flow this month).
Do NOT write "nothing else is ever charged". Keep it present tense, as above. A base-plus-per-seat team price is a live internal proposal, so an unbounded "ever" is a promise the company has not made.
Do NOT write "free plan", "free tier" or "even on the free plan" anywhere. There are no plans and no tiers at all (WEB-326). The sanctioned phrasing is "included for everyone, no seat fees".

---

## Section 13 — SPARK  [layout: onyx panel with a chat crop]
H2: SPARK can do most of that for you, and it always asks first.
Body: SPARK is the assistant that sits over the whole account. Ask it in plain words. It can create the job, build the quote, book the engineer, send the invoice, mark it paid, write the note. Around seventy things it can change, all of them things you could do yourself in the app. Before it changes anything it shows you what it is about to do and waits. You press Confirm, or you press Cancel.
Detail:
- It runs the same code you do, so your own permissions still apply. It cannot do anything on your account that your account cannot do.
- When it acts, it takes you to the real editable page, not a read-only summary, so you can see the change where you would have made it.
- It never starts on its own. Nothing runs in the background, nothing reads your email unless you turn that on.
- Paying money out is the one action it treats as serious, and it asks accordingly.
Visual: `public/screenshots/app-dashboard-assistant-desktop.png` — the real assistant. Do NOT use `public/features/spark.png`: it shows SPARK sending a text message, and there is no SMS action in the registry (see Open question 4).
Evidence: The action registry — `src/app/dashboard/assistant/actions.ts:107-188`; 70 write tools counted in `ACTION_TOOLS` (`:110-187`, less the eight section comments at `:124`, `:137`, `:151`, `:155`, `:160`, `:168`, `:175`, `:185`), which is what "around seventy" rests on. Reads are separate from writes — `:108-109`. Every write runs only on an explicit Confirm — `src/components/dashboard/AssistantChat.tsx:78-82`, `:334-346`. Runs through the same server actions, bounded by permissions and RLS — `src/app/dashboard/assistant/actions.ts:529-539`. Payout treated as live money with a strong confirm — `:356`; the same line records what SPARK is not allowed to do at all (change password, delete account, API keys, Stripe bank onboarding) at `:357`. Non-modal, user-opened only, closes on the X — `CLAUDE.md:34`, `:56`.
Note: "around seventy" is the honest number and it is exact today. If `ACTION_TOOLS` grows, do not restate the figure without recounting it.

---

## Section 14 — The record  [layout: 3-up grid of small white cards, or a single timeline graphic]
H2: At the end of it, one job holds the whole story.
Body: The enquiry that started it. The quote you saved and sent. Who did the work and how long it took. The notes from site and the photos. The certificate. The invoice and the payment. It is all on one record, in order, because every step above wrote to the same place instead of to a folder, a spreadsheet and a WhatsApp thread.
Detail:
- Card 1: Job milestones are timestamped on the job's own timeline.
- Card 2: The customer's other jobs, documents and certificates hang off the same customer record.
- Card 3: Handover packs, reporting and your accounts software all read from it. Xero, QuickBooks and FreeAgent are the accounting connections we have.
Visual: `public/hero/job-detail.png` at full width, uncropped.
Evidence: Timeline events — `src/lib/jobs.ts:310-320`, written by `append_job_event` at `src/app/dashboard/quotes/actions.ts:70-74` and `src/app/dashboard/jobs/actions.ts:464-468`, `:512-517`, `:535-540`. Job record contents — `src/lib/jobs.ts:264-293`. Linked certificates on the job — `src/lib/jobs.ts:322-333`. Accounting integrations, exactly three — `src/lib/integrations-types.ts:2`, `:13-15`; the prod push functions `push-to-xero`, `push-to-quickbooks`, `push-to-freeagent` are ACTIVE (verified 2026-07-30). Handover pack — `src/app/dashboard/tools/handover/page.tsx:9-10`.
Do NOT write "every change is timestamped". The timeline carries the milestone events the app appends (quote saved, job completed, invoiced, paid, and the rest of `append_job_event`'s call sites) — it is not a field-level audit log. Card 1 above is written to that limit.
Do NOT write "50+ integrations". Three exist, and they are named above.

---

## Section 15 — Final CTA  [layout: onyx panel, centred]
H2: Run your next job through it and see.
Body: Signing up is free and there is nothing to cancel. If you would rather look before you type anything, the demo is the real app with example jobs already in it.
Detail:
- Buttons: `Get started free` (white on onyx) · `Try the live demo` (outline)
- One line under: Free to use. 3.9% only when an invoice is paid through the app. No seat fees.
Visual: None.
Evidence: Fee — `src/lib/fees.ts:11`. No plans or tiers — `CLAUDE.md:70`, `src/app/dashboard/settings/billing/page.tsx:9-11`. Demo route — `src/app/demo/page.tsx:3-5`, the real control-center shell seeded with fixture data at `src/app/demo/layout.tsx:8-27`.
Do NOT write "a full account with real jobs in it". The demo is the real shell on fixture data (`DEMO_CTX` from `src/lib/demo-data`), and only Jobs, Customers, Schedule and Tools are mirrored (`src/app/demo/`); every other route lands on the sign-up card at `src/app/demo/[...rest]/page.tsx:7-12`. "The real app with example jobs already in it" is the accurate version.

---

## Assets needed that do not exist yet
| Section | Shot | Why nothing existing works |
|---|---|---|
| 2, 6 | Phone: the job list, and a job's notes on it | `public/mockups/*-portrait.png` are pre-rebrand, use green and orange, and show a quote-by-voice flow that is being removed from the phone. ⛔ Shoot these from the LIVE App Store build, not from `rafaeljvj22/spt-487-…` — that branch's four-tab IA is unmerged and unreleased (see Open question 1) |
| 4 | The "New job from email" modal over the Inbox | No screenshot of `JobSetupModal` exists |
| 9 | `/pay/<id>` with the card field | No screenshot of the customer payment page exists. Shoot it as it renders today (neutral TradePals shell) — do not mock the electrician's logo onto it |
| 7 | Phone: the certificate camera scan | Strengthens "on site"; optional. This flow IS on mobile `main`, so it can be shot from the live build |

## Open questions for the founder
1. **The phone copy is written to the app that is on the App Store, not to the rebuild.** The field-only four-tab IA (Today · Certs · Team · Settings) and the SPT-485 removal of money/quoting/invoicing/referral live only on `rafaeljvj22/spt-487-mobile-remove-all-referral-lead-passing-code-field-only-app`, which is merged into no other branch. Mobile `main` (HEAD 2026-05-29, `app.json` buildNumber 29) still ships Home (quote) · Jobs · Certs · Network. Either ship the rebuild before this page publishes, and Section 2 gains the tab list and the "no money on the phone" line, or keep Section 2 as written. Recommendation: keep it as written and publish; add the detail when the rebuild ships.
2. **The invoice builder does have a voice recorder, and the brief says not to claim it.** `generateInvoiceDraft` drafts a whole invoice from speech (`src/app/dashboard/invoices/actions.ts:224-250`) and the builder registers the voice cluster with the camera off (`src/components/dashboard/InvoiceBuilder.tsx:105-134`). This page is written WITHOUT the claim, per the brief. Confirm whether the brief is out of date, in which case Step 8 gains one sentence.
3. **The customer pay page carries no firm branding.** Prod `create-payment-intent` v43 returns only `{ clientSecret, paymentIntentId }`; the page is already coded to render `businessName` and `logoUrl` if the function sent them (`EmbeddedPayment.tsx:140-146`). Adding those two fields is additive and small, and it would let Section 11 say "on your page" honestly. Worth a ticket.
4. **`public/features/spark.png` shows SPARK texting a customer.** There is no SMS action in the registry — the closest are `send_email` and `reply_email` (`src/app/dashboard/assistant/actions.ts:161-162`). The asset needs re-shooting, or retiring, before it appears anywhere on the new site.

## Handed to the copy-correction sweep (not this page — live "free tier" language in `src/`)
Four strings break the no-plans rule and need deleting in the §9 sweep of the plan:
- `src/app/(marketing)/page.tsx:81` — "included, even on the free plan"
- `src/app/(marketing)/about/page.tsx:27` — "Roles and permissions on every plan, even the free one"
- `src/components/marketing/Proof.tsx:13` — "start on the free tier"
- `src/app/demo/[...rest]/page.tsx:40` — "your whole team can join on the free tier"

## Corrections log (adversarial fact-check, 2026-07-30)
Claims deleted or rewritten because the code did not support them: the pay page showing the firm's business name; the quote SEND writing the stage and timeline (it is the SAVE); the email-to-job screen pre-filling the address and the assignment; SPARK creating a populated job from an email (it creates an empty one); SPARK reading the inbox (no read tool); the phone's four-tab IA and "no money on the phone" (unmerged branch); a desk change being pushed live to an engineer's phone (subscription filter misses assigned staff); the demo being "a full account with real jobs"; "every change is timestamped"; "nothing else is ever charged"; and the hero equating the page's ten steps with the job's stages (there are eleven stages).
Conditions added: the invoice auto-send needs a connected bank, an amount and a customer email.
Line references repaired: `InboxView.tsx:983`→`971-984`; `link-actions.ts:115-119`→`122-124`; `NewQuote.tsx:269-276`→`267-277`; `assistant/actions.ts:109`→`110` for `create_invoice` and `108-109` for the read/write split; `assistant/actions.ts:80-104`→`79-104`; `schedule/page.tsx:41`→`40`; `ConnectOnboarding.tsx:31-35`→`32-36`; `EmbeddedPayment.tsx:66-79`→`68-83` plus `153-160`; `EmbeddedPayment.tsx:19-22`→`18-20`; mobile `App.tsx` citations repointed from the unmerged branch to `main`.
Verified against prod project `rlvypiebdocvcqitdcmf` on 2026-07-30: `send-quote`, `send-invoice`, `stripe-webhook`, `create-payment-intent` (v43), the six `gmail-*` functions and the three accounting `push-to-*` functions are all ACTIVE; `electricians.calendar_token`, `rotate_calendar_token`, `schedule_feed`, `job_notes`, `email_links`, `web258_write_quote` and `append_job_event` all exist; the `jobs_guard_mutation` trigger is attached to `public.jobs` and enabled.
Checked and clean: no exclamation marks, no hype adjectives, all fourteen H2s are full sentences ending in a period, British spelling throughout (the one Americanism, "Control Center", is the product's own name per `CLAUDE.md:1`), no certificate count, no NICEIC/NAPIT partnership claim, no recurring jobs, no parts ordering, no "50+ integrations", no voice-to-invoice, and no arithmetic on the page beyond 3.9%, which matches `PLATFORM_FEE_RATE`.
