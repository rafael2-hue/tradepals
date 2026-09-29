# /switch — copy spec
Status: draft, authored 2026-07-30 (marketing site v2 workflow, phase 1 ticket 5). Adversarially fact-checked 2026-07-30 — every product claim re-read against the code, every vendor page re-fetched, the payment path read off the deployed production edge function.
Purpose: convince a firm already paying for Tradify, Commusoft, Powered Now or Joblogic that TradePals is the same software they already know how to use, plus three things that generation cannot do, at £0 in licence cost — and to be honest enough about the gaps that the argument survives being checked.
Primary CTA: Get started free -> https://app.tradepals.co/signup
Secondary CTA: Try the live demo -> /demo

## Metadata
title: Coming from Tradify or Commusoft? | TradePals
description: The same job management your firm already runs, plus voice on site and AI-drafted certificate observations. No subscription. 3.9% only on paid invoices.

---

## Section 1 — Hero  [layout: hero, light ground #f6f7f9, white card, no image behind the text]

H1: Keep the job management you know. Drop the subscription.

Body:
TradePals runs jobs, the schedule, customers, quotes, invoices, your team, reporting and documents. It is the same shape of software your firm already uses, so nobody has to relearn their day.

It adds three things that generation of software cannot do. You speak the paperwork on site instead of typing it at the kitchen table. You photograph a board and the observations come back coded. And an assistant does the admin rather than describing how to do it.

There are no seats to buy and no plans to choose between. You pay 3.9% when a customer pays an invoice through the app, and nothing the rest of the time.

Detail:
- Primary button: `Get started free` -> https://app.tradepals.co/signup
- Secondary button: `Try the live demo` -> /demo
- Small line under the buttons, muted: `No card. No trial clock. Nothing to cancel.`

Visual: none. Text only on the light ground, so the first onyx panel further down lands harder.

Evidence:
- Jobs, schedule, customers, tools, certificates, documents, team, reporting are all real nav destinations: `src/lib/nav.ts:52-140` (the `NAV` array, closing at `:141`)
- Fee rate and the "only when paid through the app" scope: `src/lib/fees.ts:11`, `src/components/dashboard/InvoiceBuilder.tsx:445`
- No plans or tiers exist to choose between — **in code**, not just in a doc: `src/lib/access.ts:14-16` ("WEB-326 (PAYG pivot): there are NO plans any more — every feature is available to every account… nothing may gate or render on tier"). Doc mirror: `CLAUDE.md:70`
- Voice on certificates and field tools: `src/components/dashboard/CertHeaderActions.tsx:74-75`, `src/app/dashboard/certificates/actions.ts:452-503`
- Photo of a board returns coded observations: `src/app/dashboard/certificates/actions.ts:474-476`
- Assistant performs actions: `src/app/dashboard/assistant/actions.ts:109-188`, `:436-441`
- Signup URL: `src/lib/links.ts:25`. Demo route exists: `src/app/demo/page.tsx`
- ⚠️ **Fact-check note.** "that generation of software cannot do" is the founder-approved generational framing (`docs/marketing-site-v2.md:37`) and stays. It is a category statement, **not** a per-vendor feature audit — we have not audited Tradify's, Commusoft's, Powered Now's or Joblogic's current feature lists. See implementation notes: no vendor may be named on this page next to an assertion that it lacks a feature.

---

## Section 2 — What stays the same  [layout: 2-col list, twelve rows, no icons on the rows]

H2: Everything you use every day is already here.

Body:
Switching job-management software fails when the new one is missing a surface the firm depends on. So before anything else, here is the whole working day, and where it lives.

Detail (row title in bold, then the exact subtitle):
- **Jobs.** A record per piece of work, with status, who it is assigned to, labels, notes, and the certificates and documents attached to it.
- **Schedule.** A calendar of the firm's work. An engineer sees only what is assigned to them. An owner sees everyone, with a filter per engineer.
- **Customers.** The customer record and the work you have done for them, exportable to CSV whenever you want it.
- **Projects.** Group a run of jobs under one project, with members, snags and comments.
- **Quotes.** Build it and send it. Say the materials out loud and they come back as priced lines you can edit.
- **Invoices.** The amount comes off the job's own quote rather than being retyped. Send it and take the payment. The fee and what you receive are shown before you send.
- **Inbox.** The enquiry arrives as an email and becomes a job without anybody retyping it.
- **Certificates.** EIC, EICR, Minor Works, PAT, fire alarm to BS 5839, emergency lighting to BS 5266, EV charger, Solar PV, battery storage, and G98/G99 DNO notification.
- **Field tools.** Schedule of test results, circuit schedule, RAMS, electrical danger notification, service and callout report, handover pack, and nine electrical calculators.
- **Team.** Invite staff, set the role, and set what each person can see and do, one capability at a time.
- **Reporting.** Money in, this month, outstanding, paid jobs, average time to paid, revenue over time and revenue per engineer.
- **Documents.** One folder for the firm's files, with folders and tags, so the pack is one click away on site.

Visual: two real app screenshots side by side, no browser chrome, subtle border per app rule #12.
- `public/screenshots/app-dashboard-jobs-desktop.png` (exists, verified 2026-07-30)
- `public/screenshots/app-dashboard-schedule-desktop.png` (exists, verified 2026-07-30)

