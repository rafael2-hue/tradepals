# Link audit — does every visible option go somewhere real?

Run 30 July 2026 against `http://localhost:3000` (branch `web-live-integration`) with a
real browser (Playwright, Chromium). Menus were **opened** before scraping — the Product,
Solutions and Resources panels and the mobile panel are portalled into the DOM only while
open, so a plain document scrape sees none of their links.

A 200 was **not** treated as a pass. For every `#fragment` the audit checked that
`document.getElementById(fragment)` exists and that the element carries more than 120
characters of text. A heading with nothing under it is the dead end this audit exists to
catch.

## Counts

| Measure | Count |
| --- | --- |
| Marketing routes crawled | 12 |
| Link instances collected (header · footer · body · 4 menu panels) | 434 |
| Unique internal destinations | 39 |
| — of which carry a `#fragment` | 23 |
| Unique external destinations (app · App Store · GOV.UK · mailto) | 11 |
| Non-200 responses | **0** |
| **Dead ends (anchor does not exist)** | **10 destinations / 103 rendered links** |
| Thin destinations (anchor exists, content is a heading + one lede) | 2 |
| Same label → different href | 1 |
| Same href → different labels | 5 |

Nothing 404s. Every dead end below returns HTTP 200 and drops the visitor at the top of
the homepage with no indication anything went wrong.

---

## 1. Dead ends — the anchor does not exist

The homepage (`src/app/(marketing)/page.tsx`) carries exactly **three** section ids:
`features`, `reviews`, `faq`. The navigation points at **thirteen**. Ten of them do not
exist. `HOME_SECTION_IDS` in `src/components/marketing/nav-data.ts:42-57` declares fourteen
ids as the contract between the nav and the homepage; the homepage was rebuilt to the
dark app-showcase layout and never picked them up.

Every row below is HTTP 200. Clicking it scrolls nowhere — the browser stays at the top of
`/`. The three columns of the Product menu and four columns of the footer are affected.

| Label the visitor sees | href | Where it appears | Problem | Fix |
| --- | --- | --- | --- | --- |
| Email enquiries | `/#inbox` | Product menu · footer "Win the work" · mobile menu | anchor `inbox` does not exist on `/` | Point at the existing inbox feature card. Add `id="inbox"` to the "Turn emails into jobs" card wrapper in `page.tsx:36-41`, or repoint the link to `/#features`. |
| Quotes by voice | `/#quotes` | Product menu · footer "Win the work" · mobile menu | anchor `quotes` does not exist on `/` | No quotes section exists on the homepage. Repoint to `/#features` or build the section listed in `HOME_SECTION_IDS`. |
| SPARK, your office assistant | `/#spark` | Product menu · footer "Run the job" · mobile menu | anchor `spark` does not exist on `/` | The "SPARK, just speak it" feature card exists (`page.tsx:63-68`) but is unanchored. Give that card `id="spark"`. |
| Firms with staff | `/#spark` | Solutions menu "For the trade" | same missing anchor | As above. Also see §3 — this label and "SPARK, your office assistant" fight over one destination. |
| On site, on the phone | `/#mobile` | Product menu · footer "Run the job" · mobile menu | anchor `mobile` does not exist on `/` | No mobile section on the homepage. Either build it or repoint to the App Store link already in the footer. |
| Certificates | `/#certificates` | Product menu · footer "Certify & comply" · mobile menu | `/certificates` is in `UNBUILT_ROUTES`, so the declared fallback `/#certificates` renders — and that anchor does not exist either | The fallback is the bug: `nav-data.ts:80-87` assumes a homepage anchor "cannot 404", which is true but irrelevant — it can still land nowhere. Repoint the fallback to `/demo/tools` (real, 200, certificates visible) or `/#features`. |
| The standards we build to | `/#standards` | Product menu · footer "Certify & comply" · mobile menu | anchor `standards` does not exist on `/` | The partner/standards logo strip exists at `page.tsx:93-117` but is an unanchored `<Section>`. Add `id="standards"` to it. |
| Invoices and card payments | `/#invoices` | Product menu · footer "Get paid & grow" · mobile menu | anchor `invoices` does not exist on `/` | Repoint to `/pricing`, which is the only page that actually covers invoicing and the fee. |
| Pass a lead, take a cut | `/#network` | Product menu · footer "Get paid & grow" · mobile menu | anchor `network` does not exist on `/` | The "Sub-contract in a tap" feature card exists (`page.tsx:48-53`). Give it `id="network"`. |
| The TradePals network | `/#network` | Solutions menu "Partners" | same missing anchor | As above. Also a duplicated destination — see §3. |
| Coming from Tradify or Commusoft | `/#switch` | Product menu · footer "Get paid & grow" · mobile menu | `/switch` is unbuilt, fallback `/#switch` also does not exist | Same fallback bug as Certificates. `docs/copy/switch.md` exists — either ship `/switch` and delete the line from `UNBUILT_ROUTES`, or drop the link until it ships. |
| Coming from another system | `/#switch` | Solutions menu "For the trade" | same missing anchor | As above. |
| Sole traders | `/#pricing` | Solutions menu "For the trade" | anchor `pricing` does not exist on `/` | `/pricing` is a real page. Change the href to `/pricing`. |

**Blast radius:** 103 rendered links across the site resolve to one of these ten dead
anchors — 81 in the footer (it repeats the four outcome columns on every page), 9 in the
Product menu, 4 in the Solutions menu, 9 in the mobile menu. Fixing the ten anchors fixes
all 103.

