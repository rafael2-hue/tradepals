# Asset manifest — marketing site v2

**Status:** audit, 30 July 2026
**Audited against:** `docs/marketing-site-v2.md` §7 homepage blueprint (15 sections) and the five pages
`/`, `/switch`, `/certificates`, `/how-it-works`, `/agents`
**Scope:** `public/` (284 files) plus the icon and social-card routes under `src/app/`
**Counts:** 37 HAVE rows covering all 284 files · 28 NEED rows

Only three files in the whole repo are shot to a publishable standard: the three hero screenshots.
Everything else is either the wrong resolution, cropped badly, captured from a real account, or shows a
screen that no longer exists.

---

## The capture standard applies to every shot on the NEED list.

Read this once. Every NEED row assumes it, so no row repeats it.

| Rule | Value |
|---|---|
| Viewport | 1680 × 1050 CSS px at device pixel ratio 2 → a 3360 × 2000 PNG |
| Why that size | It is exactly what `public/hero/*.png` already are, so new shots drop into the same frames without a visual step change |
| Theme | Light only. The marketing ground is light (plan §5). Do not capture dark |
| Chrome | Crop out all browser and OS window furniture. No cursor, no tooltip, no toast unless the shot is about a toast |
| Sidebar | Expanded, as in the existing hero shots |
| Format | PNG, then a lossless pass. Target under 600 KB per file |
| Source account | `/demo` where a mirror exists, otherwise a seeded demo account. **Never a real account** — see leak flag L2 |

**The `/demo` route only mirrors four pages.** `/demo/jobs`, `/demo/customers`, `/demo/schedule`,
`/demo/tools`. Every other path in the demo tree falls through to a sign-up dead-end card
(`src/app/demo/[...rest]/page.tsx`). So roughly two thirds of the NEED list cannot be captured from
`/demo` and needs a dedicated seeded account instead.

**Set that account up first.** Firm name `Hartley & Sons Electrical`, staff and customers matching
`src/lib/demo-data.ts` (Danny · Sam · Joe · Priya, and the 17 seeded jobs), avatars set to initials only.
Getting this right once removes the leak risk from every subsequent capture.

---

## HAVE — what is already in the repo.

Verdict key: **Use** = publishable as-is · **Crop** = the pixels are good, the framing is not ·
**Re-shoot** = capture again · **Retire** = do not publish, delete or move out of `public/`

