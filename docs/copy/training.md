# /training — spec

**Purpose:** capture people who want to become an electrician, tell them which government funding
they qualify for, and hand the lead to a paying training provider tagged with our ref code.
**This is the only page on the site that earns cash directly.**

**Primary CTA:** Find my funded route → the form on the same page.

## Metadata
- title: `Electrician courses & funding | TradePals`
- description: `Find out which government funding pays for your electrician training. Free Courses for Jobs, funded apprenticeships, Skills Bootcamps. One form, we match you to a provider.`

## Section 1 — Hero  [layout: hero, left-aligned]
- **H1:** Most people pay for electrician training they could have got funded.
- **Body:** There are four ways the government pays for electrical qualifications in the UK, and which one you qualify for depends on your age, your income and what you have already studied. Answer six questions and we will tell you which route is yours, then put you in front of a provider who runs it.
- **CTA:** Find my funded route · Secondary: See the four routes → `/training/funding`

## Section 2 — The four routes  [layout: 4 cards]
Verified 2026-07-30, `docs/ecosystem-incentives.md`.

| Card | Who | Pays |
|---|---|---|
| Funded apprenticeship | 16–24, employer does not pay the levy | 100% of training from 1 Aug 2026 |
| Free Courses for Jobs | Earning under £25,750, no prior Level 3 | Full Level 3 tuition |
| First Level 3 at 19–23 | First full Level 3 | Free tuition at an FE college |
| Skills Bootcamp | Adults, depends on region | Free, 12–16 weeks |

Note under the grid: *Advanced Learner Loans defer the fee rather than remove it. We list them, we do not lead with them.*

## Section 3 — The form  [layout: single column, max 560px]
Six fields. Every one exists to decide which scheme applies — nothing is collected for its own sake.

| Field | Type | Why |
|---|---|---|
| Name | text | Provider needs it |
| Email | email | Contact |
| Postcode | text | Region gates Skills Bootcamps + finds nearest provider |
| Age band | select — 16–18 / 19–23 / 24+ | Gates apprenticeship + free L3 |
| Earning under £25,750? | select — yes / no / prefer not to say | Gates Free Courses for Jobs |
| Already hold a Level 3? | select — yes / no / not sure | Gates free first L3 |

**On submit:** match to scheme → show the match on screen → persist the lead → notify.
Consent line above the button: *We share your answers with one training provider so they can contact you about a course. Nothing else, and we never sell your details.*

## Section 4 — What you get from us  [layout: 3 cards]
- **The right funding route, in writing** — so a provider cannot upsell you onto a paid course you did not need.
- **A provider who actually runs it** — matched on your region and the scheme you qualify for.
- **Free TradePals for life** — you learn on the software the trade uses, and your certificates and customers come with you when you qualify.

## Section 5 — For employers  [layout: onyx StatPanel]
- **Figure:** £0
- **Label:** what an apprentice aged 16–24 costs a non-levy employer in training from 1 August 2026
- **Body:** We place apprentices with electrical firms. You get the apprentice, the government pays the training, and they do the certificates in TradePals so you get the finished PDFs.
- **CTA:** Take on an apprentice → `/support`

## Section 6 — For colleges  [layout: 2-col, link out]
- **H2:** Teaching the 2365? Your department can use it free.
- **Body:** Real BS 7671 model forms, nine calculators on the reference tables, and a tutor view of every learner's certificates and test results. Marking becomes reading real records.
- **CTA:** For colleges → `/colleges`

## Section 7 — FAQ  [layout: accordion]
1. Is this actually free? — Depends which route you qualify for. The form tells you honestly, including when the answer is a loan rather than a grant.
2. Do you charge me anything? — No. Providers pay us for the introduction. You never pay TradePals.
3. What if I don't qualify for anything? — We will say so, and show you what the course costs.
4. Do I need a job first? — For an apprenticeship, yes. We help place you.
5. How long does it take? — Level 2 and 3 together typically 18 months to 3 years depending on route.

---

# /training/funding — spec

**Purpose:** SEO. Rank for "free electrician course", "funded electrician training", "electrician apprenticeship funding". Every provider's site buries this behind a phone number.

- **H1:** Who pays for electrician training in the UK.
- One section per scheme: who qualifies · what it covers · what it does not · how to claim it · date checked.
- Every figure cites GOV.UK or DfE with a retrieval date.
- Closing CTA back to `/training`.

---

# /colleges — spec

**Purpose:** get a department to adopt. Colleges cannot pay commission, so the offer is outcomes, not money.

- **H1:** Your learners qualify on the software the trade actually uses.
- **Four cards:** Employer links (firms on our network offering apprenticeships — an Ofsted engagement line) · Destination data (where your learners went) · Tutor view (every learner's certs and test results) · Free, no procurement (no budget line, nothing to sign off).
- **CTA:** Book 20 minutes with your department → `/support`

---

# Build notes

- Compose from `Section`, `SectionHead`, `Card`, `StatPanel`, `ShotFrame`. No bespoke layout.
- Palette: white / onyx / blue. Blue money-only — it does **not** appear here.
- Form pattern follows `(marketing)/feedback/actions.ts`: anon server action, no login.
- Persistence needs a `training_leads` table with an anon-insert policy. Migration lives in the
  **mobile** repo (`~/sitepilot-mobile/supabase/migrations`) per CLAUDE.md. Until applied, the action
  degrades to notify-only and the visitor still sees their match.
- Nav: add `Training`. Footer: a Learn column.
- `/about` is removed in this change (founder call) — drop it from nav, footer and sitemap.