### Why the existing guard did not catch this

`nav-data.ts` has one safety net, `UNBUILT_ROUTES` + `fallback`, and its stated rule is
"a fallback is always a homepage anchor, which cannot 404 — it just lands on `/`"
(`nav-data.ts:14-16`). That is exactly the failure mode: not 404ing is not the same as
going somewhere. Two links (`Certificates`, `Coming from Tradify or Commusoft`) are dead
*because* the guard fired. The guard needs to validate the fallback anchor, or fallbacks
need to be real routes.

---

## 2. Thin — the anchor exists but there is nothing under it

Not dead, but a visitor who clicks a named menu item lands on a heading, one paragraph and
no next step. Both are above the 120-character bar, so they are recorded here rather than
in §1.

| Label | href | Length | Problem | Fix |
| --- | --- | --- | --- | --- |
| Universities | `/colleges#universities` | 312 chars | `SectionHead` only — eyebrow, title, lede. No body, no CTA, no way to act (`colleges/page.tsx:100-106`) | Add the same "Book 20 minutes" CTA the page already uses, or fold universities into the main colleges section and drop the menu item. |
| Schools & sixth forms | `/colleges#schools` | 314 chars | `SectionHead` only, same shape (`colleges/page.tsx:108-114`) | As above. |

The four training-page anchors (`#apprentices` 277, `#career-changers` 283,
`#college-learners` 289, `#school-leavers` 219) are short but are cards inside a populated
grid with the funding matcher directly below them — they read as intended. No change.

---

## 3. Duplicated destinations and conflicting labels

### Same label, different href

| Label | Destinations | Problem | Fix |
| --- | --- | --- | --- |
| Find my funded route | `/training#find` (on `/training`) vs `/training` (on `/training/funding`, twice) | The funding page's button promises the matcher but drops the visitor at the top of `/training`, above the four route cards and the matcher | Change both hrefs on `/training/funding` to `/training#find`. |

No nav or footer label appears in two menus with different hrefs.

### Same href, different labels

Each pair below is one destination reached by two different names, so a visitor cannot tell
they are the same place and click analytics split across two labels.

| href | Labels | Where | Fix |
| --- | --- | --- | --- |
| `/#spark` | "SPARK, your office assistant" · "Firms with staff" | Product menu · Solutions menu | Solutions is audience-led, so keep "Firms with staff" but give it its own destination once one exists. Until then, accept the overlap knowingly or drop one. |
| `/#network` | "Pass a lead, take a cut" · "The TradePals network" | Product menu · Solutions menu | Same call. Two names for one anchor that does not exist yet is the worst of both. |
| `/#switch` | "Coming from Tradify or Commusoft" · "Coming from another system" | Product menu · Solutions menu | Pick one wording. `/switch` should carry both audiences on one page. |
| `/pricing` | "Pricing" (top bar) · "What it costs" (Product menu, mobile menu, footer) | top bar · Product menu · footer | Deliberate — the bar is terse, the menu is a sentence. Low priority, but two names for the pricing page split the funnel metric. |
| `/demo` and `/demo/jobs` | "Live demo" → `/demo` · "Jobs" → `/demo/jobs` | top bar, footer Company, mobile menu · Product menu, footer "Run the job", mobile menu | `/demo` is a 307 redirect straight to `/demo/jobs` (`src/app/demo/page.tsx`). Two labels, two hrefs, one identical screen. Point "Jobs" at `/demo/jobs` and "Live demo" at `/demo` knowingly, or make `/demo` a demo index. |

---

## 4. Labels that are silently absent

Not dead ends — `resolveLink` drops them — but worth knowing, because someone specified
them and no visitor will ever see them.

| Label | Intended href | Why it is not rendered |
| --- | --- | --- |
| How it works | `/how-it-works` | In `UNBUILT_ROUTES` with no fallback, so it is dropped from **both** the top bar (`TOP_LINKS`) and the Product menu. The phrase now appears nowhere in the nav, despite `docs/copy/how-it-works.md` existing. |
| REST API · MCP endpoint · For AI agents · llms.txt | `/developers` `/mcp` `/agents` `/llms.txt` | All four unbuilt, so the entire "Developers" footer column is dropped. |

`/#reviews` and `/#faq` exist on the homepage and nothing links to them. `#features` is
linked once, from the hero's "See how it works".

---

## 5. Verified working

For completeness — these were checked and pass on both status and content.

Routes, all 200 with real content: `/` · `/pricing` · `/training` · `/training/funding` ·
`/colleges` · `/partners` · `/whats-new` · `/support` · `/privacy` · `/terms` ·
`/feedback` (233 chars of copy but 6 live form controls — the form is the content) ·
`/demo` → `/demo/jobs` · `/demo/customers` · `/demo/schedule` · `/demo/tools`.

Anchors that resolve to real, populated sections: `/#features` · `/training#find` ·
`/training#employers` · `/training#apprentices` · `/training#career-changers` ·
`/training#college-learners` · `/training#school-leavers` · `/partners#wholesalers` ·
`/partners#advertisers` · `/partners#training-providers` · `/partners#developers`.

External destinations, all intentional: `app.tradepals.co/login` and `/signup`, the App
Store listing, five GOV.UK funding pages (each labelled with its 30 July 2026 check date),
and three `mailto:support@tradepals.co` links.

**One non-link note:** `/pricing` says "Full details on the Support page" as plain text,
not a link (`pricing/page.tsx:81-84`). It names a destination and offers no way to reach
it.