| # | Path | Dimensions | What it actually shows | Wired at | Verdict |
|---|---|---|---|---|---|
| 1 | `public/hero/job-detail.png` | 3360×2000 | Job detail, "Full rewire, 3-bed semi", Hartley & Sons, £6,850, In progress. Overview tab, properties grid, full scope-of-works text. Map thumbnail top-right | `HeroShowcase.tsx:20` | **Re-shoot** — see N03. Shows a `Repeat / Add repeat` property and a `Parts` nav item + `Parts` tab; neither ships |
| 2 | `public/hero/certificate.png` | 3360×2000 | EICR editor, `EICR-2026-0142`, linked to a job, client and installation fields filled. Header carries `Autofill with AI` and `Photo Capture with AI` | `HeroShowcase.tsx:21` | **Use** — the best asset in the repo. Also reusable on `/certificates` |
| 3 | `public/hero/invoice.png` | 3360×2000 | Invoice builder split view: form left, live PDF preview right. Footer shows `TradePals fee (3.9%) −£267.15` and `You receive £6,582.85` | `HeroShowcase.tsx:22` | **Use**, with one decision — the header shows a `Record voice` button. See flag L5 |
| 4 | `public/features/inbox.png` | 918×688 | One email thread from Marcus Bell asking for an EICR. No app chrome, no action buttons, bottom 45% is blank white | `page.tsx:41` | **Re-shoot** — N05. It does not show email becoming a job, which is the whole claim |
| 5 | `public/features/tools.png` | 1360×1020 | Zoomed slice of the Tools catalogue: `Quote & bill` row, then the first two `Certificates` cards | `page.tsx:47` | **Re-shoot** — N15. The right-hand column is sliced through mid-card and the bottom row is cut through the icons |
| 6 | `public/features/sub-contract.png` | 640×618 | The `Refer to another electrician` popover: email field, note, `Your cut 10%`, `Send lead` | `page.tsx:53` | **Re-shoot** — N19. The `Refer` button is clipped off the top edge and background text bleeds in on three sides |
| 7 | `public/features/schedule.png` | 1800×1012 | Schedule week view, 28 Jul 2026, four named engineers, three jobs placed, `Unscheduled` panel with two jobs | `page.tsx:61` | **Re-shoot** — N09. Every job title truncates to `Full r…`, `Kitch…`, `Annu…`. Also see palette flag L6 |
| 8 | `public/features/spark.png` | 1500×516 | A SPARK exchange: user asks for three things, SPARK reports three done | `page.tsx:67` | **Re-shoot** — N11. Third bullet claims a text message was sent. There is no SMS tool. See flag L5 |
| 9 | `public/logos/bs-iet.png` | 1280×669 | BS 7671 / IET mark | `page.tsx:27` | **Use** |
| 10 | `public/logos/niceic.png` | 320×320 | NICEIC mark | `page.tsx:28` | **Use** — 320px renders at 63px, so 5× headroom |
| 11 | `public/logos/napit.png` | 577×433 | NAPIT mark | `page.tsx:29` | **Use** |
| 12 | `public/logos/stripe.png` | 960×400 | Stripe wordmark | `page.tsx:30` | **Use** |
| 13 | `public/logo.png` | 1024×1024 | TradePals app mark | `SiteChrome.tsx:26,92` | **Use**. `public/app-icon.png` is a byte-identical duplicate (same md5) — delete one |
| 14 | `public/logo.svg` | 210×210 | Same mark, vector | `AuthShell.tsx:34`, `coming-soon` | **Use** — prefer this over the PNG in the nav |
| 15 | `public/app-store-badge.png` | 320×108 | Apple "Download on the App Store" badge | `AppStoreBadge.tsx:36` | **Use** for section 7. `download-on-the-app-store-badge.png` is a byte-identical duplicate |
| 16 | `src/app/icon.png` | 256×256 | Favicon | Next file convention | **Use** |
| 17 | `src/app/apple-icon.png` | 180×180 | Touch icon | Next file convention | **Use** |
| 18 | `src/app/opengraph-image.tsx` | generated 1200×630 | Dark card, old headline "Talk to your phone. Run your business." | Next file convention | **Re-shoot** (code) — N01. Gradient contains `#1a1a2e`, a navy fourth hue |
| 19 | `public/icons/google.svg` | vector | Google G, for the OAuth button | `InboxView.tsx:61` | **Use** — app surface, not marketing |
| 20 | `public/team/danny-hartley.jpg` | 480×480 | A real, identifiable man in a cap and polo shirt branded `PROCLEAN` | `demo-data.ts:19,26` | **Retire** — flag L1 |
| 21 | `public/team/sam-hartley.jpg` | 480×480 | A real, identifiable bearded man in a tee branded `… WILDERNESS MEDICAL` | `demo-data.ts:27` | **Retire** — flag L1 |
| 22 | `public/team/joe-hartley.jpg` | 480×480 | A real, identifiable man in a red hard hat and an `AW` branded jacket, on a building site | `demo-data.ts:28` | **Retire** — flag L1 |
| 23 | `public/team/priya-patel.jpg` | 480×480 | A real, identifiable woman in a grey blazer against an orange wall. A corporate headshot, not a trade one | `demo-data.ts:29` | **Retire** — flag L1 |
| 24 | `public/environments/ev-charger.jpg` | 560×373 | An EV charge point | `EnvironmentCards.tsx:20` (component unused) | **Retire** — too small to publish, and reads as stock. Flag L7 |
| 25 | `public/environments/fuse-board.jpg` | 560×420 | Gloved hands with test probes on an industrial contactor panel | `EnvironmentCards.tsx:34` (unused) | **Retire** — it is not a UK domestic consumer unit. Flag L7 |
| 26 | `public/environments/solar.jpg` | 560×420 | Solar array | `EnvironmentCards.tsx:27` (unused) | **Retire** — too small, reads as stock |
| 27 | `public/mockups/home-portrait.png` | 1419×2796 | Phone in a bezel showing the **retired** mobile home: `MONEY IN TODAY £470`, `AWAITING PAYMENT`, `New Invoice`, `New Certificate`, `Pass & Earn` tab, green money charts | none | **Retire** — flag L8. Bezel is reusable, contents are not |
| 28 | `public/mockups/home-mockup.png` | 1857×3096 | Same retired home screen, landscape-ish framing | `EnvironmentCards.tsx:48` (unused) | **Retire** — flag L8 |
| 29 | `public/mockups/IMG_1228…1233-portrait.png` (6 files) | 1530×3036 each | Bezelled shots of the old mobile app | none | **Retire** — flag L8. Keep one for the bezel, see N28 |
| 30 | `public/screenshots/` legacy mobile set — `home-screen`, `jobs-list`, `live-session`, `manual-quote`, `quote-review`, `quote-breakdown`, `payment-received`, `notification` (8 files) | 604×1200 and smaller | Old mobile app screens at 1× | `Features.tsx:96`, `TradeSpecific.tsx:64` (both components unused) | **Retire** — 604px wide is a third of what a phone shot needs, and the screens are retired |
| 31 | `public/screenshots/apple-logo.png`, `apple-pay.png` | 4096×4096, 748×110 | Apple mark and an Apple Pay mark | none | **Retire** from marketing. Apple Pay is not the pitch and the marks carry brand-guideline duties |
| 32 | `public/screenshots/trust-247.jpg` | 1200×800 | Trade photograph | none | **Crop** — candidate for N04 if the licence is on file. See flag L7 |
| 33 | `public/screenshots/trust-safety.jpg` | 1200×1800 | Close, well-lit portrait shot of a wall-mounted EV charger with a `Zaptec` branded connector, brick wall | none | **Crop** — the best real photograph in the repo. Usable on `/certificates` for the EV cert. Third-party brand is visible |
| 34 | `public/screenshots/trust-trade-pricing.jpg` | 1200×900 | Trade photograph | none | **Crop** — candidate for a supporting slot; too small for a hero |
| 35 | `public/screenshots/app-*.png` (153 files) | 1440×900 desktop, plus tablet and mobile widths | Full crawl of the app, **captured from a real logged-in account**. `app-dashboard-network-desktop.png` shows the workspace name `Electric City` and a real profile photo, with every figure at £0 | none | **Retire from `public/`** — flag L2. 1× is unusable on retina anyway |
| 36 | `public/screenshots/mkt-*.png` (27 files) | 1440×900 and smaller | Crawl of the current marketing pages at three widths | none | **Retire from `public/`** — internal before-and-after reference only |
| 37 | `public/flow-node-assets/*.png` (53 files) | ~1440×1469 | Page thumbnails for the internal `flow-map.html` diagram | `flow-map.html` | **Retire from `public/`** — internal tooling, should not be web-reachable |

