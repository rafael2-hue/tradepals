# / — copy spec

> ⚠️ **SUPERSEDED for the page structure, 18 August 2026.** The homepage was cut to four
> blocks — hero (a two-line H1 whose second line slides between four outcomes) · one
> screenshot of the job record · the price · the closing CTA. The section-by-section
> structure below no longer describes `/`. Most of those sections already live on
> `/how-it-works`, `/certificates`, `/switch` and `/pricing`, with their claims, caveats
> and sources unchanged. **Two do not:** the late-payment stat panel is now on no page at
> all (figures + caveats are still gated in `stats-verified.md`; reinstate on `/switch` if
> wanted), and the three unverified reviews were deleted and should stay deleted until
> they are real quotes. Read `src/app/(marketing)/page.tsx` for what the homepage is now.

Status: draft, authored by the marketing-site-v2 copy workflow, 2026-07-30. **Adversarially fact-checked and
corrected 2026-07-30** — every product claim re-read against the implementation on `web-live-integration`, every
external URL re-fetched. Corrections are listed in the "What the fact-check changed" section at the foot of this file.
Purpose: make a stranger understand in five seconds that TradePals runs a whole electrical firm from one job record, then give them the four reasons to move: SPARK, certificates on site, no subscription, and a real lead network.
Primary CTA: Get started free -> https://app.tradepals.co/signup

⛔ **Do not build this page until open question 1 is answered.** The live App Store listing this page links to
still advertises £19.99 / £39.99 monthly subscriptions. Sections 10, 13 and 14 say "no subscription, ever". That
contradiction is one tap away from the badge in section 7.

Build note for the implementation agent: every word a visitor reads is in this file. Do not write new copy.
Section ids are given per section so the nav and footer can anchor to them. Palette is White / Onyx `#0D0D0D` /
Blue `#007AFF` only, ground `#f6f7f9`, white cards, onyx accent panels. Blue appears in exactly one place on this
page: section 10.

---

## Metadata

title: TradePals — job management for UK electrical firms
description: Jobs, schedule, team, certificates, quotes and invoices in one place. Speak it on site or type it at the desk. Free to use, 3.9% only when an invoice is paid.

Open Graph title: Run the whole electrical firm from one job record.
Open Graph description: Jobs, schedule, team, certificates, quotes and invoices. Free to use, 3.9% only when an invoice gets paid.

---

## Section 1 — Nav  [layout: sticky bar, 4-column outcome mega-menu on hover/focus]

No H2. Section id: none (element is `header`).

Detail — left:
- Wordmark: `TradePals` (logo `/logo.png`, 22px, plus the wordmark)

Detail — centre, four mega-menu columns. Column header is a link; items sit under it.

Column 1 header: `Win the work` -> /how-it-works
- `The enquiry lands in the inbox` — the email becomes a job
- `Quote it before you leave` — say the work, the AI drafts the quote
- `Every customer, every job they've had` — one record per customer
- `Pass a lead, take a cut` -> /#network

Column 2 header: `Run the job` -> /how-it-works
- `One job record, start to finish` — status, notes, photos, money, paperwork
- `Who is where today` — the schedule and assignment
- `Bigger jobs, split into projects` — members, linked jobs, snags
- `Every file on the job` — documents and photos

Column 3 header: `Certify & comply` -> /certificates
- `Certificates` — EICR, EIC, Minor Works and the specialist forms
- `Schedule of Test Results` — one row per circuit, filled by voice
- `RAMS and danger notices`
- `Handover packs` — one branded PDF for the client
- `Calculators` — cable size, voltage drop, Zs, adiabatic and more

Column 4 header: `Get paid & grow` -> /pricing
- `Invoices and payment links`
- `Payments straight to your bank`
- `Reporting on what the firm actually earned`
- `Xero, QuickBooks and FreeAgent`

Detail — centre, flat links after the mega-menu: `How it works` -> /how-it-works · `Pricing` -> /pricing · `Switch` -> /switch · `Developers` -> /developers · `Demo` -> /demo

Detail — right:
- Toggle: `HUMAN` / `MACHINE` (MACHINE renders the markdown mirror of the current route)
- Text link: `Sign in` -> https://app.tradepals.co/login
- Onyx button: `Get started free` -> https://app.tradepals.co/signup

Visual: no imagery. Mega-menu panel is a white card on the `#f6f7f9` ground with the app's hairline border.

⚠️ **Route reality check — applies to this section and section 15.** Of the routes linked above, only `/pricing`,
`/demo`, `/support`, `/about`, `/whats-new`, `/feedback`, `/privacy` and `/terms` exist today. `/how-it-works`,
`/switch`, `/certificates`, `/developers`, `/mcp`, `/agents` and `/llms.txt` do **not**. Ship only the links that
resolve on the day the homepage ships, and drop the rest. Do not link a 404 anywhere on this page.

Evidence:
- The four outcome columns map to real surfaces: `src/lib/nav.ts:48-141` (Inbox, Schedule, Jobs, Projects, Customers, Tools, Certificates, Parts, Documents, Money & payouts, Reporting, Team, Integrations, Developers, Referrals)
- Certify & comply items: `src/app/dashboard/tools/page.tsx:48-126` (certificates, Schedule of Test Results, circuit schedule, calculators, RAMS, danger notification, handover pack)
- Calculator names: `src/app/dashboard/tools/page.tsx:91-99` (cable size `:91`, voltage drop `:92`, Max Zs `:93`, adiabatic `:94`)
- `Payments straight to your bank`: `src/app/dashboard/money/page.tsx:49` — the Money page's own line is "Payments go straight to your bank account." **This wording was changed from "Payouts straight to your bank"** — see the correction note under section 5, card 4: the cash-out request path is legacy, the direct-to-bank path is what actually ships.
- Accounting integrations, exactly three: `src/lib/integrations-types.ts:12-16`
- Sign-in and sign-up URLs: `src/lib/links.ts:22-24`
- **Corrected.** An earlier draft of this spec said "the current nav's only CTA is `Contact us` — that is replaced by `Get started free`". That is false on this branch. `SiteChrome.tsx` has already been rebuilt: it renders `MegaMenu` from `nav-data.ts`, and `CTA.signup = { label: "Get started free", href: APP_SIGNUP_URL }` is already the onyx primary at `src/components/marketing/nav-data.ts:248`, alongside `CTA.contact` ("Contact us", `:250`) and `CTA.login` ("Log in", `:249`) as text links, plus a `ViewToggleSlot` for the machine toggle (`SiteChrome.tsx:67-70`). The nav work is largely done; this section is a copy revision, not a from-scratch build. Note the existing login label is "Log in", not "Sign in" — pick one and use it site-wide.
- **Removed.** The claim "an email or a call becomes a job" was cut. There is no call logging, voicemail capture or telephony integration anywhere in the repo; the Inbox is Gmail-backed email only (`src/app/dashboard/inbox/page.tsx:30` — "Email is Gmail-backed (no postgres table)"). A grep for call-log, voicemail and Twilio across `src/` returns nothing.

---

## Section 2 — Hero  [layout: hero, centred copy over a tabbed app screenshot]

Section id: `top`. Approved copy, use verbatim.

Eyebrow: `Built for UK electrical contractors`

H1: Run the whole electrical firm from one job record.

Body:
Jobs, schedule, team, certificates, quotes and invoices. Speak it on site or type it at the desk. Free to use, 3.9% only when an invoice gets paid.

Detail — CTAs:
- Onyx primary: `Get started free` -> https://app.tradepals.co/signup
- Utility secondary: `Try the live demo` -> /demo

Detail — under the CTAs, one line: `No card, no trial to expire, nothing to install.`

Detail — screenshot tab labels, in this order: `Job detail` · `Certificate` · `Invoice`

Visual: keep `HeroShowcase`'s tab-over-screenshot mechanic. The three shots already exist:
`/public/hero/job-detail.png`, `/public/hero/certificate.png`, `/public/hero/invoice.png` — all three verified present
2026-07-30. Frame them as a white card on the light ground. Do not re-crop; they are already at a matching aspect.

Evidence:
- H1, body and CTA wording: approved hero, `docs/marketing-site-v2.md:41-49`
- 3.9%: `src/lib/fees.ts:11` (`PLATFORM_FEE_RATE = 0.039`)
- Free, no trial, no plans: `src/lib/access.ts:13-17` (WEB-326 removed all tier gating; every feature is available to every account)
- Nothing to install for the Control Center: it is a browser app, `src/app/dashboard/*`
- Tab labels and image paths: `src/components/marketing/HeroShowcase.tsx:19-23`
- ⚠️ "No trial to expire" is true of the product and **false of the App Store listing**, which shows four paid subscription SKUs. See open question 1.

---

## Section 3 — Standards strip  [layout: single centred line + a row of logo tiles]

Section id: `standards`.

H2: Built to the standards you certify to.

Body:
The certificates follow the published model forms. Card payments run on Stripe, so card details never reach us.

Detail — the four tiles, in this order, with these accessible labels:
- `BS 7671 · IET` (image `/public/logos/bs-iet.png`)
- `NICEIC` (image `/public/logos/niceic.png`)
- `NAPIT` (image `/public/logos/napit.png`)
- `Stripe` (image `/public/logos/stripe.png`)

Detail — the line directly beneath the tiles, small and muted. This line is not optional:
`TradePals is not a certification body and is not endorsed by any scheme provider. Scheme names are shown because our members work to them.`