Evidence:
- Jobs / Projects / Customers / Tools / Certificates / Documents / Schedule / Inbox as nav destinations: `src/lib/nav.ts:52-96`
- Reporting `src/lib/nav.ts:107`, Team `src/lib/nav.ts:108`
- Job record fields (status, assignee, labels, notes, linked certs): `src/lib/jobs.ts:145`, `src/app/dashboard/assistant/actions.ts:125-136`
- Schedule scoping, engineer sees own jobs, admin sees all with a per-engineer filter: `src/app/dashboard/schedule/page.tsx:16-21`
- Customers CSV export: `src/components/dashboard/CustomersActions.tsx:24-46`, button at `:77-81`
- Projects with members, snags, comments: `src/app/dashboard/assistant/actions.ts:137-150`
- Quote materials by voice: `src/components/dashboard/VoiceMaterials.tsx:1-12`, used at `src/components/dashboard/QuoteEditor.tsx:151`
- **Invoice amount derived from the job's quote, server-side:** `src/app/dashboard/invoices/actions.ts:26` ("The amount is derived SERVER-SIDE from the job's quote (WEB-15 — never trust a client amount)") and `:61-63` (`const q = row.official_quote ?? row.quote`). Fee and net shown pre-send: `src/components/dashboard/InvoiceBuilder.tsx:435-445`
  ⚠️ The earlier draft cited `InvoiceBuilder.tsx:105-118` for this. That range is the voice/AI **autofill** block, not the quote carry-over — right file, wrong behaviour. Corrected.
- Email becomes a job: `src/components/dashboard/InboxView.tsx:683-696`
- The certificate types, named — **never counted anywhere, including alt text:** `src/app/dashboard/tools/page.tsx:59-68`
- Field tools: schedule of test results `src/app/dashboard/tools/page.tsx:74-79`, circuit schedule `:80-85`, service and callout report `:105-110`, RAMS `:116`, danger notification `:117`, handover pack `:123`, and exactly nine calculators at `:91-99`
- Per-person capabilities: `src/lib/team-types.ts:44-54`, `:95-105`
- Reporting metrics: `src/components/dashboard/ReportingView.tsx:110-118` (tiles), `:120-122` (revenue over time), `:195-205` (per-staff revenue)
- Documents with folders and tags: `src/components/dashboard/DocumentsLibrary.tsx:23`

---

## Section 3 — What is new  [layout: 3-up grid, white cards on the light ground]

H2: These three are the reason to move.

Body:
The surfaces above are what a firm expects any job-management package to have. These three sit on top of them.

Detail (card title in bold, then the exact body of the card):

- **You say it, on site, with your gloves on.**
  Press record, describe the job out loud, and the form fills in from what you said. It works on the certificate, on the schedule of test results, on the circuit schedule, on the RAMS pack, on the danger notification, on the callout report, and on a quote's materials. You review what it wrote before anything is saved. Nothing is sent on your behalf.

- **Photograph the board and get the observations back coded.**
  Photograph the consumer unit, the circuit labels and any paper schedule. They are sent together and read together. It comes back with the installation details, a schedule-of-test-results row per way on the board, and observations already carrying a C1, C2, C3 or FI code with a location and a recommendation. You correct what is wrong. It is a first draft, written by something that has read the board, not a blank form.

- **An assistant that does the admin, not one that explains it.**
  Ask it to invoice the Hadley job, reassign tomorrow's callout, chase the unpaid quote, add the customer, mark the job complete. It does about seventy things across the app. Nothing runs on its own: it tells you what it is about to do, you press Confirm, and it works inside the same permissions as the person signed in.

Visual:
- Card 1: real photography needed. An electrician at a consumer unit, phone in hand, recording. **Not in the repo — asset gap, flag to the photography pass.** Interim: `public/screenshots/app-dashboard-certificates-new-mobile.png`
- Card 2: `public/hero/certificate.png` (the filled certificate), or `public/screenshots/app-dashboard-certificates-new-desktop.png`
- Card 3: `public/screenshots/app-dashboard-assistant-desktop.png`

Evidence:
- Voice is a press, not a hold, and the two surfaces differ. On the certificate editor one button records and "on the second press stops + fills" (`src/components/dashboard/CertHeaderActions.tsx:74-75`). On the tool pages the shared control **holds** the audio on stop — "Voice captured — tap Autofill" — and a separate Autofill button sends it (`src/components/dashboard/ToolAssist.tsx:88-99`).
  ⚠️ The earlier draft said "Hold the record button", which no surface does. A mid-pass fix then said "press it again and the form fills in", which is true of the certificate but not of the five tool pages. The copy now says "press record, describe the job out loud, and the form fills in from what you said", which holds on both. **Do not re-specify the button count** — it differs by surface.
- Voice autofill accepts audio and returns certificate fields: `src/app/dashboard/certificates/actions.ts:452-503`; specialist types (PAT, fire alarm, emergency lighting, EV…) at `:515` onward
- Voice on tests, circuit schedule, service report, RAMS, danger notification — each editor registers an audio autofill with the shared provider: `src/components/dashboard/TestsTool.tsx:128,141`; `CircuitScheduleTool.tsx:93,108`; `ServiceReportTool.tsx:119,136`; `RamsTool.tsx:59,70`; `EdnTool.tsx:55,63`. The provider owns the mic: `src/components/dashboard/ToolAssist.tsx:59`
- Voice on a quote's materials: `src/components/dashboard/VoiceMaterials.tsx:1-12`, `src/components/dashboard/QuoteEditor.tsx:151`
- Multi-photo capture read together: `src/components/dashboard/CertHeaderActions.tsx:108-118`, `src/app/dashboard/certificates/actions.ts:462`, `:471-473`
  ⚠️ The earlier draft said "Take as many photos as you need." There is a real ceiling — the Server Action body cap, with its own error toast "Those photos were too large to send together — try fewer or smaller photos" (`CertHeaderActions.tsx:118-125`). The unbounded promise is gone.
