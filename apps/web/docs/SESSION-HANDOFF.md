# Session handoff — 30 July 2026

Read this first if you are picking up TradePals work in a new session (phone, cloud, or a
fresh terminal). It carries the decisions a `git log` cannot.

**Branch:** `web-live-integration` — everything is pushed to GitHub.
**Repo:** `~/sitepilot-integration` (locally) · the web app + marketing site.

---

## What changed today, and why

### The marketing site was rebuilt

`docs/marketing-site-v2.md` is the approved plan. The short version:

- **Positioning:** the hero sells the product; a separate `/switch` page makes the
  "evolved, not alternative" case against Tradify and Commusoft. We are not "the cheap
  alternative".
- **Palette: WHITE / ONYX `#0D0D0D` / BLUE `#007AFF`. Three colours, nothing else.**
  An earlier draft specified a warm `#EDEBE4` ground copied from a competitor. That was
  wrong, it broke CLAUDE.md rule #2, and it is reverted. **Do not reintroduce it.**
- **Never print a certificate count.** A competitor (Electraform) ships ~60 forms to our
  10. Compete on the layer above the form instead: speak it or photograph the board and
  the observations are drafted, it hangs off a live job record, no subscription.

### A new revenue engine was built

`/training` is a funding matcher: six questions → which UK government scheme pays for
someone's electrician training → the lead goes to a training provider for a fee.
`src/lib/training.ts` holds the rules and the matcher so the form, the reference page and
the server action cannot disagree. See `docs/revenue-workflows.md` and
`docs/ecosystem-incentives.md`.

**The headline fact the page is built on:** from 1 August 2026 a non-levy employer taking
an apprentice aged 16–24 gets 100% of training funded (GOV.UK, verified 30 Jul).

### A verification gate now exists

```
npm run verify:marketing
```

Opens real Chromium over every marketing route × 5 widths and asserts: no nav item wraps,
no horizontal scroll, no colour outside the palette, no dead internal link.

**Why it exists:** the nav shipped with every label wrapped to three lines after fourteen
agents had worked on it. `tsc` passed, `next build` passed, no route 404'd — because not
one of them ever *rendered* the page. **The check has to run at the same level as the
failure.** Source bugs need source checks; layout bugs need a browser.

---

## Facts that are easy to get wrong

| Claim | Reality |
|---|---|
| Stripe | **LIVE.** Real invoice payments have completed. Do not describe it as sandbox. |
| Fee | 3.9% on invoices paid through the app (`src/lib/fees.ts:11`). Nothing on cash or bank transfer. |
| Plans / tiers | **There are none.** WEB-326 removed every tier gate. Never write "free plan". |
| Voice | Fills quotes and certificates. **Not invoices** — the invoice builder has AI draft, no recorder. |
| NICEIC / NAPIT | Standards we build to. **Not partners.** A partnership is an ambition. |
| Integrations | Exactly three: Xero, QuickBooks, FreeAgent. Never "50+". |
| Parts ordering | **Not built.** Roadmap only, and must be labelled as such. |
| Recurring jobs | Migration 080 is not applied to prod. Do not sell it. |

Verified UK statistics live in `docs/copy/stats-verified.md`, read from the source PDFs.
That file also records **three figures that search returned and the primary sources
contradicted** — construction pays in 33 days, not 61; firms are owed £17,000, not £22,000.
If a number is not in that file with a working URL, it does not go on the site.

---

## Open decisions

1. **Deploy scope.** `main` deploys `app.tradepals.co`, and it is **510 commits behind**.
   Only 13 of the changed files are marketing; 81 are dashboard routes, 136 are dashboard
   components. The founder chose **marketing-only**: branch from `main`, take just the
   marketing paths, leave the dashboard alone.
   - ⚠️ **Blocker found:** `/demo` imports the whole dashboard component tree, so it cannot
     come across in a marketing-only slice. Either add `/demo` to `UNBUILT_ROUTES` for the
     release (the nav then omits it) or ship the dashboard too.
   - ⚠️ `main`'s `globals.css` is 39 lines and predates the token system. Taking dev's
     version wholesale is additive **except** the `--radius-*` overrides, which would
     retighten every corner in the live dashboard by ~20%. Strip those from the release —
     the marketing surface sets its own radii in `.marketing-surface` anyway.
2. **`training_leads` migration is not applied.** It lives in the **mobile** repo
   (`~/sitepilot-mobile/supabase/migrations/20260730120000_training_leads.sql`). Until it
   runs, `/training` degrades to notify-only. Anon INSERT with no read policy — the table
   is write-only from the public internet.
3. **Linear hit a free-plan issue cap.** Only 4 of 20 tickets were created. The other 16
   full specs are parked in two Linear project documents (documents are not capped).
   Epic is **WEB-487**.

---

## The business state

- **Outreach so far:** 16 electricians messaged, 3 replied, 2 asked to see a certificate
  preview, 1 said send it. **All three stalled at the same place — the 30-second preview
  clip does not exist.** Recording it is the single highest-value action outstanding.
- **The order of counterparties** (a dependency, not a preference): training providers
  *first*, because they are the party that pays and nothing earns until an agreement
  exists. Then colleges, students, employers, wholesalers, advertisers.
- **The strongest provider pitch**, found late: providers holding government-funded
  training places have a fill-them-or-lose-them problem. You are not selling leads, you
  are selling the thing that unlocks funding they already won. The 42 Home Decarbonisation
  Skills Training Competition Phase 1 + 2 winners are published — a pre-qualified call list.
- **The unsolved problem: student acquisition.** Providers are easy and cost nothing.
  Finding people who want to become electricians is the actual business, and it is open.

---

## House rules for whoever picks this up

- Build every marketing page from `src/components/marketing/`: `Section`, `SectionHead`,
  `Card`, `StatPanel`, `ShotFrame`. Never hand-roll page layout.
- Primary button = onyx fill + `text-paper`. **Never `text-white`** — the token pair
  inverts by theme and a fixed white label vanishes in dark mode (WEB-307).
- Every H2 is a full sentence ending in a period. British English.
- Never claim a capability without a `file:line`, or an external fact without a URL and a
  retrieval date.
- Do not commit `public/flow-map.html` or `public/flow-node-assets/` — they are gitignored
  because the screenshots contain real customer data.