Visual: four white tiles on the light ground, logos at their existing heights (`src/app/(marketing)/page.tsx:26-30`
uses `h-8` for BS/IET and Stripe, `h-[63px]` for NICEIC, `h-[53px]` for NAPIT). No border, no shadow. The heading
is a single line, not a big display heading.

Evidence:
- Standards named in the product: `src/app/dashboard/tools/page.tsx:63` (BS 5839), `:64` (BS 5266), `:65` (BS 7671 + IET Code of Practice), `:68` (EREC G98 / G99)
- Stripe: `src/app/pay/[id]/EmbeddedPayment.tsx:32-47` — card entry is Stripe's own embedded Elements loaded from `@stripe/react-stripe-js` against a publishable key and a client secret, so the card number never touches our origin. `:18-19` confirms confirmation still flows through the Stripe webhook.
- Logo files: `public/logos/bs-iet.png`, `niceic.png`, `napit.png`, `stripe.png` — all four verified present 2026-07-30.
- The disclaimer exists because NICEIC and NAPIT are scheme bodies we build to, **not partners** — `docs/marketing-site-v2.md:215` records that About currently says we are *seeking* to partner. See open question 2: a disclaimer may not be enough cover for displaying their trademarks.
- No edition or amendment number appears in this copy on purpose. See open question 3 on BS 7671 Amendment 4.

---

## Section 4 — The problem  [layout: 2-col intro, then a full-width onyx stat panel]

Section id: `problem`.

H2: The second job starts when the van is parked.

Body:
You finish at five and start again at seven. The quote you promised, the certificate you filled in on paper, Tuesday's invoice, the customer who still has not paid for March. None of that is the job. All of it decides whether the firm makes money.

Software has not fixed this, it has moved it. A quoting app, a spreadsheet for the diary, a folder of PDFs for the certificates, and a monthly bill for each. The same job still gets typed in three times.

Detail — the onyx stat panel. Four figures, in this order. Figure in large type, the line beneath it in muted type.

| Figure | Line beneath |
|---|---|
| `4.4 staff days a month` | What a business of one to four people spends dealing with regulation. Every month. |
| `86 hours a year` | Staff time the average affected business spends chasing money it is already owed. |
| `£17,000` | Owed to the average affected business in late payments, at any one moment. |
| `76%` | Of electrotechnical and engineering services businesses said their private-sector clients paid later than 30 days. |

Detail — the source line inside the panel, at the bottom, small and muted. Publish it exactly:
`Figures as published. Business Perceptions Survey 2024, Department for Business and Trade, 21 October 2025 · Late payments research for the Office of the Small Business Commissioner and DBT, carried out by London Economics, 31 July 2025 · Building Engineering Business Survey, Electrical Contractors' Association with BESA, SELECT and SNIPEF, 5 December 2024. Retrieved 30 July 2026.`

Detail — the closing line under the panel, in body type:
`TradePals exists to take that second job off you.`

Visual: onyx `#0D0D0D` panel, full width inside the content gutter, `rounded-2xl`, four figures in a 2×2 grid on
mobile and a 4-up row from `md`. White type on onyx. No icons, no chart. No blue anywhere in this panel.