Also present and not visual: `public/.well-known/apple-app-site-association`, `public/.well-known/assetlinks.json`,
`public/pdf.worker.min.mjs`, `public/audit.html`, `public/flow-map.html`. The last two are internal reports
sitting on a public path — worth moving to `docs/`.

### No `src` currently points at a missing file.

Every image reference in `src/app/(marketing)/page.tsx` and `src/components/marketing/HeroShowcase.tsx`
resolves. The one path that looks broken, `/features/emails.png` at `page.tsx:34`, is inside a code comment,
not a live `src`. Two performance notes for whoever rebuilds the homepage, since they touch the assets:

- All three hero PNGs are mounted at once and toggled by opacity (`HeroShowcase.tsx:85-110`), and both
  `HeroShowcase.tsx:99` and `page.tsx:262` pass `unoptimized`. First paint therefore downloads 1.2 MB of
  full-size PNG with no resizing. Dropping `unoptimized` and lazy-mounting the inactive tabs fixes it.
- `features/inbox.png` at 918×688 is being rendered into a 4:3 frame roughly 560 px wide at 2×, so it is
  already under-resolution.

---

## NEED — the shopping list.

Ratio is the frame the asset renders into. Pixels are what to hand over.

| # | Section or page | Intended path | Ratio · pixels | Exactly what to capture | Source |
|---|---|---|---|---|---|
| N01 | Site-wide social card | `src/app/opengraph-image.tsx` (code, not a capture) | 1.91:1 · 1200×630 | Rewrite the generated card. Remove the `#1a1a2e` navy from the gradient — onyx `#0D0D0D` to white only. Replace the headline with the approved H1, "Run the whole electrical firm from one job record." Keep the mark | Code edit. **Another agent owns `src/`** — file this, do not edit |
| N02 | 2 · Hero, new fourth tab | `public/hero/schedule.png` | 42:25 · 3360×2000 | `/demo/schedule`. Week view, `All engineers`, today's column highlighted. Scroll so at least six placed jobs are visible **with full titles, not truncated** — if Week truncates at this width, use Day view instead. `Unscheduled` panel open on the right with two jobs. Reason: the approved sub-head reads "Jobs, schedule, team…" and there is no schedule shot in the hero | `/demo/schedule` |
| N03 | 2 · Hero, replace | `public/hero/job-detail.png` | 42:25 · 3360×2000 | Same job as now — "Full rewire, 3-bed semi", £6,850, In progress, Overview tab, scope of works. **Two things must be out of frame:** the `Repeat / Add repeat` property (recurrence is not on prod — `recurrence-actions.ts:11`) and the `Parts` sidebar item plus the `Parts` tab (parts ordering is not built). Either capture with those hidden, or crop the properties grid to the two left columns | `/demo/jobs` → open job 1 |
| N04 | 4 · The problem | `public/photo/second-job.png` | 3:2 · ≥3600×2400 | Photography. A UK electrician sat in the driver's seat of a parked van after dark, interior light on, paperwork and a phone on the passenger seat. Shot from outside through the open door. No faces required if consent is awkward — hands and the paperwork carry it. Neutral colours, no branded workwear | Commissioned shoot |
| N05 | 5 · SPARK, front desk | `public/features/spark-front-desk.png` | 4:3 · 2400×1800 | Inbox with the Marcus Bell EICR enquiry open **and the action that turns it into a job visible in frame** (`InboxView.tsx:683`). The claim is "email becomes a job", so the button must be in the shot, not just the email | Seeded account, `/dashboard/inbox` |
| N06 | 5 · SPARK, quotes desk | `public/features/spark-quotes-desk.png` | 4:3 · 2400×1800 | Quote builder mid-flow: the voice materials panel open with a visible transcript, and three priced line items already drafted below it (`VoiceMaterials.tsx`, used at `QuoteEditor.tsx:151`). Use the Full rewire job so the figures agree with the hero | Seeded account, `/dashboard/quotes/new` |
| N07 | 5 · SPARK, certificates desk | `public/features/spark-certs-desk.png` | 4:3 · 2400×1800 | The EICR observations table with three drafted rows, each carrying a code — one C2, one C3, one FI — with the regulation reference column filled. Scroll so the section heading and all three rows are in frame | Seeded account, EICR editor |
| N08 | 5 · SPARK, accounts desk | `public/features/spark-accounts-desk.png` | 4:3 · 2400×1800 | The invoice totals block: `Total £6,850.00`, `TradePals fee (3.9%) −£267.15`, `You receive £6,582.85`, and the line "The 3.9% fee is only taken when the customer pays through TradePals." Include enough of the form above it that it reads as a real screen | Crop from a fresh 3360×2000 invoice capture, or from HAVE #3 |
| N09 | 5 · SPARK, schedule desk | `public/features/spark-schedule-desk.png` | 16:9 · 2880×1620 | Re-shoot of the schedule for the 2-up bottom row. Same content as HAVE #7 but **job titles must be legible in full**. Day view filtered to one engineer is the cleanest way to get that, and it also resolves palette flag L6 | `/demo/schedule` |
| N10 | 5 · SPARK, the onyx confirm panel | `public/features/spark-confirm.png` | 16:9 · 2880×1620 | The confirm gate. SPARK dock open, non-modal, showing one pending write action stated in plain words with `Confirm` and `Cancel`. This is the evidence for "It always shows you what it's about to do." Nothing else on the list backs that sentence | Seeded account, SPARK dock |
| N11 | 5 · SPARK, replace | `public/features/spark-chat.png` | 3:1 · 3000×1000 | Re-shoot of the chat exchange. **Every action in the reply must be a tool that exists.** `ACTION_TOOLS` in `assistant/actions.ts:109-186` lists 69 write tools and none of them sends a text message, so the current file's "Text sent to Marcus Bell" cannot ship. Use `create_invoice`, `schedule_job`, `send_email`. Drop the emoji | Seeded account, SPARK dock |
| N12 | 6 · Certificates | `public/certificates/photo-capture.png` | 4:3 · 2400×1800 | The `Photo Capture with AI` flow with a photograph of a consumer unit attached and the drafting step visible (`CertHeaderActions.tsx:74,108`). This is the moat, and there is currently no asset for it at all | Seeded account, cert editor |
| N13 | 6 · Certificates | `public/certificates/observations-drafted.png` | 16:9 · 2880×1620 | The result of N12: the observations table populated with coded C1/C2/C3/FI observations drafted from the photograph (`certificates/actions.ts:476`). Wide crop so the code column and the description column are both legible | Seeded account, cert editor |
| N14 | 6 · Certificates and `/certificates` | `public/certificates/handover-pack-p1.png` | 1:1.414 · 2480×3508 | Page one of a generated handover pack as a flat PNG, on white, no drop shadow. Backs "it flows into the handover pack". Generate it from the seeded job so no real address appears | Seeded account, Tools → Handover |
| N15 | `/certificates` and 6 | `public/certificates/type-strip.png` | 21:9 · 3360×1440 | The `Certificates` section of the Tools catalogue, cropped so a **whole row of cards is intact** on all four edges. Ten types exist (`tools/page.tsx:59-68`) — capture them, but the page copy must **never state a count**. Name types, not totals | `/demo/tools` |
| N16 | 7 · Your day on the tools | `public/mobile/field-today.png` | 9:19.5 · 1290×2796 | The **current** iOS app, today's job list for a field user. `mockups/home-portrait.png` cannot be reused: it shows the retired pre-rebuild home with `MONEY IN TODAY`, `New Invoice`, `New Certificate` and a `Pass & Earn` tab, and money, quoting, invoicing and referral were all removed from mobile. Capture on a device or simulator at 3× | Live iOS build |
| N17 | 7 · Your day on the tools | `public/mobile/field-job.png` | 9:19.5 · 1290×2796 | Same app, a job open: status control, photo capture, notes. This is what mobile is now for | Live iOS build |
| N18 | 7 · Your day on the tools | `public/mobile/field-cert.png` | 9:19.5 · 1290×2796 | Same app, a certificate part-filled on the phone. Three phone shots is the right number for the section; more starts to repeat | Live iOS build |
| N19 | 8 · Win the work | `public/features/pass-a-lead.png` | 4:3 · 2400×1800 | Re-shoot of the `Refer to another electrician` popover, framed with clear space on all four sides and the `Refer` button whole. Fill the email field with a plausible contractor address and leave `Your cut` at 10% (`dashboard/network/page.tsx`, `lib/referrals.ts`) | Seeded account, job detail |
| N20 | 8 · Win the work | `public/features/referral-earned.png` | 16:9 · 2880×1620 | The Referrals page in a **non-empty** state: a real figure against `Referral earnings`, one row under `Leads you've passed` marked paid. The real page is all `£0` and "You haven't passed any leads yet" (HAVE #35), which sells nothing. The seeded account must carry a completed referral | Seeded account, Settings → Referrals |
| N21 | 10 · You only pay when you get paid | `public/pricing/fee-line.png` | 21:9 · 2400×1030 | Tight crop of the fee block only: `Total`, `TradePals fee (3.9%)`, `You receive`, and the sentence beneath. `PLATFORM_FEE_RATE = 0.039` at `lib/fees.ts:11`. **No capture needed** — croppable straight out of HAVE #3 at full resolution | Crop of `hero/invoice.png` |
| N22 | 11 · What we believe | `public/beliefs/money-blind.png` | 16:9 · 2880×1620 | Two panels side by side, same job, two logins. Left, the owner: `Value £6,850` visible. Right, an employee with `view_financials` off: the value is simply not there. `lib/jobs.ts` omits the money columns from the read and the `guard_job_mutation` trigger blocks the write, so this is true at the server, not just hidden in the UI. Nothing else on the site can prove the second belief. Needs two accounts in the seeded firm | Seeded account, two logins |
| N23 | `/how-it-works`, on-site step | `public/how-it-works/on-site.png` | 16:9 · 2880×1620 | The job's Photos and Notes tabs with three site photographs attached and one dated note. Photographs must be of anonymous electrical work — a board, a run of conduit — with no house numbers, no faces, no vehicle plates | Seeded account, job detail |
| N24 | `/how-it-works`, paid step | `public/how-it-works/paid.png` | 16:9 · 2880×1620 | The job at `Paid`: status set, invoice marked paid, the payment visible on the record. Closes the enquiry-to-paid arc. The other five steps of the page can all be cropped from N05, N06, N02, N13 and N21, so only this and N23 are genuinely new | Seeded account, job detail |
| N25 | 12 · Reviews | — decision, not a capture | 1:1 · 800×800 each | The three reviews are initials-only today and the plan keeps them. **If** they gain faces, that is three real UK electricians with a signed release each. **Do not** reuse `public/team/*.jpg` for this — see flag L1. Recommendation: keep initials, spend the effort on N04 instead | Founder call |
| N26 | `/switch` | `docs/evidence/tradify-pricing-2026-07-30.png` | — · full page | Evidence capture of Tradify's public pricing page (`https://www.tradifyhq.com/en-gb/pricing`, retrieved 30 July 2026). **Keep it in `docs/`, do not publish it to `public/`** — it is a third-party trademark and it dates the moment they change a price. On the page, publish the link plus the visible line "prices as published, 30 July 2026", per plan §3 | Browser capture, archived |
| N27 | 15 · Mega footer | inline SVG, no files | 24×24 each | Social glyphs, needed only if the `href="#"` socials in `SiteChrome.tsx` become real links. If the accounts do not exist, remove the row rather than shipping dead icons | Inline in code |
| N28 | 7 · Your day on the tools | `public/mobile/frame.png` | 9:19.5 · transparent PNG | A clean iPhone bezel with a transparent screen cut-out, so N16–N18 can be dropped in without re-shooting the frame each time. The bezel in `mockups/*.png` is usable — extract it from one file and discard the stale screen inside | Extract from HAVE #29 |
| N29 | `/agents` | none | — | The machine surface renders as monospace text on a dark ground. It needs no imagery at all. Only N01 applies to it | — |
| N30 | Site-wide | `public/site.webmanifest` + a 512×512 maskable icon | 1:1 · 512×512 | Neither exists. Low priority, but it is the difference between a proper install prompt and none. `src/app/icon.png` (256) and `apple-icon.png` (180) already cover the basics | Derive from `logo.svg` |

---

## Flags — what would leak, mislead, or break the palette.

| # | Flag | What to do instead |
|---|---|---|
| **L1** | **`public/team/*.jpg` are four real, identifiable people presented as fictional staff.** `danny-hartley.jpg` wears workwear branded `PROCLEAN`, a cleaning firm. `sam-hartley.jpg` wears a tee branded `… WILDERNESS MEDICAL`. `joe-hartley.jpg` wears an `AW` branded jacket. `priya-patel.jpg` is a corporate headshot whose subject does not match the name given to her. No licence or model release is recorded anywhere in the repo. All four are **already live** in the public `/demo` as staff avatars (`demo-data.ts:19,26-29`) | Switch the demo to initials-only avatars. The app already renders them — the `SH`, `JH` and `PP` chips are visible in `features/schedule.png`. If faces are wanted later, commission them with a signed release |
| **L2** | **`public/screenshots/app-*.png` (153 files) were captured from a real logged-in account.** `app-dashboard-network-desktop.png` shows the workspace name `Electric City` and a real profile photograph. Every figure on it is £0 or empty | Never publish any of them. Move the whole set to `docs/` or delete it. Capture from `/demo` or the seeded account instead |
| **L3** | `/demo` mirrors only four routes; everything else dead-ends at a sign-up card (`demo/[...rest]/page.tsx`). Fifteen of the NEED rows are for routes with no mirror | Stand up the seeded Hartley & Sons account before the capture session, or half the list will get shot from a real account by accident |
| **L4** | `hero/job-detail.png` exposes no real customer data, but it does market two things that do not ship: a `Repeat / Add repeat` property (recurrence, migration 080 is not on prod) and `Parts` in both the sidebar and the tab row (parts ordering is roadmap only) | N03. Hide or crop both before this goes anywhere near the homepage |
| **L5** | Two assets bake in claims the code does not support. `features/spark.png` says "Text sent to Marcus Bell" — there is no SMS tool among the 69 in `ACTION_TOOLS`. Separately, `hero/invoice.png` clearly shows a `Record voice` button in the invoice header, which contradicts the standing "no voice-to-invoice" copy rule; the code does register voice there (`InvoiceBuilder.tsx:105-134`, WEB-376) | N11 re-shoots the SPARK one. The invoice one is a founder call: either the copy rule is now out of date, or the button must be cropped out of the hero. Flagging, not deciding |
| **L6** | `features/schedule.png` carries staff colour chips in purple, green, amber and yellow. That is the app's own engineer-colour system, but on a marketing page it puts four extra hues on a three-colour site | Founder call. Cleanest fix is N09 shot as Day view filtered to one engineer, so a single chip colour appears. Alternatively accept them as product truth and say so once |
| **L7** | `public/environments/*.jpg` read as stock, which plan §5 rules out, and `fuse-board.jpg` shows an industrial contactor panel rather than a UK domestic consumer unit — the audience will spot that immediately. All three are 560 px wide, too small for anything but a thumbnail | Retire all three. Use N04 and, if the licence is on file, `trust-safety.jpg` which is genuinely good |
| **L8** | Every phone asset in the repo — `mockups/*.png` and the eight legacy files in `screenshots/` — shows the retired mobile app, with money, invoicing and `Pass & Earn` on the phone. Mobile is now the field-execution surface and those screens no longer exist | N16–N18 from the live build. Keep one bezel (N28), discard the screens |
| **L9** | The generated social card uses `#1a1a2e` in its gradient, a navy fourth hue, and still carries the old "Talk to your phone" headline | N01 |

---

## What to do first.

1. Seed the demo account. It unblocks eighteen of the twenty-eight rows and it is what stops another
   real-account capture happening.
2. Fix L1. Four real faces are live on `/demo` right now with no release on file, and that is the only
   item here that is a problem whether or not the new site ships.
3. Shoot N05–N11 in one sitting. Seven of the fifteen homepage sections are waiting on that block.
4. Crop N21 and N08 out of `hero/invoice.png`. Two assets for no capture time.
5. Book N16–N18 against a live iOS build, since that is the one block that needs a device rather than a browser.