- One circuits row per way, and observations coded C1/C2/C3/FI with location and recommendation: `src/app/dashboard/certificates/actions.ts:474` and `:476`
- "Review below" before save: `src/components/dashboard/CertHeaderActions.tsx:85` (voice) and `:116` (photos)
- About seventy write actions: `src/app/dashboard/assistant/actions.ts:109-188` — exactly 70 entries in `ACTION_TOOLS`, counted 2026-07-30
- Runs only on an explicit Confirm: every action arrives as `status: "proposed"` (`src/components/dashboard/AssistantChat.tsx:207`) and executes only from the Confirm button (`:334`, `:343` → `runAction` at `:226-241`). Server-side the action step only ever returns an intent, never a write: `src/app/dashboard/assistant/actions.ts:436-441`
- ⚠️ **Do not restore "every one of them shows you exactly what it is about to do."** It is false. `TOOL_LABEL` names 14 of the 70 tools (`AssistantChat.tsx:24-39`) and `argLines` renders a structured argument preview for 7 (`:57-76`); every other tool falls back to a bare "Action" heading with no argument lines (`:337`). What is true is what the copy now says: it states its intent in the message, and nothing runs before Confirm.
- Bounded by the signed-in user's permissions: the assistant module asserts nothing itself — it delegates to the same server actions the tabs use, and those assert the capability (`src/app/dashboard/invoices/actions.ts:36`, `:188`, `:305`, `:371`, `:484`; `src/app/dashboard/jobs/actions.ts:255`, `:502`, `:525`) with RLS underneath (`src/app/dashboard/assistant/actions.ts:529-538`). Financial **reads** are gated at `:483` and `:510`. This is why the copy says "works inside the same permissions" and not "can never do anything they are not allowed to do" — the latter is an absolute the code does not prove in one place.

---

## Section 4 — What the subscriptions cost  [layout: onyx stat panel, full-width, one table inside it, horizontally scrollable on mobile]

H2: Here is what the subscriptions cost.

Body:
Every figure below is the vendor's own published price, taken from their own pricing page on 30 July 2026 and linked so you can check it. Where a vendor does not publish a price, we have not put one in. That blank is the point.

Detail — table. Column headers, then rows verbatim:

| Software | Published price | How it is charged | 3 people | 10 people | 25 people |
|---|---|---|---|---|---|
| **Tradify** | Lite £34, Pro £37, Plus £44 per user per month | Per user, per month. Published. 14-day trial | £1,332 a year on Pro | £4,440 a year on Pro | £11,100 a year on Pro |
| **Powered Now** | Business £28, Professional £32, Premium £40 per user per month. £280, £320, £400 per user per year | Per user, VAT excluded. Published. 14-day trial, no card | £960 a year on Professional | £3,200 a year on Professional | £8,000 a year on Professional |
| **Joblogic** | Standard from £45 per user per month, billed annually. Premium is "Pricing on request". Enterprise is "Custom pricing" | Per user. One tier published, two not | from £1,620 a year on Standard | from £5,400 a year on Standard | from £13,500 a year on Standard |
| **Commusoft** | No price anywhere on the site | Quote only, after a call. The plans are named. None of them carries a figure | You cannot find out without booking a call | You cannot find out without booking a call | You cannot find out without booking a call |
| **TradePals** | £0 | 3.9% when a customer pays an invoice through the app. No seats, no minimum, no term | **£0** | **£0** | **£0** |

Footnote line inside the panel, small, muted:
`Prices as published by each vendor on 30 July 2026. Annual figures are the published per-user price multiplied by headcount and by twelve months, or by the vendor's own annual rate where they publish one. Joblogic publishes Standard as "from £45", so its figures are a floor, not a quote. Base plans only: optional extras a vendor sells on top are not counted. Powered Now states its prices exclude VAT. Tradify and Joblogic do not say either way.`

Second footnote line:
`Commusoft's own site states it is "specifically designed for businesses with 6 or more staff".`

Visual: no image. Onyx `#0D0D0D` panel, white text, the TradePals row set apart by weight only. Blue must not appear here.