Evidence — every figure re-fetched and read against the primary document on 2026-07-30:
- **4.4 staff days a month.** Verified by extracting the text of the PDF and reading both the executive summary and the main body. Executive summary, p.5: "Large businesses (250+ staff) reported spending an average of 25.8 staff days per month dealing with regulation, compared to 4.4 days per month among micro businesses (1-4 staff)." Main body, p.35, same figure: "…compared to 4.4 days per month among micro businesses with 1-4 staff." Business Perceptions Survey 2024, Department for Business and Trade. Published 21 October 2025 (confirmed on the report's own imprint page and on the gov.uk landing page). Fieldwork 21 October 2024 to 24 January 2025; 2,000 CATI telephone interviews by IFF Research with the person responsible for legal and compliance issues at each business. https://assets.publishing.service.gov.uk/media/68f643eb28f6872f1663f0c9/business-perceptions-survey-2024-report.pdf — retrieved 2026-07-30. Landing page: https://www.gov.uk/government/publications/business-regulation-business-perceptions-survey-2024 — retrieved 2026-07-30, confirms "21 October 2025" and links the same PDF (1.02 MB, 71 pages).
  - **The unit is `staff days`, not days.** The figure was corrected from "4.4 days a month" to "4.4 staff days a month". For a firm of up to four people the two are close but not identical, and the source's own unit is staff days. Do not shorten it again.
  - The source says "dealing with regulation". The copy was tightened from "regulation and compliance" to "regulation" to match. The section it sits under is titled "Time and cost of complying with regulations", so either is defensible, but the narrower word is the safer one.
- **86 hours a year.** Exact wording in the source: "22% of surveyed businesses said they spent staff time chasing late payments, on average 86 hours per business affected by late payment per year." Research commissioned by the Department for Business and Trade and the Office of the Small Business Commissioner, carried out by London Economics. Published 31 July 2025. https://www.smallbusinesscommissioner.gov.uk/late-payments-research-2/ — re-fetched 2026-07-30, figure confirmed verbatim. The copy says "the average affected business" and not "every business" because the 86 hours is a per-affected-business average, not an all-business average. Do not drop that qualifier.
- **£17,000.** Exact wording in the source: "Businesses are owed an estimated £26 billion in late payments at any given time, on average £17,000 per business affected by late payment." Same source, same date, same URL — re-fetched 2026-07-30, confirmed verbatim.
- **76%.** Exact wording in the source, re-fetched 2026-07-30: "Three quarters (76%) said that their private sector clients paid later than 30 days after completing work, including 16% saying this took longer than 60 days." Building Engineering Business Survey (BEBS). Byline date on the page: "05 December 24". https://www.eca.co.uk/news/2024/nov/survey-electrical-businesses-brace-for-project-delays-in-2025 — retrieved 2026-07-30.
  - **Attribution corrected.** BEBS is "conducted by ECA in partnership with BESA, SELECT, and SNIPEF and sponsored by Scolmore", and the respondents are "electrotechnical and engineering services businesses". An earlier draft credited the ECA alone and described the respondents as "electrical and engineering services firms". Both were narrower than the source. The panel line and the source line now use the source's own words.
  - The ECA does not publish the sample size on this page. It is the only trade-specific figure on the page, which is why it is worth the age; at publication it will be roughly nineteen months old. Re-verify against the next BEBS release and pull it if a newer figure contradicts it.
- The body copy makes no factual claim beyond the panel. "A monthly bill for each" is backed by the published competitor pricing cited in section 9, not asserted here.
- Figures NOT used, and why: the "£22,000 a year" and "50,000 closures" numbers circulating in trade blogs could not be tied back to a primary document with a stable URL — treated as UNSOURCED and left out. Sage's "13 months of work, 12 months of pay" and the Amex SME Barometer "11 hours a week" are vendor-published surveys, not primary statistics — left out. The FSB quarterly late-payment percentage (variously reported as 54% or 70%) could not be read off an FSB page directly: fsb.org.uk returned empty to two fetch attempts on 2026-07-30, and every figure came via a third party — treated as UNSOURCED and left out.

---

## Section 5 — Meet SPARK, your office team.  [layout: 5 white cards in a 3-up / 2-up grid, then a full-width onyx panel]

Section id: `spark`.

H2: Meet SPARK, your office team.

Body:
SPARK is the assistant built into the Control Center. You ask in plain English and it does the work in the same screens your staff use, on the same records, under the same permissions. Around seventy write actions are registered, from opening a job to sending an invoice to setting what a new engineer is allowed to see.

Detail — card 1 of 6. Card title, then card body.
`The front desk.`
An enquiry arrives by email. SPARK opens a job from that email, links the thread to it and drafts the reply. The conversation lives on the job record from then on, not in one person's mailbox.

Detail — card 2 of 6.
`The quotes desk.`
Describe the work and SPARK drafts the quote, prices the labour and the materials as line items, and emails it to the customer. Change one number later and it patches that quote rather than rebuilding it.

Detail — card 3 of 6.
`The certificates desk.`
SPARK ties a certificate to the job or the project it belongs to, marks it complete when it is signed off, and keeps your saved templates in order. Filling in and signing the certificate stays with the engineer, on the certificate's own page.

Detail — card 4 of 6.
`The accounts desk.`
SPARK builds the invoice from the job, emails the customer a payment link, and marks it paid when the money lands. Everything on this desk asks you first.

Detail — card 5 of 6.
`The schedule desk.`
Book a job into the diary, move it, hand it to a different engineer, change its status, drop a note on it. SPARK also sends staff invitations and sets each person's permissions.

Detail — card 6 of 6, the onyx panel, full width beneath the grid.
`It always shows you what it is about to do.`
Anything that changes your data appears as a card first: the action, the record, the exact values. Nothing runs until you press Confirm. SPARK proposes, you decide, and the action then goes through the same permission checks and the same database rules as if you had clicked the button yourself. It cannot change your password, delete your account, mint an API key or touch your Stripe bank details. Those stay with you.

Visual:
- Cards 1 to 5: each carries a real screenshot, cropped to the relevant panel, floated on a white card. All five paths verified present 2026-07-30.
  - Front desk: `/public/screenshots/app-dashboard-inbox-desktop.png` (or the existing `/public/features/inbox.png`)
  - Quotes desk: `/public/screenshots/app-dashboard-quotes-new-desktop.png`
  - Certificates desk: `/public/screenshots/app-dashboard-certificates-desktop.png`
  - Accounts desk: `/public/screenshots/app-dashboard-invoices-desktop.png`
  - Schedule desk: `/public/screenshots/app-dashboard-schedule-desktop.png` (or `/public/features/schedule.png`)
- Card 6: onyx panel. The one visual it needs is a faithful recreation of the real action-proposal card — the tool label, the argument lines, and the two buttons `Confirm` and `Cancel`. Reference shot: `/public/screenshots/app-dashboard-assistant-desktop.png`. Do not invent a different confirmation UI.

Evidence:
- "Around seventy write actions": `src/app/dashboard/assistant/actions.ts:109-188` — the `ACTION_TOOLS` array holds exactly 70 tool names (78 lines between `:110` and `:187`, of which 8 are section comments), plus 2 read tools in `READ_TOOLS` at `:108`. Counted line by line 2026-07-30. Say "around seventy", never a precise count that will rot on the next ticket.
- Front desk: `create_job_from_email` (`actions.ts:167`, implementation `:1050-1066`), `link_email_to_job` (`:166`), `send_email` / `reply_email` (`:161-162`), `reply_on_job` (`:122`), `mark_thread_read` / `mark_all_read` (`:164-165`). The human equivalent is `src/components/dashboard/InboxView.tsx:683` (`createJobFromActiveEmail`). **"by email" was added** because the Inbox is Gmail-only — see the correction under section 1.
- Quotes desk: `create_quote` (`actions.ts:111`, described at `:301` as "AI-drafts a quote from the description, then saves it"), `send_quote` (`:118`, "emails the customer the quote"), `patch_quote` (`:186`, described at `:358` as "change part of an official quote without resending it all"). "Prices the labour and the materials as line items" is exact: `generateQuoteDraft` at `src/app/dashboard/quotes/actions.ts:100-166` asks the model for `line_items` carrying `estimated_hours` and `estimated_cost` **and** a separate `materials` array with `quantity` and `estimated_cost` (`:118`), and maps both onto the saved quote (`:137-152`). The assistant's `create_quote` case calls `generateQuoteDraft` then `createQuote`.
- Certificates desk: `set_certificate_status` (`actions.ts:157`), `rename_cert_template` / `delete_cert_template` (`:158-159`), `link_cert_to_job` / `unlink_cert_from_job` (`:134-135`), `link_cert_to_project` / `unlink_cert_from_project` (`:144-145`). The reason the copy says filling and signing stays with the engineer is stated twice in the system prompt: `actions.ts:340` ("Finalising a full quote and running tests are done on their pages for now — navigate there") and, more bluntly, `actions.ts:370` — "Certificates (EICR / EIC / MEIWC) are legal documents. You CANNOT create, fill or save one … (You can still set a cert's status and rename/delete templates.)". Do not let an implementation agent soften that boundary.
- Accounts desk: `create_invoice` (`actions.ts:110`), `send_invoice` (`:114`, described at `:304` as "emails the customer a payment link"), `mark_invoice_paid` (`:115`), `mark_invoiced` (`:116`), `edit_invoice` (`:156`).
  - ⚠️ **"and requests the payout to your bank" was CUT from this card.** `request_payout` is a registered tool (`actions.ts:184`) wired to a real server action (`src/app/dashboard/money/actions.ts:17-33`) and a real edge function, so the sentence was not invented — but it describes a legacy path. `src/lib/payouts.ts:7` states the payouts layer is "Read-only; the `request-payout` cash-out action is deferred", and under the shipped PAYG destination-charge model the Money page's own line is "Payments go straight to your bank account." (`src/app/dashboard/money/page.tsx:49`). A new customer paid direct-to-bank will get `no_eligible_balance` from a payout request. Selling a cash-out request as a headline SPARK capability would be an overclaim. Section 1's nav item was reworded from "Payouts straight to your bank" to "Payments straight to your bank" for the same reason.
- Schedule desk: `schedule_job` (`actions.ts:121`), `reassign_job` (`:119`), `set_job_status` (`:126`), `set_job_properties` (`:127`), `mark_complete` (`:117`), `add_job_note` (`:136`), `invite_staff` (`:176`), `set_staff_permission` (`:179`). Note `actions.ts:357` — "Team/Settings/payout tools need owner/admin — the underlying action enforces it." The copy is addressed to the owner, so this is accurate as written; do not repeat these two capabilities in any copy aimed at an engineer.
- Confirm-gating: the proposal card and the `Confirm` / `Cancel` buttons are `src/components/dashboard/AssistantChat.tsx:334-345`; the system prompt rules are `src/app/dashboard/assistant/actions.ts:299` ("ACTION tools change data. They are PROPOSED to the user and only run after they tap Confirm") and `:364` ("Do the work, but PROPOSE — don't claim").
- Same permissions, same rules: `src/app/dashboard/assistant/actions.ts:530-531` — "Re-checks auth and delegates to the same server actions the tabs use, so RLS + the permission model bound every call." Also `AssistantChat.tsx:81` — "bounded by the signed-in user's permissions".
- The four things SPARK cannot do: `src/app/dashboard/assistant/actions.ts:357` — "NOT available to SPARK: change password, delete account, API keys, Stripe bank onboarding."

---

## Section 6 — Certify on site, not at the kitchen table.  [layout: 2-col, copy left, 3 stacked detail rows right]

Section id: `certify`.

H2: Certify on site, not at the kitchen table.

Body:
Most software gives you a form library. A certificate is not a form, it is the end of a job, and it needs the job's customer, the job's address and the job's test results. In TradePals you link the certificate to its job and the customer, the address and the site details come across with it, so you are not typing the same details a third time. When it is signed, it is one action away from the client's handover pack.

Detail — row 1.
`Photograph the board.`
Point the camera at the consumer unit, the circuit labels, or the paper certificate you have already written out. The AI reads every photo together, drafts the observations with a C1, C2, C3 or FI code against each one, and fills in a row of the Schedule of Test Results for each way on the board. You review every line before you sign.

Detail — row 2.
`Or just say it.`
Press record, describe the inspection the way you would to a colleague, and the fields fill in. The Schedule of Test Results and the circuit schedule take voice too. If the site is too loud or the note runs long, type the same details instead.

Detail — row 3.
`It stays attached to the job.`
Link the certificate to its job or its project. Set the next inspection date and it appears on the schedule. Bundle the certificates with the test results and the RAMS into one branded PDF for the client. Export the whole certificate list to a spreadsheet whenever you need it.

Detail — the named-types line, in muted type beneath the three rows. Run it as a sentence, not a grid, and do not put a number in front of it:
`EICR, EIC and Minor Works, PAT testing, fire alarm to BS 5839, emergency lighting to BS 5266, EV charging, solar PV, battery storage, and G98 / G99 notification to the DNO. Plus the Schedule of Test Results, circuit schedules, RAMS, electrical danger notifications and the calculators that get you there.`

Detail — closing link: `See what the certificates do` -> /certificates

Visual: copy column left. Right column is one tall screenshot of the certificate editor,
`/public/hero/certificate.png` or `/public/screenshots/app-dashboard-certificates-new-desktop.png`, on a white card.
If a second visual is wanted, use `/public/screenshots/app-dashboard-tools-tests-desktop.png` for the Schedule of
Test Results row. Both verified present 2026-07-30. **No certificate count anywhere on this page, in copy, in a
badge, or in an alt attribute.**

Evidence:
- Photo of the board drafts coded observations: `src/app/dashboard/certificates/actions.ts:452-499` (`autofillCertificate`). The prompt asks for `"observations": [{"code": "C1"|"C2"|"C3"|"FI", …}]` at `:476` and for "ONE 'circuits' row per circuit / way on the consumer unit or circuit chart" at `:474`. Multi-photo capture is WEB-428, `:458`, and the prompt tells the model to "read every photo and combine them" at `:472`.
- The photo and voice buttons: `src/components/dashboard/CertHeaderActions.tsx:74-106` (voice, `toggleAutofill`) and `:108-127` (multi-photo, `onPhotos`); the file input itself is at `:183-190`. Review-before-sign is the editor's own flow: both success toasts say "review below" (`:85`, `:116`).
- Voice on the Schedule of Test Results and the circuit schedule: `src/app/dashboard/tools/page.tsx:76` ("fill by voice, export to Excel") and `:82` ("fill the circuit table by voice").
- Typing instead of speaking is a real fallback, not a hedge: `src/components/dashboard/CertHeaderActions.tsx:93-94` degrades a too-long recording to "record a shorter clip or type the details", and `autofillCertificate` accepts `text` as a first-class input (`certificates/actions.ts:453`, `:469`).
- **Body rewritten.** The earlier draft said the certificate "is already half filled before you start". That is not what the code does. `/dashboard/certificates/new` accepts only a `type` query parameter (`src/app/dashboard/certificates/new/page.tsx:19-24`) — there is no create-cert-from-job route and no prefill at creation. What exists is `linkCertToCustomer` (WEB-351, `src/app/dashboard/certificates/actions.ts:289-337`), which on linking sets `job_id`, derives `project_id`, and pulls `client_name`, `client_phone`, `client_email`, `client_address` and `installation_address` from the job's resolved customer (`:313-322`), additively and idempotently. The copy now describes that sequence — link, then the details come across — rather than implying magic prefill.
- **"Goes straight into the handover pack" softened to "one action away".** The handover pack is a deliberate action, not an automatic flow: `src/app/dashboard/tools/page.tsx:123` — "Bundle a job's certificates + saved test-result/RAMS files into one branded client O&M PDF." The earlier wording also contradicted row 3 of this same section, which correctly says "Bundle".
- Certificate linked to a job or project: `linkCertToJob` / `unlinkCertFromJob` in `src/app/dashboard/jobs/actions.ts` (registered at `assistant/actions.ts:134-135`), `linkCertToProject` / `unlinkCertFromProject` in `src/app/dashboard/projects/actions.ts` (registered at `assistant/actions.ts:144-145`).
- Next inspection date on the schedule: `listCertReinspections` in `src/lib/certificates.ts` reads `date_of_next_inspection` off `eicr_certificates`, filtered to today or later; consumed by `src/app/dashboard/schedule/page.tsx:19-24` and passed to the calendar as `certReinspections` at `:47`.
- Certificate list export: `src/components/dashboard/CertificatesToolbar.tsx:31-49` (`exportCsv`, `certificates.csv`), triggered from the header button at `:131`.
- The named types: `src/app/dashboard/tools/page.tsx:59-68`. Testing tools `:74-85`. RAMS and danger notification `:116-117`. Calculators `:91-99`.
- Why there is no count: `docs/marketing-site-v2.md:148-164`. The "roughly sixty Electraform SafeSparks forms to our ten" comparison is a **plan assertion recorded by the founder on 2026-07-30, not independently verified here and carrying no URL** — it is fine as internal reasoning for the ban, and it must never appear on the site in either direction.

---

## Section 7 — The phone does the site, the desk does the firm.  [layout: 2-col, copy left, phone visual right]

Section id: `on-site`.

H2: The phone does the site, the desk does the firm.

Body:
The TradePals app is free to download, and the Control Center runs in any browser, on any machine, with nothing to install. The two are the same product over the same data, so what an engineer records on site is on the record you open at the desk a second later.

Detail — three short lines, stacked:
- `Free to download on the App Store for iPhone.`
- `The Control Center runs in the browser, including the browser on your phone.`
- `One account, one set of records, no syncing to think about.`

Detail — badge: the official Apple badge, `Download on the App Store` -> https://apps.apple.com/gb/app/tradepals/id6759353111

Visual: the existing phone mockups, `/public/mockups/home-portrait.png` with one or two of
`/public/mockups/IMG_1228-portrait.png` … `IMG_1233-portrait.png` behind it — all verified present 2026-07-30.
Apple badge artwork is already in the repo at `/public/download-on-the-app-store-badge.png` and
`/public/app-store-badge.png` — use Apple's artwork, do not redraw it.

Evidence:
- The listing is live: `src/lib/links.ts:13` — `https://apps.apple.com/gb/app/tradepals/id6759353111`, Apple ID 6759353111. Fetched 2026-07-30: the listing resolves, app name "TradePals", developer "Rafael Joao", category Business, Price field "Free · In-App Purchases". Badge component: `src/components/ui/AppStoreBadge.tsx`.
- ⛔ **"Free on the App Store" was changed to "free to download".** The listing's Price field is literally "Free · In-App Purchases", and its In-App Purchases block reads: `TradePals Grow £399.99`, `TradePals Grow £39.99`, `TradePals Core £199.99`, `TradePals Core £19.99` (retrieved 2026-07-30). "Free on the App Store" next to a badge that opens a page showing four subscription SKUs is a claim a visitor can falsify in one tap. The narrower "free to download" is true of the Price field as shown. This is a patch, not a fix — see open question 1, which must be closed before the page ships.
- Android is deliberately absent from this copy: `src/lib/links.ts:9-11` — "Android is not launched yet (assetlinks deferred)". Do not add a Play badge.
- Same backend across surfaces: `CLAUDE.md:3` — "A different frontend over the same Supabase backend as the phone app — one product across surfaces, never a parallel schema."
- Voice and camera capture work in a phone browser: `src/lib/useMicRecorder.ts` (MediaRecorder), and the certificate photo input is a plain file input with `capture="environment"` at `src/components/dashboard/CertHeaderActions.tsx:183-190`, handled by `onPhotos` at `:108-127`.
- **Gap.** No specific claim about what the iPhone app itself does appears in this copy, because the iPhone app's feature set is defined in `~/sitepilot-mobile`, not in this repo, and this spec is bound to file:line evidence here. If the founder wants a concrete phone-app feature list in this section, it has to be written against the mobile repo. Do not let an implementation agent improvise one — and note that the live App Store description still says "Quote, invoice and certify from your phone … get paid faster", which is the pre-SPT-485 scope, so the listing is not a safe source either.

---

## Section 8 — Win the work you'd have turned away.  [layout: 2-col, copy left, screenshot right]

Section id: `network`.

H2: Win the work you'd have turned away.

Body:
You get calls you cannot take. Wrong end of the county, wrong week, wrong trade. Pass that job to another firm on TradePals and set your cut when you pass it. You get paid when their customer pays, and you keep the relationship with the person who rang you.

Detail — three short lines, stacked:
- `Pass the job in a couple of taps, from the job record.`
- `Set your cut anywhere from 1% to 30%. It starts at 10%.`
- `You earn it when the customer pays the job, not before.`

Detail — closing line, muted:
`Leads you pass leave your own job list, so the work you handed over never clutters the week you are actually running.`

Visual: `/public/screenshots/app-dashboard-network-desktop.png`, or the existing
`/public/features/sub-contract.png`, on a white card. Both verified present 2026-07-30.

Evidence:
- **"From the job record" is exact, and now correctly cited.** The `PassLead` control is rendered on the job detail page at `src/app/dashboard/jobs/[id]/page.tsx:256` (`access.can("pass_leads") ? <PassLead jobId={job.id} /> : null`), component at `src/components/dashboard/PassLead.tsx:29`. The Network page carries a second entry point, `NetworkPassLead`, in its header (`src/app/dashboard/network/page.tsx:57`), which picks a job from a list. The earlier draft cited only the Network page, which does not support "from the job record"; both are now cited.
- Both entry points call the same server action, `passLead` in `src/app/dashboard/jobs/actions.ts:572-580`, which clamps the rate server-side and is gated by the `pass_leads` capability (`:580`).
- The 1% to 30% range and the 10% default: `src/app/dashboard/network/page.tsx:66` — "You set a referral cut of 1&ndash;30% each time you pass a lead (10% by default). You earn it when the customer pays the job." Confirmed in code by `getDefaultReferralRate` in `src/lib/referrals.ts:60-70` (clamped to 1–30, falls back to 10) and by the SPARK tool spec at `src/app/dashboard/assistant/actions.ts:313` — "commissionRate is a fraction 0.01–0.30, default 0.10".
- Paid when the customer pays: the pending tile is labelled "awaiting the job being paid" at `src/app/dashboard/network/page.tsx:62`, and `getReferralEarnings` splits paid from pending on the referral status in `src/lib/referrals.ts:72-90`.
- Passed jobs drop out of your list: `src/lib/jobs.ts:181` reads the caller's active and paid referrals, `:185` builds the `passedAway` set, and `:191` filters those job ids out of `listJobs`.
- Gating note, not for publication: passing a lead needs the `pass_leads` capability, so it is owner/admin by default and off for a default employee (`EMPLOYEE_BUNDLE`, `src/lib/team-types.ts:95`). This section is addressed to the firm owner, so the copy is accurate as written. Do not repeat it in engineer-facing copy.

---

## Section 9 — You get the job management you already know, without the per-seat bill.  [layout: copy intro, then an onyx comparison panel]

Section id: `switch`.

H2: You get the job management you already know, without the per-seat bill.

Body:
If you already run on Tradify or Commusoft, you are not being asked to work differently. Jobs, a diary, customers, quotes, invoices, staff and reporting all work the way you expect them to. What changes is the three things that generation of software cannot do — an assistant that acts on your records, certificates that draft themselves from a photograph, and a network you can pass work across — and what you pay for the privilege.

Detail — the onyx comparison panel. Three rows, two figure columns.

| | A firm of 10 | A firm of 25 |
|---|---|---|
| **Tradify** — published at £34 Lite, £37 Pro, £44 Plus per user per month | £4,440 a year on Pro | £11,100 a year on Pro |
| **Commusoft** — does not publish a price. Quote only, after a call, and by their own description aimed at firms of six or more staff | Unknown until you book a call | Unknown until you book a call |
| **TradePals** | £0 a year. 3.9% only when an invoice is paid through the app | £0 a year. The same |

Detail — the line inside the panel, at the bottom, small and muted. Publish it exactly:
`Prices as published on 30 July 2026. Tradify's pricing is public and linked. Commusoft's is not, so we have not guessed at it.`

Detail — closing link: `The full comparison, including Powered Now and spreadsheets` -> /switch

Visual: onyx panel, `rounded-2xl`, three rows separated by spacing rather than lines. No logos of either
competitor. No blue in this panel — the blue moment is section 10.

Evidence:
- Tradify prices re-fetched 2026-07-30 and unchanged: "£34 per user/month" (Lite), "£37 per user/month" (Pro), "£44 per user/month" (Plus), plus a Custom tier priced by phone, and a 14-day free trial. https://www.tradifyhq.com/en-gb/pricing — retrieved 2026-07-30.
- **Arithmetic recomputed.** £37 × 12 = £444 per user per year. × 10 = £4,440. × 25 = £11,100. Both totals in the panel are correct. Note the page shows monthly rates only and does not publish an annual-billing discount, so £444 is the straight twelve-month figure at the published rate; if Tradify later publishes an annual price, this row must be recalculated before the next publish.
- ⚠️ **"Minimum four licences" was CUT — it is UNSOURCED.** It could not be read off any Commusoft page on 2026-07-30 and is corroborated only by third-party review aggregators (ITQlick, Capterra, SaaSworthy), which is exactly the laundering the brief forbids. In its place the row now uses a claim from Commusoft's own page: their plans page states "we are specifically designed for businesses with 6 or more staff". https://www.commusoft.com/en-gb/plans/ — retrieved 2026-07-30, which also confirms no price figure of any kind and a "Schedule Call" call-to-action.
- Commusoft URL note for whoever maintains this: `commusoft.co.uk/pricing/` now 301s to `commusoft.com/en-gb/` and `commusoft.com/en-gb/pricing/` returns 404. The live page is `/en-gb/plans/`. No Commusoft URL is printed on the site, so nothing breaks, but re-verify against `/en-gb/plans/`, not the old path.
- Never publish a third-party estimate of Commusoft's price as if it were their price (`docs/marketing-site-v2.md:62-63`).
- TradePals at £0 a year: `src/lib/access.ts:13-17` (no plans, no tiers, every feature on every account) and `src/lib/fees.ts:11`.
- The three things the older generation cannot do: SPARK, `src/app/dashboard/assistant/actions.ts:109-188`; photo-to-observations, `src/app/dashboard/certificates/actions.ts:476`; the lead network, `src/app/dashboard/network/page.tsx` and `src/lib/referrals.ts`.
- Parity on the basics is real, not a claim: Jobs `src/app/dashboard/jobs`, Schedule `src/app/dashboard/schedule`, Customers `src/app/dashboard/customers`, Quotes `src/app/dashboard/quotes`, Invoices `src/app/dashboard/invoices`, Team `src/app/dashboard/team`, Reporting `src/app/dashboard/reporting`, Projects `src/app/dashboard/projects`, Documents `src/app/dashboard/documents` — all present as routes on this branch.
- Recurring jobs and maintenance contracts are deliberately absent from this section. `src/app/dashboard/recurrence-actions.ts:11` records "migration 080 is authored but NOT yet applied to prod, so until it lands the column is absent", so they must not be sold. The migration file exists locally at `supabase/migrations/080_recurrence_rule.sql`; existing on disk is not the same as applied to production.

---

## Section 10 — You only pay when you get paid.  [layout: single centred panel, the one blue element on the page]

Section id: `price`.

H2: You only pay when you get paid.

Body:
TradePals costs nothing to sign up for and nothing per person. Every tool, every certificate and your whole team are included, with no seat fees. When a customer pays an invoice through the app we take 3.9% of that invoice, and you see the fee and your net figure on the invoice before you send it.

Detail — three lines, evenly spaced:
- `£0 to sign up.`
- `£0 per user, per month.`
- `3.9% of an invoice paid through the app.`

Detail — the two lines beneath, in body type:
`If the customer pays you in cash or by bank transfer, you mark the invoice paid and we take nothing.`
`A quiet month costs you nothing at all. There is no plan to be on and no trial to expire.`

Detail — CTAs: onyx `Get started free` -> https://app.tradepals.co/signup · text link `The full price list` -> /pricing

Visual: white card on the light ground. The `3.9%` figure is the single element on the whole page rendered in
blue `#007AFF`, because it is the money figure. Nothing else on this page, in any section, may be blue.

Evidence:
- 3.9%: `src/lib/fees.ts:11` (`PLATFORM_FEE_RATE = 0.039`) and `:14` (`PLATFORM_FEE_PCT`).
- The fee and the net figure are shown in the builders before sending: `src/components/dashboard/InvoiceBuilder.tsx:98-99` (`commissionOf` / `netOf`) and `:437` ("TradePals fee (3.9%)"), and `src/components/dashboard/NewQuote.tsx:65-66` and `:269`. Both read the rate from `src/lib/fees.ts`, never hardcoded.
- No plans, no tiers, no seat fees: `src/lib/access.ts:13-17` — "WEB-326 (PAYG pivot): there are NO plans any more — every feature is available to every account … nothing may gate or render on tier."
- Cash and bank transfer cost nothing: `src/app/dashboard/invoices/actions.ts:182-185` — `markInvoicePaid` is described in code as "the manual 'I was paid out-of-band' path", and it only writes status fields; no charge is created. **Partial evidence:** the code that actually takes the 3.9% is the Stripe payment edge function, which lives in the mobile repo (`supabase/functions/_shared/fees.ts`), not here — `src/lib/fees.ts:7-9` names it as the lockstep counterpart. The claim is sound on this repo's evidence but the definitive proof is one repo over.
- Never write "free plan" or "even on the free plan". There are no plans (`src/lib/access.ts:13-17`).
- ⛔ **"There is no plan to be on and no trial to expire" is contradicted by the live App Store listing**, which shows four TradePals subscription SKUs and, per project memory, a 14-day trial floor from the retired IAP model. The code is right; the storefront is stale. Open question 1.

---

## Section 11 — This is what we believe.  [layout: three beliefs in large plain type on an onyx panel]

Section id: `beliefs`.

H2: This is what we believe.

Detail — belief 1. Large type, then the paragraph beneath it.
`Your data is yours.`
Jobs, invoices and certificates export to a spreadsheet from the page you are already looking at. Reports export too. Certificates download as PDFs with your name and your logo on them. If you ever leave, there is nothing to unpick and nobody to ask.

Detail — belief 2.
`Your staff see only what they should.`
When an engineer is not meant to see what a job is worth, the money is not hidden in the interface. It is never read out of the database at all, so the figure never reaches their screen, their browser or our logs. The database itself refuses their writes to money fields. Permissions you can actually trust are worth more than permissions you have to hope about.

Detail — belief 3.
`The price never punishes a quiet month.`
There is no plan, no tier and no seat count, so a slow January costs you exactly nothing. We would rather grow when you grow than bill you when you do not.

Visual: onyx panel, full width inside the gutter. Three beliefs stacked, each with the large statement in white and
the paragraph beneath in muted white. No icons, no illustration, no photography. Generous vertical spacing — this
section is the one that should feel quiet.

Evidence:
- **H2 corrected.** The plan names this section "What we believe." (`docs/marketing-site-v2.md:142`), which is a fragment, not a full sentence, and so breaches the one hard tone rule in `docs/marketing-site-v2.md:73` ("Every `H2` is a full sentence ending in a period"). Changed to "This is what we believe." — smallest edit that satisfies the rule and keeps the plan's section name recognisable.
- Export, belief 1: jobs `src/components/dashboard/JobsToolbar.tsx:41-45` and `src/components/dashboard/JobsTable.tsx:204-205`; invoices `src/components/dashboard/InvoicesTable.tsx:65-69`; certificates `src/components/dashboard/CertificatesToolbar.tsx:31-49`; reporting `src/components/dashboard/ReportingView.tsx:65-69`. All five write a `text/csv` blob, which is what "export to a spreadsheet" means.
- **Branded certificate PDFs — citation corrected.** The earlier draft cited `src/app/dashboard/settings/actions.ts:76` (`updateBranding`) for this, which is wrong: `updateBranding` writes only `invoice_brand_color`, `invoice_secondary_color` and `invoice_button_text` — invoice branding, not certificates. The certificate PDF actually carries the firm's name and logo from `electricians.business_name` and `electricians.logo_url`: selected at `src/app/pdf/certificate/[id]/page.tsx:70-79` and rendered at `src/components/cert-pdf/CertForms.tsx:40-41` and `:73-74`. The save-then-download flow is `src/components/dashboard/CertHeaderActions.tsx:129-134`.
- Money-blindness is server-side, belief 2: `src/lib/jobs.ts:132-139` — "money-hiding is server-side. When the caller can't view financials … we DON'T even SELECT the money columns … so a job's value never reaches the server payload, the client, or logs — not just the UI." The select itself is built at `:140-146` (`jobSelect(canMoney)` omits `amount_held`, the quote totals and `invoices(amount, status)` entirely), applied at `:177`, and the value is zeroed for money-blind callers at `:199` and `:273`.
- The database refuses the write: the `guard_job_mutation()` trigger, recorded at `supabase/migrations/web413_employee_access_model.sql:24-26` — it "ALREADY blocks a non-owner/admin assignee from writing a job's invoice_amount / payment_status / invoice_status / amount_held (the money-WRITE boundary). Left unchanged." Note the trigger predates this migration, so the belief does not depend on this file having been applied. Also `CLAUDE.md`, employee access model section.
- Per-person permissions: `EMPLOYEE_BUNDLE` at `src/lib/team-types.ts:95-101` (`view_financials: false`, `use_certificates: true`), overridable per person via `set_staff_permission` in `src/app/dashboard/team/actions.ts`, whose allow-list is validated in the database at `supabase/migrations/web413_employee_access_model.sql:38-53`.
- Price, belief 3: `src/lib/access.ts:13-17` and `src/lib/fees.ts:11`. Same App Store contradiction as section 10 applies to "no plan, no tier".

---

## Section 12 — Reviews  [layout: 3 white cards, five stars each]

Section id: `reviews`. Kept per founder call (`docs/marketing-site-v2.md:75`). Copy unchanged from the live site.

H2: Electricians tell it better than we do.

Detail — card 1.
Quote: `The quote's done before I'm off the drive. It's completely changed how I run the day.`
Name: `Jordan M.`
Role: `Electrician · Leeds`

Detail — card 2.
Quote: `Photographed the board and had the EICR observations drafted in seconds. Unreal.`
Name: `Priya S.`
Role: `NICEIC contractor · Bristol`

Detail — card 3.
Quote: `Free to run and I only pay when the customer pays. A no-brainer for a small firm.`
Name: `Danny R.`
Role: `Sole trader · Glasgow`

Visual: three white cards, five onyx stars above each quote, initials in a circle beside the name. Keep the existing
treatment from `src/app/(marketing)/page.tsx:139-162` and restyle it for the light ground.

Evidence:
- Quotes and attributions carried over verbatim from `src/app/(marketing)/page.tsx:72-74` (the `REVIEWS` array runs `:71-75`).
- ⛔ **UNSOURCED — founder decision required before publish, and my recommendation is now stronger than the earlier draft's.** These three reviews are not verified customer quotes. Project memory records testimonials as placeholders. `docs/marketing-site-v2.md:75` says the three named reviews stay, which is a founder call, so they are reproduced here as instructed — but they are attributed to named people, in named towns, one with a named certification scheme, and they sit two sections below a panel headed "This is what we believe." Publishing invented testimonials attributed to named individuals is a consumer-protection risk in the UK (CPRs / ASA CAP 3.45 on unsubstantiated testimonials), and the "NICEIC contractor" attribution compounds the scheme-affiliation problem in open question 2. Either get three real customers to say these things on the record and keep the names, or cut the section until launch. Do not let this ship on the strength of a copy spec. "Unreal." also reads adolescent against the tone spec, which is a second reason to replace rather than restyle.
- What each quote asserts is at least true of the product: speak the job and the AI drafts the whole quote, `src/components/dashboard/NewQuote.tsx:68-71` and `:106` → `generateQuoteDraft` (`src/app/dashboard/quotes/actions.ts:100`); photo to EICR observations, `src/app/dashboard/certificates/actions.ts:476`; free plus 3.9% on payment, `src/lib/fees.ts:11` and `src/lib/access.ts:13-17`.
- **Citation corrected.** The earlier draft evidenced "quote from a voice note" with `src/components/dashboard/VoiceMaterials.tsx` used at `src/components/dashboard/QuoteEditor.tsx:151`. That component is **materials-by-voice only** — its own docblock (`VoiceMaterials.tsx:8-12`) says it parses "the parts used" into priced line items and that it "lives inside the quote + invoice builders". It does not draft a quote. The speak-the-whole-quote path is the quote builder's own header cluster, cited above.

---

## Section 13 — FAQ  [layout: 2-col, sticky heading left, accordion right]

Section id: `faq`.

H2: Here is what people ask before they start.

Body (left column, under the heading):
Everything worth knowing before you open an account. If your question is not here, ask us.
Link: `Contact us` -> /support

Detail — the accordion, in this order. Question, then answer.

`How much does TradePals cost?`
Nothing to sign up and nothing per person. We take 3.9% when an invoice is paid through the app. If the customer pays you in cash or by bank transfer, you mark the invoice paid and we take nothing. There is no subscription and no setup fee.

`Is there a free trial?`
There is nothing to trial into. The product is free to use and stays free to use. You only meet a cost when an invoice gets paid through the app.

`Are the certificates built to BS 7671?`
Yes. The EICR, EIC and Minor Works certificates follow the published BS 7671 model forms, the fire alarm certificate follows BS 5839 and the emergency lighting certificate follows BS 5266. The EV charging certificate also follows the IET Code of Practice, and generation and storage work notifies the DNO under EREC G98 or G99. Each one outputs as a PDF carrying your details, your registration and your logo.

`Does the voice feature really work on site?`
Describe the work the way you would to a colleague and the AI drafts the quote or fills the certificate in. You always see the draft and check every line before anything is sent or signed. If the site is too loud or the note runs long, type the same details instead — the same AI reads typed input.

`Can my whole team use it?`
Yes, and there are no seat fees. Roles and per-person permissions are included for everyone. You choose what each engineer gets: their assigned jobs only, money hidden, certificates on or off. When money is hidden it is hidden in the database, not just on the screen.

`Is my data mine, and can I get it out?`
Each firm's data is isolated from every other firm's by row-level security in the database. Jobs, invoices, certificates and reports export to a spreadsheet, and certificates download as PDFs. Card payments run on Stripe, so card details never reach us.

`Does it handle recurring jobs and maintenance contracts?`
Not yet. You can put repeat visits in the diary and duplicate a job, but there is no automatic recurrence and we are not going to pretend otherwise. It is on the roadmap.

`Can I order materials through it?`
Not yet. Ordering from a wholesaler is on the roadmap, and the Parts page in the app is a preview with placeholder data. Nothing is orderable today.

`Is there an API?`
Yes. There is a REST API and an MCP endpoint, with scoped keys you mint yourself from the Developers page, so your own tools and your own AI assistants can read and write your jobs. See the developer pages for the detail.
Link: `Developers` -> /developers

Visual: no imagery. White accordion rows on the light ground, `+` that rotates to `×` on open. Keep the existing
mechanic from `src/app/(marketing)/page.tsx:165-194`.

Evidence:
- Price answers: `src/lib/fees.ts:11`, `src/lib/access.ts:13-17`, `src/app/dashboard/invoices/actions.ts:182-185`. ⛔ "There is no subscription" and "nothing to trial into" are contradicted by the live App Store listing — open question 1.
- Standards answer: `src/app/dashboard/tools/page.tsx:59-68` names BS 5839 (`:63`), BS 5266 (`:64`), BS 7671 and the IET Code of Practice (`:65`), EREC G98 / G99 (`:68`). Branded output: name and logo at `src/components/cert-pdf/CertForms.tsx:40-41`, `:73-74`; the registration line is rendered from the certificate's `contractor_registration` field at `CertForms.tsx:1160` ("Registration / scheme"), which is a stored column (`src/lib/certificates.ts:146`, `:180`) and one of the fields the photo/voice autofill can populate (`src/app/dashboard/certificates/actions.ts:476`).
- No edition or amendment number is quoted in this answer on purpose. See open question 3 on BS 7671 Amendment 4.
- Voice answer: `src/components/dashboard/CertHeaderActions.tsx:74-106`, typed fallback at `:93-94`, review-before-sign toasts at `:85` and `:116`. Quote by voice: `src/components/dashboard/NewQuote.tsx:68-71` and `:106`, with the on-page instruction at `:184-185` ("use Record voice at the top-right — then Autofill with AI drafts the line items to edit below"), calling `generateQuoteDraft` (`src/app/dashboard/quotes/actions.ts:100`), which accepts `description`, `audioBase64` or `imageBase64` (`:105-107`).
- **The answer deliberately says "the quote or the certificate" and never the invoice.** That follows the brief. See open question 6 — the brief is out of date on this point and the invoice builder does have a recorder, so this answer is currently under-selling a shipped capability rather than over-selling one. Under-selling is the safe error; do not "fix" it without a founder decision.
- Team answer: `CLAUDE.md` employee access model (WEB-413), `src/lib/jobs.ts:132-146` (money omitted from the read), `supabase/migrations/web413_employee_access_model.sql:24-26` (`guard_job_mutation`), `src/lib/access.ts:13-17` (no seat fees), `src/lib/team-types.ts:95-101` (`EMPLOYEE_BUNDLE`: assigned jobs, money off, certificates on).
- Data answer: exports as listed under section 11. Isolation is row-level security scoped to the account — every read in `src/lib/jobs.ts` and `src/lib/certificates.ts` runs under the signed-in user's session with no service-role key on the request path; "isolated … by row-level security" replaced the vaguer "isolated from every other firm's" so the mechanism is stated rather than asserted. Stripe: `src/app/pay/[id]/EmbeddedPayment.tsx:32-47`.
- Recurring jobs answer: `src/app/dashboard/recurrence-actions.ts:11` — migration 080 is authored but not applied to production. Duplicate a job is real: `duplicateJob` in `src/app/dashboard/jobs/actions.ts`, registered at `src/app/dashboard/assistant/actions.ts:131`.
- Parts answer: `src/lib/nav.ts:83-93` — "Phase 1 is a FRONT-END PREVIEW only (placeholder data; ordering back-end not built yet)", flagged `comingSoon: true` at `:92`.
- API answer: `src/app/dashboard/developers/page.tsx:17-25` (scoped keys read from the `api_keys` table under RLS with `key_hash` column-revoked, plus `/functions/v1/api/v1` and `/functions/v1/mcp` composed at `:24-25`). **Do not publish the endpoint URLs on the marketing site yet** — `docs/marketing-site-v2.md:253-260` gates that on the API and MCP edge functions being merged and deployed to production; today they are on unmerged branches and staging only. The answer above names the capability without printing a base URL, which is what that gate allows. It also links `/developers`, which does not exist yet — see the route reality check in section 1.
- Deleted from the live FAQ: "Yes. Roles and permissions for everyone in the firm are included, even on the free plan" (`src/app/(marketing)/page.tsx:81`) — there are no plans. Also softened "output as a signed PDF an inspector will accept" (`:79`), which promises a third party's behaviour we cannot promise, and dropped "18th Edition" from the same answer (`:79`) for the reason in open question 3.

---

## Section 14 — Final CTA  [layout: single onyx panel, centred]

Section id: `start`.

H2: Put one job through it and see.

Body:
Sign up, open a job, speak the quote and send it. That takes about five minutes and costs nothing. If it does not save you an evening, you have lost nothing but the five minutes.

Detail — CTAs:
- White-on-onyx primary: `Get started free` -> https://app.tradepals.co/signup
- Secondary on the onyx panel: `Try the live demo` -> /demo

Detail — one line beneath the buttons: `No card. No trial to expire. No subscription, ever.`

Visual: one onyx `#0D0D0D` panel, `rounded-2xl`, centred copy, nothing else in it. No screenshot, no photo,
no blue.

Evidence:
- "Costs nothing" and "no subscription": `src/lib/access.ts:13-17`, `src/lib/fees.ts:11`. ⛔ **"No subscription, ever" is the single most exposed line on the page** given the App Store listing's four subscription SKUs. Open question 1 must be closed before this line ships.
- The demo is a real, unauthenticated surface: `src/app/demo/page.tsx`, with `jobs`, `schedule`, `customers` and `tools` sub-routes (`src/app/demo/*/page.tsx`, all four verified) and screenshots at `/public/screenshots/app-demo-*-desktop.png`.
- "Speak the quote and send it" is the quote path only, not the invoice path — **and the citation is corrected**. The recorder is the quote builder's own header cluster, `src/components/dashboard/NewQuote.tsx:68-71` and `:106`, feeding `generateQuoteDraft` (`src/app/dashboard/quotes/actions.ts:100`); the send is `sendQuote` (`src/app/dashboard/quotes/actions.ts:280`, registered at `src/app/dashboard/assistant/actions.ts:118`). The earlier draft cited `VoiceMaterials` at `QuoteEditor.tsx:151`, which is materials-by-voice inside an existing quote, not speaking a quote from scratch.
- Residual risk worth knowing: `sendQuote` calls the `send-quote` edge function (SPT-446) by raw fetch (`quotes/actions.ts:293-297`). Whether that function is deployed to the production Supabase project cannot be verified from this repo. The claim is implemented; confirm the function is live in prod before publishing a CTA that promises a send inside five minutes.

---

## Section 15 — Mega footer  [layout: 5 link columns + a left brand block, then a legal bar]

Section id: none (element is `footer`).

Detail — brand block, left:
- Wordmark: `TradePals` (logo `/logo.png`)
- One line: `Job management for UK electrical firms. Free to use, 3.9% only when an invoice gets paid.`
- One line: `Built in the UK.`
- Contact line: `Questions? ` + link `Talk to us` -> /support

Detail — column 1: `Win the work`
- `How it works` -> /how-it-works
- `Quotes` -> /how-it-works
- `Customers` -> /how-it-works
- `Pass a lead` -> /#network
- `Live demo` -> /demo

Detail — column 2: `Run the job`
- `The job record` -> /how-it-works
- `Schedule` -> /how-it-works
- `Projects` -> /how-it-works
- `Documents` -> /how-it-works

Detail — column 3: `Certify & comply`
- `Certificates` -> /certificates
- `Schedule of Test Results` -> /certificates
- `RAMS and danger notices` -> /certificates
- `Handover packs` -> /certificates
- `Calculators` -> /certificates

Detail — column 4: `Get paid & grow`
- `Pricing` -> /pricing
- `Coming from Tradify or Commusoft` -> /switch
- `Reporting` -> /how-it-works
- `Xero, QuickBooks, FreeAgent` -> /how-it-works

Detail — column 5: `Developers`
- `REST API` -> /developers
- `MCP` -> /mcp
- `For AI agents` -> /agents
- `llms.txt` -> /llms.txt

Detail — column 6: `Company`
- `About` -> /about
- `What's new` -> /whats-new
- `Support` -> /support
- `iPhone app` -> https://apps.apple.com/gb/app/tradepals/id6759353111

Detail — legal bar, bottom:
- `© 2026 TradePals`
- `Privacy` -> /privacy
- `Terms` -> /terms
- Theme toggle (keep the existing one working)
- One line, muted: `Built to BS 7671 · Payments by Stripe · UK-built`

Visual: footer sits on the light ground, hairline separation from the page above by spacing rather than a rule.
No newsletter input — there is no list behind it. No blue.

Evidence:
- Column contents map to `src/lib/nav.ts:48-141` and `src/app/dashboard/tools/page.tsx:48-126`, same as section 1.
- Integrations, exactly three: `src/lib/integrations-types.ts:12-16`. Never "50+ integrations".
- App Store URL: `src/lib/links.ts:13`.
- **Two stale instructions removed.** An earlier draft of this spec told the implementer to "fix the dead newsletter form at `src/components/marketing/SiteChrome.tsx:101-110`" and to replace "the three `href="#"` socials at `:164`, `:169`, `:176`". Neither exists. `SiteChrome.tsx` is 159 lines long, so those line numbers are past the end of the file; `:101-110` is the brand paragraph and the "Get the iOS app" link. A grep for `href="#"` across `src/components/marketing/` and `src/app/(marketing)/` returns **nothing**, and there is no newsletter input, no email field and no social icons anywhere in the marketing chrome. `MarketingNav.tsx`, `MarketingFooter.tsx` and `Security.tsx` have already been deleted, as `docs/marketing-site-v2.md:220` asked. The footer already renders the outcome columns from `nav-data.ts` (`SiteChrome.tsx:83-124`) plus a Developers column (`:122`) and a Legal column (`:124`). `docs/marketing-site-v2.md:146` still carries the old instruction; the plan row is out of date, not the code. Do not add social icons in order to then point them somewhere.
- The `Built to BS 7671` line replaces the current `Built to BS 7671 (18th Edition)` at `src/components/marketing/SiteChrome.tsx:131` — **not `:151`, as the earlier draft said.** See open question 3 for why the edition number comes off.
- `/mcp`, `/agents`, `/llms.txt` and `/developers` are phase-2 routes in `docs/marketing-site-v2.md:118-124` and none of them exists yet. Neither do `/how-it-works`, `/switch` or `/certificates`. Apply the route reality check in section 1 to every column here, not just the Developers one: ship only the links that resolve.

---

## Open questions for the founder

1. ⛔ **BLOCKER — the App Store listing still sells subscriptions, and this page says we do not.** Fetched 2026-07-30, https://apps.apple.com/gb/app/tradepals/id6759353111 shows Price "Free · In-App Purchases" and an In-App Purchases block reading `TradePals Grow £399.99`, `TradePals Grow £39.99`, `TradePals Core £199.99`, `TradePals Core £19.99`. Sections 10, 13 and 14 say "no subscription and no setup fee", "there is nothing to trial into", "no plan to be on and no trial to expire", "No subscription, ever." Section 7 puts an Apple badge on the page that takes a visitor to that listing in one tap. The code is right — WEB-326 removed every tier gate — but the storefront is stale, and project memory records the Apple IAP removal as decided on 2026-06-20 and never executed in App Store Connect. Three options: (a) deactivate the four SKUs in App Store Connect before this page ships, which is the only option that makes the copy true; (b) ship the page without the Apple badge and without section 7's App Store line, which loses a real asset; (c) weaken every no-subscription line to something like "nothing to pay to use the web app", which guts the strongest differentiator on the page. I recommend (a), and until it is done this page should not ship. The listing's description is also still on the pre-SPT-485 scope ("Quote, invoice and certify from your phone … get paid faster"), so it needs a rewrite in the same pass.

2. **The NICEIC and NAPIT logos in section 3.** The plan says keep the logos and reword the heading, and I have written the heading plus an explicit "not endorsed by any scheme provider" line. That reduces the risk but does not remove it: displaying a scheme body's registered trademark on your own marketing implies affiliation whatever the small print says, and both bodies police their marks. Section 12's "NICEIC contractor · Bristol" attribution on an unverified testimonial makes it worse, because it pairs the mark with a fabricated endorsement. Options: (a) keep the logos with the disclaimer as specced, (b) replace those two tiles with plain text tiles reading `BS 7671` and `BS 5839 / BS 5266` so the strip is standards-only, (c) get written permission. I would take (b) until (c) exists, and it costs the section nothing.

3. **BS 7671 Amendment 4 is in force and our declarations still cite Amendment 2.** `src/lib/specialist-certs.ts:162`, `:210` and `:253` all declare work "in accordance with BS 7671:2018+A2", while `src/lib/tests-types.ts:14` is already on `A4:2026`. Verified 2026-07-30: BS 7671:2018+A4:2026 was published 15 April 2026, can be implemented immediately, and the previous version — BS 7671:2018+A2:2022+A3:2024 — "will be withdrawn six months from today", i.e. 15 October 2026 (IET/BSI press release, https://www.theiet.org/media/press-releases/press-releases-2026/press-releases-2026-april-june/15-april-2026-iet-bsi-officially-publish-amendment-4-2026-to-bs-76712018-iet-wiring-regulations, retrieved 2026-07-30; product page https://shop.theiet.org/requirements-for-electrical-installations-iet-wiring-regulations-eighteenth-edition-bs-7671-2018-a4-2026, retrieved 2026-07-30). Note the declarations are **two** amendments behind, not one — A3:2024 also came and went. Because of that mismatch I have removed every edition and amendment number from this page and written `BS 7671` alone, which is true in all cases. The current site says "18th Edition" in five places: `src/components/marketing/SiteChrome.tsx:131`, `src/components/marketing/TrustStrip.tsx:10`, `src/components/marketing/Proof.tsx:12`, `src/components/marketing/illustrations/HeroBoard.tsx:88`, `src/app/(marketing)/about/page.tsx:19`, plus the live FAQ at `src/app/(marketing)/page.tsx:79`. This is a product ticket, not a copy ticket: update the specialist declarations to A4, then decide whether to advertise the amendment.
   - **Source correction:** the earlier draft cited https://www.electricalsafetyfirst.org.uk/media-centre/press-releases/2026/01/iet-bsi-publish-amendment-4-2026-to-bs-7671-2018-iet-wiring-regulations/ for this. That URL returned **HTTP 404** on 2026-07-30. It has been replaced with the IET's own press release, which opens and states the dates. Do not restore the ESF link.

4. **The three reviews in section 12 are not real.** Reproduced verbatim per your call, but they are attributed to named people who did not say them, sitting two sections below "This is what we believe." Confirm whether they ship. If they do, I would at minimum drop the invented town-and-scheme attributions and replace "Unreal." — it is the one adolescent word on the page.

5. **Section 7 has no phone-app feature claims, on purpose.** Everything a visitor reads on this page traces to a file in this repo, and the iPhone app's feature set lives in `~/sitepilot-mobile`. If you want the section to say what the app actually does on site — today's jobs, status, photos, notes, certificates — someone needs to write that against the mobile repo and it needs to reflect the post-SPT-485 field-execution scope, not the old money-and-quoting scope. The App Store description is not a usable source for it either; see open question 1.

6. **The brief says there is no voice recorder on the invoice builder. There is one.** `src/components/dashboard/InvoiceBuilder.tsx:105-134` wires a header `Record voice` / `Autofill with AI` cluster to `generateInvoiceDraft`, which per the code comment at `:105-107` "drafts the WHOLE invoice (labour + materials line items, plus any bill-to details mentioned) from a spoken or typed description" (WEB-376), registered via `useRegisterToolAssist(assistAutofill, { camera: false })` at `:134`, with the on-page instruction at `:292-293`. I have followed the brief and claimed voice only for quotes and certificates, so this page under-sells rather than over-sells. If WEB-376 is shipped and working, the brief and `docs/marketing-site-v2.md:214` both need updating before the copy sweep lands.

7. **Commusoft's "minimum four licences" is gone, and I have replaced it with something sourced.** I could not read the four-licence figure off any Commusoft page on 2026-07-30 — it appears only on review aggregators — so I cut it. In its place the panel uses Commusoft's own words from https://www.commusoft.com/en-gb/plans/ (retrieved 2026-07-30): "we are specifically designed for businesses with 6 or more staff", on a page that publishes no price and asks you to schedule a call. If you would rather say nothing about firm size, cut that clause too; the row's argument is the opacity and it survives either way.

8. **Section 4's admin figure is an all-sector figure, not a trade figure.** The 4.4 staff days a month is government data for businesses of one to four people across every sector; the only trade-specific number I could source is the 76% from BEBS, whose survey is from December 2024 and will be about nineteen months old at publication. If you want a trade-specific admin figure with a 2026 date, that needs either a newer BEBS release or our own survey of the first customers. I would rather run one figure short than publish a vendor blog's number.

9. **"Control Center" is American spelling on a British site.** It appears three times in this page's copy (section 5 body, section 7 body, section 7's second stacked line). It is the established product name across the codebase and `CLAUDE.md`, so I have left it rather than silently rebranding a product surface, but the tone spec says British English throughout. Either accept it as a proper noun or rename it site-wide and in the app at the same time. Do not fix it in one place only.

---

## What the fact-check changed

Copy changes, all made in place above:

1. Nav column 1: cut "or a call" — no telephony, call logging or voicemail capability exists anywhere in the repo.
2. Nav column 4: "Payouts straight to your bank" → "Payments straight to your bank", matching the Money page's own line, because the cash-out request path is marked deferred and legacy.
3. Section 4: "4.4 days a month" → "4.4 staff days a month" (the source's unit); "regulation and compliance" → "regulation" (the source's word).
4. Section 4: "electrical and engineering services firms" → "electrotechnical and engineering services businesses"; source line now credits BEBS to ECA with BESA, SELECT and SNIPEF, as the source does.
5. Section 5 card 1: "An enquiry arrives." → "An enquiry arrives by email."
6. Section 5 card 4: cut "and requests the payout to your bank"; replaced with "and marks it paid when the money lands".
7. Section 6 body: rewritten. "Already half filled before you start" and "goes straight into the client's handover pack" both overstated the code; replaced with the linking sequence the code actually implements and "one action away".
8. Section 7: "free on the App Store" → "free to download", and the stacked line likewise. Partial mitigation only — see open question 1.
9. Section 9 panel: cut "minimum four licences" (unsourced); substituted Commusoft's own "aimed at firms of six or more staff", and "after a demo" → "after a call" to match their CTA.
10. Section 11: H2 "What we believe." → "This is what we believe." so it is a full sentence, per the one hard tone rule.
11. Section 13 data answer: added "by row-level security in the database" so the isolation claim names its mechanism.
12. Section 15: removed the instructions to fix a newsletter form and three `href="#"` social icons. None of them exists.
13. Section 1: removed the false statement that the nav's only CTA is "Contact us".
14. Added a route reality check covering every 404 route the nav and footer link, not just the Developers column.

Citation repairs, where the pointer was to the right file but the wrong line or the wrong behaviour:

- `assistant/actions.ts`: `create_quote` description `:302` → `:301`; `mark_thread_read` / `mark_all_read` `:164` → `:164-165`; `link_cert_to_project` / `unlink` `:144` → `:144-145`; added `:299`, `:370` and `:357`.
- `certificates/actions.ts`: WEB-428 multi-photo `:459` → `:458`; circuits-row instruction `:475` → `:474`; function range `:455-495` → `:452-499`. `:476` was correct.
- `CertHeaderActions.tsx`: voice toast `:87` → `:85`; photo toast `:117` → `:116`; typed fallback `:95-97` → `:93-94`; file input `:184-185` → `:183-190`.
- `tools/page.tsx`: "fill by voice" `:78` → `:76`; circuit table by voice `:83` → `:82`; catalogue range `:57-123` → `:48-126`; testing tools `:75-86` → `:74-85`.
- `(marketing)/page.tsx`: reviews array `:73-77` → `:72-74`; "even on the free plan" `:82` → `:81`; reviews block `:139-166` → `:139-162`; FAQ block `:169-195` → `:165-194`.
- `SiteChrome.tsx`: "18th Edition" line `:151` → `:131`; logo heights were never in this file at all, they are `(marketing)/page.tsx:26-30`.
- `nav.ts`: `:48-121` → `:48-141`; Parts `:84-92` → `:83-93`.
- `jobs.ts`: `:190-191` → `:185` and `:191`; money-blind docblock `:132-147` → `:132-139` with the select at `:140-146`.
- `links.ts`: `:23-25` → `:22-24`; App Store URL `:14` → `:13`; Android note `:8-11` → `:9-11`.
- `access.ts`: `:12-16` → `:13-17` throughout.
- `fees.ts`: lockstep note `:6-9` → `:7-9`.
- `schedule/page.tsx`: `:20-24` → `:19-24`, plus the prop hand-off at `:47`.
- `marketing-site-v2.md`: founder call on reviews `:76` → `:75`; About "seeking to partner" `:214` → `:215`.
- Branded certificate PDFs: `settings/actions.ts:76` (`updateBranding`) was the wrong behaviour entirely — replaced with `src/app/pdf/certificate/[id]/page.tsx:70-79` and `src/components/cert-pdf/CertForms.tsx:40-41`, `:73-74`, `:1160`.
- Speak-the-quote: `VoiceMaterials.tsx` at `QuoteEditor.tsx:151` was the wrong behaviour (materials-by-voice, and it is used in the invoice builder too) — replaced with `NewQuote.tsx:68-71`, `:106`, `:184-185` and `quotes/actions.ts:100`.

External sources, all re-fetched 2026-07-30:

- Tradify £34 / £37 / £44 per user per month, 14-day trial — **confirmed unchanged**. Arithmetic recomputed: £444 / £4,440 / £11,100 all correct.
- DBT Business Perceptions Survey 2024, 4.4 staff days — **confirmed** by extracting the PDF text; found at p.5 (executive summary) and p.35 (main body), published 21 October 2025, fieldwork 21 Oct 2024 – 24 Jan 2025, 2,000 CATI interviews by IFF Research. gov.uk landing page confirms the date and links the same PDF.
- Small Business Commissioner / DBT late-payments research, 86 hours and £17,000 — **confirmed verbatim**, published 31 July 2025.
- ECA BEBS 76% — **confirmed verbatim**, byline "05 December 24"; attribution and respondent description corrected to the source's own wording.
- Commusoft — publishes **no** price; `commusoft.co.uk/pricing/` 301s away and `commusoft.com/en-gb/pricing/` 404s; the live page is `/en-gb/plans/`. "Minimum four licences" **could not be sourced** and was cut.
- Electrical Safety First press release on Amendment 4 — **404, pulled**. Replaced with the IET/BSI press release and the IET shop page, both of which open and confirm 15 April 2026 publication and 15 October 2026 withdrawal of A2:2022+A3:2024.
- Apple App Store listing — **live, and it contradicts the page.** See open question 1.

Checks that came back clean: no exclamation marks anywhere in the file; no "free plan" language in the copy; no
voice-to-invoice claim; NICEIC and NAPIT are never called partners; recurring jobs are sold nowhere and are
correctly answered "not yet"; parts ordering is labelled roadmap and preview-only; "50+ integrations" appears
nowhere and exactly three are named; **no certificate count appears anywhere in the copy, a badge or an alt
attribute**; every H2 now ends in a period and is a full sentence; British English throughout apart from the
product name flagged in open question 9; all eighteen image paths referenced in this spec were confirmed to exist
in `public/`.