Evidence — all four vendor pages re-fetched 2026-07-30 during the fact-check pass, not carried over from the brief:
- Tradify: "£34 per user/month" (Lite), "£37 per user/month" (Pro), "£44 per user/month" (Plus), "Free for 14 Days". No annual option shown, no minimum user count stated, VAT not mentioned, Custom plan is phone-only. Also lists optional add-ons — Instant Website "£10 per month" and text messages at "£0.10 per message" — which is why the footnote says base plans only. https://www.tradifyhq.com/en-gb/pricing, retrieved 2026-07-30
- Powered Now: Business "£28/Month" or "£280/Year", Professional "£32/Month" or "£320/Year", Premium "£40/Month" or "£400/Year"; "Pricing is based per user, VAT excluded"; "14-day trial, no card required"; no minimum user count stated. https://www.powerednow.com/pricing, retrieved 2026-07-30
- Joblogic: Standard "From £45 per user / month, billed annually" with the vendor's own worked example "5-user team = £225/month"; Premium "Pricing on request", "Tailored to your team size and modules"; Enterprise "Custom pricing". No minimum licence count stated, VAT not stated. https://www.joblogic.com/pricing/, retrieved 2026-07-30
- Commusoft: no numeric price published. Plans named Go Paperless, Customer Journey, Automation. Licences are Contracted ("committed to for a 12-month contract period, which renews on an annual basis"), monthly rolling, or daily. Verbatim: "Commusoft is specifically designed for businesses with 6 or more staff". https://www.commusoft.com/en-gb/plans/, retrieved 2026-07-30
- TradePals fee: `src/lib/fees.ts:11` (`PLATFORM_FEE_RATE = 0.039`). No tiers or plans: `src/lib/access.ts:14-16`
- Arithmetic, recomputed 2026-07-30: 3 × £37 = £111, × 12 = £1,332. 10 × £37 = £370, × 12 = £4,440. 25 × £37 = £925, × 12 = £11,100. 3 × £320 = £960. 10 × £320 = £3,200. 25 × £320 = £8,000. 3 × £45 = £135, × 12 = £1,620. 10 × £45 = £450, × 12 = £5,400. 25 × £45 = £1,125, × 12 = £13,500. Joblogic's own worked example checks out too: 5 × £45 = £225 a month
- **Pulled:** the earlier draft rendered Joblogic's figures as firm prices. The vendor publishes "from £45", so every Joblogic figure now carries "from" and the footnote states it is a floor.
- **Pulled:** the earlier draft's second footnote inferred "so a three-person firm is outside what they sell." "Designed for" is not "will not sell to you", and the source does not support the inference. The verbatim quote stands on its own.
- **Gap:** Simpro is deliberately absent. Its pricing pages (https://www.simprogroup.com/pricing and https://www.simprogroup.com/uk/pricing) returned HTTP 403 to every retrieval attempt, re-tested 2026-07-30 with a browser user-agent — still 403 on both. No figure and no wording could be sourced first-hand. Do not add a Simpro row until someone opens the page in a browser and records what it says. Never substitute a third-party estimate.

---

## Section 5 — The sums  [layout: 3-up grid of white cards, one per firm size]

H2: Here are the sums, so you can check them.

Body:
Nobody should take a price comparison on trust. Multiply the vendor's published per-user price by your headcount and by twelve. That is it. None of them publishes a volume discount on the tier priced here, so the number scales in a straight line with the number of people you employ.

Detail (card title in bold, then the exact lines of the card):

- **A three-person firm.**
  Tradify Pro: 3 × £37 = £111 a month, £1,332 a year.
  Powered Now Professional, billed annually: 3 × £320 = £960 a year.
  Joblogic Standard, from £45 a user: 3 × £45 = £135 a month, £1,620 a year at the published floor.
  Commusoft: no published price, and their site says the product is designed for firms of six or more staff.
  TradePals: £0 a year. 3.9% when a customer pays an invoice through the app.

- **A ten-person firm.**
  Tradify Pro: 10 × £37 = £370 a month, £4,440 a year.
  Powered Now Professional, billed annually: 10 × £320 = £3,200 a year.
  Joblogic Standard, from £45 a user: 10 × £45 = £450 a month, £5,400 a year at the published floor.
  Commusoft: unknown until you book a call.
  TradePals: £0 a year. 3.9% when a customer pays an invoice through the app.

- **A twenty-five-person firm.**
  Tradify Pro: 25 × £37 = £925 a month, £11,100 a year.
  Powered Now Professional, billed annually: 25 × £320 = £8,000 a year.
  Joblogic Standard, from £45 a user: 25 × £45 = £1,125 a month, £13,500 a year at the published floor.
  Commusoft: unknown until you book a call.
  TradePals: £0 a year. 3.9% when a customer pays an invoice through the app.

Closing line under the three cards, plain, not bold:
Add a person to a subscription and the bill goes up. Add a person here and it does not.

Visual: none. Numbers only. Keep the three cards the same height.

Evidence: as section 4. Every product of the multiplication is shown in the copy itself so a reader can verify it without a calculator. Two corrections against the earlier draft: "no volume discount published by any of them" over-reached, because Joblogic's Premium tier is "Tailored to your team size and modules" — the claim is now narrowed to the tiers actually priced here; and "Commusoft: not sold to you" over-read "designed for businesses with 6 or more staff", so it now reports what the page says.

---

## Section 6 — Where the fee turns against you  [layout: 2-col, plain type, no card]

H2: There is a point where 3.9% costs more than a subscription.

Body:
We would rather you heard this from us than worked it out three months in. Divide a yearly subscription by 0.039 and you get the amount of card-paid invoicing at which our fee matches what you are paying now. Below that line we are cheaper. Above it, a per-seat subscription is cheaper, and you should say so to us.

Detail:
- Ten people on Tradify Pro: £4,440 ÷ 0.039 = £113,846 of invoices paid through the app in a year.
- Ten people on Joblogic Standard: £5,400 ÷ 0.039 = £138,462, and more if your Joblogic quote is above the published floor.
- Ten people on Powered Now Professional: £3,200 ÷ 0.039 = £82,051.
- Twenty-five people on Tradify Pro: £11,100 ÷ 0.039 = £284,615.

Then, as running copy under the list:
Two things move that line, and both are in your hands. The fee applies only to invoices your customer pays through the app, so anything settled by bank transfer or cash carries no fee at all. And taking a card payment costs money whatever software you use: Stripe's published rate for a standard UK card is 1.5% plus 20p.

On a £1,000 invoice paid through the app our fee is £39, and the app shows you receiving £961 before you press send.

Visual: none, or a small real crop of the invoice total block showing "TradePals fee (3.9%)" and "You receive". Crop from `public/hero/invoice.png`.

Evidence:
- 3.9% rate: `src/lib/fees.ts:11`. Fee on an amount: `src/lib/fees.ts:17-19`. What the electrician receives: `src/lib/fees.ts:21-24`
- The builder shows the fee and "You receive" before sending, with the line "The 3.9% fee is only taken when the customer pays through TradePals": `src/components/dashboard/InvoiceBuilder.tsx:435-445`
- Bank transfer or cash carries no fee: already published at `src/app/(marketing)/pricing/page.tsx:94-97`
- Stripe published UK rate: "1.5% + 20p" for standard UK cards (premium UK cards "2.8% + 20p", EEA "2.5% + 20p", international "3.15% + 20p"): https://stripe.com/gb/pricing, retrieved 2026-07-30. The copy names only the standard UK card rate and says so.
- Arithmetic, recomputed 2026-07-30: 4440 ÷ 0.039 = 113,846.15. 5400 ÷ 0.039 = 138,461.54 → £138,462. 3200 ÷ 0.039 = 82,051.28. 11,100 ÷ 0.039 = 284,615.38. 3.9% of £1,000 = £39.00, leaving £961.00
- **Resolved: the 3.9% is not Stripe's fee on top of ours for the electrician.** The deployed production function was read during this pass (`create-payment-intent`, project `rlvypiebdocvcqitdcmf`, version 43, ACTIVE): it creates a destination charge for the gross amount with `application_fee_amount = feePence(amount) + referralCutPence(...)`, `transfer_data.destination` and `on_behalf_of` both set to the electrician's connected account. Stripe's own Connect documentation states that for destination charges "Stripe prélève les frais sur le compte de votre plateforme" (Stripe debits the fees from your platform account), and that setting `on_behalf_of` changes only which country's fee schedule applies to the fees "facturés au compte de votre plateforme" (https://docs.stripe.com/connect/charges, retrieved 2026-07-30). So the electrician's connected account receives gross minus the application fee, which matches `netOf` in `src/lib/fees.ts:21-24` and the builder's preview.
- ⚠️ **Pulled: "You are never guessing."** The application fee is 3.9% **plus any referral cut** (`supabase/functions/_shared/fees.ts` in the deployed bundle: `feePence(amountPence) + referralCutPence(referral, amountPence)`), and a referral cut is 1–30% set by whoever passed the lead, 10% by default (`src/app/dashboard/network/page.tsx:66`). `netOf` subtracts only the 3.9%, so on a job received through the network the previewed "You receive" is higher than what lands. The £39/£961 sentence stays because it is correct for a job the firm won itself; the absolute claim goes. See open questions.
- **Do not add** a line claiming the 3.9% is inclusive of Stripe's processing. It is arithmetically derivable now (see open question 3) but it is a margin disclosure, which is the founder's call, not a copy fix.

---

## Section 7 — Staff and money  [layout: 2-col, copy left, screenshot right]

H2: Your staff see the job. They do not see the money.

Body:
This is the question that decides whether you can put the whole team on it. A new employee starts money-blind by default, and the enforcement is not cosmetic.

An engineer's account gives them the work assigned to them, the tools they need on site and their certificates. Job values, quotes, invoices and payouts are not in that account at all. When a money-blind account opens a job, the money columns are never fetched from the database in the first place, so the figure does not reach the page, the browser or a log file. And the database itself refuses a money change from somebody who is only the assignee, whatever the interface in front of it says.

You set it per person, one capability at a time, not by buying a cheaper seat.

Visual: `public/screenshots/app-dashboard-team-desktop.png` (the members and access panel, exists, verified 2026-07-30).

Evidence:
- Money-blind by default: `EMPLOYEE_BUNDLE` sets `view_financials: false` and `create_quotes: false` for a fresh employee, and `canCapability` falls back to that map when a key is unset — `src/lib/team-types.ts:88-105`
- Money columns omitted from the read: `jobSelect(canMoney)` builds a select string without `amount_held`, the quote totals and `invoices(amount)` — `src/lib/jobs.ts:132-147`, applied at `:177`, value forced to 0 at `:199`
- **Database-level guard, verified live on production, not inferred from a comment.** `guard_job_mutation()` is deployed on project `rlvypiebdocvcqitdcmf` as trigger `jobs_guard_mutation` on `public.jobs`, enabled. Its body raises `42501` when a caller who is neither the job's `electrician_id` nor an account admin of the same account changes `invoice_amount`, `payment_status`, `invoice_status` or `amount_held`. Read from `pg_get_functiondef` on 2026-07-30.
  ⚠️ The earlier draft cited `supabase/migrations/web413_employee_access_model.sql:24`, which is only a **comment** saying the trigger "ALREADY blocks" those writes — and that file is not in either repo's tracked migration chain, so the citation proved nothing. The claim survives on the production check above; the citation is repaired.
- Per-person capabilities are independent of each other: `src/lib/team-types.ts:44-54`. The two WEB-413 keys (`create_quotes`, `use_certificates`) are live in production's `set_staff_permission` allow-list, so the toggles persist — verified 2026-07-30, same pass.
- No cheaper seat exists to buy, because there are no tiers: `src/lib/access.ts:14-16`
- **Pulled:** "This is usually the first question a twenty-five-person firm asks, and it is usually answered with a switch in a settings screen." Two unsourced claims in one sentence — one about customer behaviour we have not measured, one about how competitors implement it. Replaced with the code-backed default.

---

## Section 8 — The honest gaps  [layout: accordion, nine rows, closed by default]

H2: Here is what we do not have yet.

Body:
This is the list we would want if we were the ones switching. If one of these is how your firm runs, do not move yet, and tell us which one it is.

Detail (row label in bold, then the exact body of the row):

- **Timesheets and time tracking.** Not built. If payroll runs off hours captured in your software, we cannot do that job today.
- **Job costing.** We report money in, money outstanding, average time to paid and revenue per engineer. We do not track cost against a job, so there is no profit-per-job figure.
- **Stock control and purchase orders.** Not built. No van stock, no goods-in, no supplier POs.
- **Parts ordering.** A preview only. The screen is in the app and labelled coming soon. The ordering behind it is not finished, so do not plan around it.
- **Repeating jobs.** Not switched on yet. If most of your work is a recurring service contract, wait for us.
- **Accounting.** Three integrations: Xero, QuickBooks and FreeAgent. If your books are in Sage, we do not connect to it.
- **Certificate breadth.** A firm that sells a form library will have forms we do not. We name every type we do have, so check the list before you move, and ask us if the one you need is missing.
- **Android.** The iPhone app is on the App Store. Android is not launched.
- **Importing your old data.** There is no importer. The next section sets out exactly what to do instead.

Visual: none. Plain type. Do not soften this section with an illustration.

Evidence — every "not built" re-tested with a repo-wide search on 2026-07-30:
- Timesheets: `grep -rniE 'timesheet|time.tracking|clock.in|clock.out' src/` → zero matches
- Job costing: `grep -rniE 'job.cost|jobcost|gross.margin|profit' src/` → one match, `src/app/terms/page.tsx:135` ("loss of profit" in the liability clause). No costing feature. What reporting does cover: `src/components/dashboard/ReportingView.tsx:110-118`, `:195-205`
- Stock and purchase orders: `grep -rniE 'purchase.order|van.stock|goods.in|stock.level|inventory' src/` → one match, a comment in `src/lib/email/templates.ts:370` using "inventory" to mean a list. No stock feature
- Parts is a front-end preview, `comingSoon: true`: `src/lib/nav.ts:83-93` — the code's own comment at `:84-85` says "Phase 1 is a FRONT-END PREVIEW only (placeholder data; ordering back-end not built yet)", flag at `:92`
- Recurrence is authored but migration 080 is not applied to production, so a write returns an error: `src/app/dashboard/recurrence-actions.ts:7-15`
- Exactly three accounting providers, and no Sage: `src/lib/integrations-types.ts:2` (the `IntegrationProvider` union) and `:12-16` (`PROVIDERS`)
- Certificate types we do have, named: `src/app/dashboard/tools/page.tsx:59-68`. Do not put a count on this page
- iOS listing live (Apple ID 6759353111), Android not launched: `src/lib/links.ts:5-15`
- No import path in the app. CSV appears only as export: `src/components/dashboard/CustomersActions.tsx:24-46`, `src/components/dashboard/JobsToolbar.tsx:41-45`, `src/components/dashboard/CustomersTable.tsx:176-180`. A repo-wide search for an import UI on 2026-07-30 found only the PDF editor's "Import a PDF to edit" (`src/components/dashboard/PdfEditor.tsx:449`), which is a document tool, not a data importer

---

## Section 9 — Migration  [layout: numbered steps, six rows, single column]

H2: Here is what actually happens to your data.

Body:
There is no importer, and we are not going to pretend otherwise. What follows is the manual path, and the reason we would point you at it even if we had an import button: moving half-finished jobs between two systems is how details get lost.

Detail (numbered):
1. **Leave the old system running.** You are not paying us anything, so running both for a month costs you nothing on this side. Do not cancel anything on day one.
2. **Finish the open jobs where they are.** A job that is half quoted and half invoiced should end its life in the system it started in.
3. **Start every new enquiry here.** Within a few weeks the new system holds all the live work and the old one holds history.
4. **Bring across the customers you actually work for,** not the whole list. Add them as the work comes in, or paste a batch into the assistant and it will create the records for you, each one behind a confirm.
5. **Put the files you need on site into the Document folder.** Certificates, manuals, compliance packs, anything you want one click away from the van.
6. **Keep the old system's export as your archive,** and get it into your own hands before you cancel anything.

Then, as running copy under the list:
Getting back out is the same promise in reverse. Jobs, customers, quotes, invoices, projects and certificates all export to CSV from their own list pages. There is no plan to be on and nothing to unlock first. Your data was never hostage to a subscription and it is not hostage to us.

Visual: `public/screenshots/app-dashboard-documents-desktop.png` (exists, verified 2026-07-30)

Evidence:
- No importer exists: repo-wide search, 2026-07-30, as recorded in section 8
- The assistant can create customers, jobs, quotes and projects, each behind a confirm: `src/app/dashboard/assistant/actions.ts:110-113`, `:130`, and the confirm gate at `src/components/dashboard/AssistantChat.tsx:334`, `:343`
- Documents upload with folders and tags: `src/components/dashboard/DocumentsLibrary.tsx:23`
- CSV export on all six list pages, each verified 2026-07-30: `CustomersActions.tsx:24`/`:77-81`, `JobsToolbar.tsx:42`/`:138`, `QuotesTable.tsx:45`/`:91`, `InvoicesTable.tsx:58`/`:110`, `CertificatesTable.tsx:86`, `ProjectsTable.tsx:105`, plus `CustomersTable.tsx:177`
- No subscription to cancel: `src/lib/fees.ts:11`, `src/lib/access.ts:14-16`
- **Pulled:** "it is the one most firms end up taking even where an importer exists" — an unmeasured claim about most firms. The reason it gives is kept; the statistic is gone.
- **Pulled:** "on any account, at any time." The export controls live on the list pages, which are owner/admin surfaces by default (`src/lib/nav.ts:67-69`), and money columns are withheld from money-blind staff (`CustomersActions.tsx:34`). "There is no plan to be on and nothing to unlock first" is the claim the code supports.

---

## Section 10 — FAQ  [layout: accordion, ten rows, closed by default]

H2: These are the questions firms ask before they move.

Detail (question then the exact answer):

- **Does it cost anything to move?**
  No. There is no set-up fee, no per-seat charge, no minimum headcount and no minimum term. The only charge is 3.9% when a customer pays an invoice through the app. If another firm passed you the job through our network, the referral cut attached to that lead comes out of the same payment.

- **Can I run both systems for a while?**
  Yes, and we would rather you did. Nothing on our side charges by time, so a month of overlap costs you nothing here.

- **What if my customer pays by bank transfer or cash?**
  There is no fee. The 3.9% applies only to invoices paid through the app.

- **Do I pay more as the firm grows?**
  Not for people. Add the whole firm, office and engineers, at no cost. The fee follows invoices your customers pay through the app, not headcount.

- **Is there a contract?**
  No contract and no term. There is nothing to cancel, because there is nothing to pay until a customer pays you.

- **Do the certificates cost extra?**
  No. Certificates, the field tools, the assistant, reporting and the API are in the same account as everything else, included for everyone, no seat fees.

- **We run on spreadsheets and a paper pad. What changes?**
  You stop keeping the same job in four places. The enquiry, the quote, the schedule, the certificate, the invoice and the payment all hang off one job record, so the certificate you issued on site is attached to the job you invoiced. Nothing gets typed twice, and it still exports to CSV whenever you want it back.

- **Will you import my customers and jobs for me?**
  There is no importer. The section above sets out the manual path step by step, and it is honest about what that means: you type or paste the customers you actually work for, and you leave history in the old system.

- **What happens to my data if I leave?**
  It comes with you. Jobs, customers, quotes, invoices, projects and certificates export to CSV from their list pages whenever you want them.

- **Do you have the certificate I need?**
  We name every type we support on the certificates page. If the one you need is not on that list, ask us before you move rather than after.

Visual: none.

Evidence:
- Fee and scope: `src/lib/fees.ts:11`, `src/components/dashboard/InvoiceBuilder.tsx:445`. No tiers: `src/lib/access.ts:14-16`
- Referral cut rides in the same application fee, 1–30% and 10% by default: `src/app/dashboard/network/page.tsx:66`, `src/lib/referrals.ts:54-70`, and `feePence(...) + referralCutPence(...)` in the deployed `create-payment-intent` bundle's `_shared/fees.ts`. This clause is why "the only charge is 3.9%" can no longer stand unqualified
- No fee on bank transfer or cash: `src/app/(marketing)/pricing/page.tsx:94-97`
- Everything available to every account, no seat fees: `src/lib/access.ts:14-16` (WEB-326 removed all tier gating). The only gating is the role and capability model: `src/lib/team-types.ts:44-54`
- Spreadsheets answer — one job record carrying the lot: certificates link to a job (`src/app/dashboard/assistant/actions.ts:134-135`, `link_cert_to_job` / `unlink_cert_from_job`), the invoice amount comes off the job's own quote (`src/app/dashboard/invoices/actions.ts:26`, `:61-63`), the email becomes that job (`src/components/dashboard/InboxView.tsx:683`), and the handover pack bundles the job's certificates and saved files (`src/app/dashboard/tools/page.tsx:123`). No claim here about what a spreadsheet costs a firm — we have no source for that
- API and MCP endpoint with scoped keys exist in the product: `src/app/dashboard/developers/page.tsx:17-25`. Do not publish a base URL on this page — see open questions
- CSV export: as section 9
- Certificate types named on `/certificates`: `src/app/dashboard/tools/page.tsx:59-68`
- Row count changed from nine to ten: the spreadsheets question was added because the approved plan scopes `/switch` to "Tradify · Commusoft · Powered Now · spreadsheets" (`docs/marketing-site-v2.md:108`, `:233`) and `docs/copy/home.md:358` links here as "The full comparison, including Powered Now and spreadsheets". See open question 6

---

## Section 11 — Final CTA  [layout: onyx panel, full width, two buttons]

H2: Try it on one job before you decide anything.

Body:
Put your next enquiry through TradePals from start to finish. Quote it, schedule it, do it, certify it, invoice it. If it does not fit the way your firm actually works, you have lost an afternoon and no money.

Detail:
- Primary button: `Get started free` -> https://app.tradepals.co/signup
- Secondary button: `Try the live demo` -> /demo
- Muted line under the buttons: `Prices on this page as published by each vendor on 30 July 2026.`

Visual: none. Onyx panel. No blue on this panel, it is not a money action.

Evidence: `src/lib/links.ts:25` for the signup URL, `src/app/demo/page.tsx` for the demo route.

---

## Implementation notes (not visitor-facing)

- Palette: light ground `#f6f7f9`, white cards, onyx `#0D0D0D` panels on sections 4 and 11. Blue `#007AFF` appears nowhere on this page. There is no money-moving action here.
- Sections 4, 5 and 6 must live in one content module so the figures and the "as published" date appear once and feed both the HTML page and the `/switch.md` mirror. A price hard-coded twice will rot in two places.
- The retrieval date `30 July 2026` appears in section 4's footnote and section 11's muted line. Both must read from one constant.
- **Section 4's body says the prices are "linked so you can check it", so every vendor name in the table must be an anchor to the URL in that section's Evidence block.** If the implementation ships the table without links, that sentence becomes false — change the sentence or add the links, do not ship both.
- Table in section 4 needs its own `overflow-x: auto` container. Six columns will not fit a phone.
- Do not put a certificate count anywhere on this page, including in an alt attribute. Name the types; never total them.
- Do not name NICEIC or NAPIT on this page. Standards language only, and this page does not need it.
- **No vendor may be named next to an assertion that it lacks a feature.** The generational framing in section 1 is approved; "Tradify cannot do X" is not, and would need a dated screenshot of that vendor's own page on file first. We have not audited any competitor's feature list.
- Do not reinstate any absolute about the net payout ("the only deduction", "you are never guessing"). A referred job carries the referral cut in the same application fee and the builder's preview does not show it.
- Every Joblogic figure carries "from". The vendor publishes a floor, not a price.

## Open questions for the founder

1. **Simpro is missing from the comparison.** Their pricing pages return HTTP 403 to any automated retrieval — re-tested on 2026-07-30 with a browser user-agent, still 403 on both `/pricing` and `/uk/pricing`. Do you want to open `simprogroup.com/pricing` in a browser and paste what it says, or is the page shipping with four competitors instead of five? Nothing in the copy depends on Simpro, so it can ship either way.

2. **The brief said Commusoft has a "minimum 4 licences". Their own site does not say that.** What their plans page actually states, verbatim, is "Commusoft is specifically designed for businesses with 6 or more staff", and it publishes no licence minimum at all. The copy above uses the sourced 6-staff line. If you have the 4-licence figure from a sales call rather than the site, it cannot go on a page that claims every figure is checkable. Note `docs/copy/home.md:352` still prints "minimum four licences" — that page needs the same correction.

3. **Answered, but it is now a disclosure decision.** The 3.9% is not charged on top of Stripe's processing for the electrician. Production's `create-payment-intent` (v43, ACTIVE) creates a destination charge with `on_behalf_of` and an application fee of 3.9% plus any referral cut, and Stripe's Connect docs say destination-charge fees are debited from the **platform** account, with `on_behalf_of` only selecting which country's fee schedule applies. So we absorb the card processing. That makes the line the earlier draft wanted writable: on a £1,000 invoice paid by a standard UK card, Stripe takes £15.20 of our £39, leaving roughly 2.4% as the software share. It is true and sourced. It is also a public statement of our margin, and it moves with card mix (a premium UK card at 2.8% + 20p leaves about 1.1%). Say the word and I will write it; I have not put it in, because disclosing margin is your call, not a copy fix.

4. **Voice does reach the invoice builder — the rule in the brief is out of date.** The brief says there is no voice recorder on the invoice builder. There is: `InvoiceBuilder.tsx:134` registers with the shared `ToolAssist` provider, which owns the mic (`ToolAssist.tsx:59`, `:88-99`) and renders its buttons at `InvoiceBuilder.tsx:259`; `assistAutofill` at `:109-113` passes `audioBase64` straight to `generateInvoiceDraft`, and the component's own comment at `:104-106` says the cluster "drafts the WHOLE invoice … from a spoken or typed description". The copy above still does not claim voice-to-invoice, so the page is compliant either way. Decide once: relax the rule and let voice-to-invoice be sold, or take the recorder off the invoice builder, because right now the product advertises a capability the marketing rule forbids.

5. **Will you load a customer list by hand for early firms?** Section 9 is honest that there is no importer, which is the right call, but a one-line offer would take the sting out. If you will do it, the exact sentence to add as step 4a is: `Send us the customer list you want loaded and we will load it for you before you start.` It is not in the copy above because it is a promise about you, not a fact about the code.

6. **This page's competitor set does not match the approved plan.** The plan scopes `/switch` to "Tradify · Commusoft · Powered Now · spreadsheets" (`docs/marketing-site-v2.md:108` and ticket 5 at `:233`), and `docs/copy/home.md:358` links here as "The full comparison, including Powered Now and spreadsheets". The draft dropped spreadsheets and added Joblogic, unflagged. Joblogic is a real UK competitor with a published price, so it earns its row — but I have added a spreadsheets question to the FAQ so the homepage's link text is not a lie. Confirm: is a FAQ row enough for spreadsheets, or does the paper-and-Excel firm want its own section? And is Joblogic in scope?

7. **A product discrepancy the copy has to dodge, which it should not have to.** The invoice builder previews "You receive" as gross minus 3.9% (`src/lib/fees.ts:21-24`), but the deployed charge takes 3.9% **plus the referral cut** as one application fee. On a lead passed at the 10% default, a £1,000 invoice previews £961 and settles about £861. That is a real bug, not a copy problem — worth a ticket. Until it is fixed no page may promise the preview is exactly what lands.
