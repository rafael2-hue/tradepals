# Copy-correction sweep — the pages that already exist

**Ticket:** Marketing site v2, phase 1 item 9 (`docs/marketing-site-v2.md` §9)
**Status:** specification only. Nothing in this document has been applied.
**Base commit:** `796020d` on `web-live-integration`
**Author's scope:** every visitor-facing string under `src/app/(marketing)`, `src/components/marketing`,
`src/app/support`, plus the adjacent visitor-facing routes `/privacy`, `/terms`, `/coming-soon`.

---

## How to apply this

1. **Match on the exact current string, not the line number.** Another agent was editing `src/`
   while this was written, so line numbers are advisory as of `796020d`. Every instance below
   quotes the current string byte-exact — search for that.
2. **Mind the apostrophes.** Several target strings use a typographic apostrophe `’` (U+2019), not
   ASCII `'`. Each instance says which. A search with the wrong one will not match.
3. **Do not reflow surrounding lines.** Where a replacement spans two source lines the break point
   is given; keep it so the diff stays readable.
4. **Read §0 first.** One item in the approved plan rests on a premise that is false in the current
   code. It must not be applied without a decision.
5. **Order:** §10 (deletions) last, so the greps in it still reproduce.

**Totals:** 19 mechanical instances (18 string edits, 1 resolved by a file deletion) ·
16 files to delete · 2 files to hold · 7 advisory findings · 1 blocked item.

---

## §0 · BLOCKED — the "voice does not produce an invoice" premise is false in current code

`docs/marketing-site-v2.md` §9 row 2 says *"Voice → quote and certificate, invoice **follows the
quote**"* with the justification *"`InvoiceBuilder.tsx` has AI draft, no voice recorder"*. The
ticket brief repeats it: *"there is no voice recorder on the invoice builder. Do not claim
voice-to-invoice."*

**That is not what the code does.** Voice-to-invoice is built and shipped:

| Evidence | What it proves |
|---|---|
| `src/components/dashboard/InvoiceBuilder.tsx:259` renders `<ToolAssistButtons />` | the Record voice / Autofill cluster is on the invoice builder |
| `src/components/dashboard/InvoiceBuilder.tsx:108-131` passes `input.audioBase64` / `input.audioMime` into `generateInvoiceDraft` | held audio is what gets sent |
| `src/components/dashboard/InvoiceBuilder.tsx:132` `useRegisterToolAssist(assistAutofill, { camera: false })` | registered as a voice+text tool, camera off |
| `src/app/dashboard/invoices/new/page.tsx:68` wraps the builder in `<ToolAssistProvider>` | the mic is actually mounted on the route |
| `src/components/dashboard/ToolAssist.tsx:188-197` renders the `Record voice` button; `:12-13` documents capture-then-autofill | the control exists and is labelled Record voice |
| `src/app/dashboard/invoices/actions.ts:231-256` — `generateInvoiceDraft` accepts `audioBase64` / `audioMime`, prompts *"The job is described in the attached audio — transcribe it and base the invoice on it"*, and calls `callGeminiJSON({ audioBase64, audioMime })` | the server side transcribes and drafts from the audio |
| `src/components/dashboard/InvoiceBuilder.tsx:104-106` (the comment) | *"the header's Record voice / Autofill with AI cluster drafts the WHOLE invoice … from a spoken or typed description"* |

Consequence: the strings §9 wanted removed as overclaims are **accurate**, and applying the
correction as written would make the site *less* truthful, not more. The rule is never invent a
fact; it applies in this direction too.

**Do not apply §9 row 2 as written.** Founder decision needed. Two options:

- **Option A (recommended, specced as §2 below).** Keep voice-to-invoice, but stop the sentence
  implying *one* voice note yields all three documents at once. It does not: each builder holds its
  own note and autofills its own document. This is the only genuine overclaim in the current copy.
- **Option B.** Leave §2's two strings exactly as they are. They are defensible as written.

Either way, `docs/marketing-site-v2.md` §9 row 2 needs correcting so the false premise does not
propagate into the other v2 tickets, and `/certificates`, `/how-it-works` and `/switch` can safely
say "speak the invoice" when they are written.

---

## §1 · "Free plan" / tier language — there are no plans at all

Backing: `src/lib/access.ts` — WEB-326 removed every tier gate; every feature is available to
every account. Approved phrasing: *"included for everyone, no seat fees."*

### 1.1 — homepage FAQ
**File:** `src/app/(marketing)/page.tsx:81`
**Current** (match this substring):
```
Yes. Roles and permissions for everyone in the firm are included, even on the free plan.
```
**Replacement:**
```
Yes. Roles and permissions for the whole firm are included for everyone, no seat fees. There are no plans and no tiers.
```
**Reason:** there is no free plan because there are no plans — nothing in the product gates on a tier.

### 1.2 — About, value card
**File:** `src/app/(marketing)/about/page.tsx:27`
**Current:**
```
    d: "Roles and permissions on every plan, even the free one.",
```
**Replacement:**
```
    d: "Roles and permissions for everyone in the firm, no seat fees.",
```
**Reason:** same — "every plan, even the free one" invents a tier structure that does not exist.

### 1.3 — /pricing, free-panel subtitle (grammar)
**File:** `src/app/(marketing)/pricing/page.tsx:48`
**Current:**
```
              Everything included, for everyone on the firm
```
**Replacement:**
```
              Everything included, for everyone in the firm
```
**Reason:** "on the firm" is not English; the same card is the page's headline promise.

### 1.4 — dead stat band
**File:** `src/components/marketing/Proof.tsx:13` — `{ value: "£0", label: "to download — start on the free tier" }`
**Action: no edit.** Resolved by deleting the file (§10, item 10.4). It contains the only remaining
"free tier" string on the surface and is unreachable.

**Verified clean, do not touch:**
- `src/app/(marketing)/pricing/page.tsx:54` — *"per month. No subscription, no seats, no tiers."* is correct and on-message.
- `src/app/support/page.tsx:40` — *"There are no subscription plans and nothing to cancel."* is correct.
- `src/app/terms/page.tsx:49` — *"there are no subscription plans, recurring charges or usage limits"* is correct; "recurring charges" is about billing, not recurring jobs.

---

## §2 · Voice claims — precision, not removal (read §0 first)

Apply only under §0 Option A. Both instances keep voice-to-invoice true and stop the chained
reading ("one note becomes all three").

### 2.1 — homepage metadata description
**File:** `src/app/(marketing)/page.tsx:23`
**Current** (single line, includes a typographic nothing — plain ASCII throughout):
```
    "Speak it on site, send it before you leave. TradePals turns a voice note into the quote, the EICR certificate and the invoice. Free to use, 3.9% only when you get paid.",
```
**Replacement:**
```
    "Job management for UK electrical firms. Jobs, schedule, team, certificates, quotes and invoices in one job record. Speak it on site or type it at the desk. Free to use, 3.9% only when an invoice is paid.",
```
**Reason:** one voice note does not produce three documents; each builder holds its own note, and the meta should also tell a stranger the category (positioning, §3 of the plan).

### 2.2 — hero sub-headline
**File:** `src/components/marketing/HeroShowcase.tsx:41-42`
**Current** (two lines, note the em dash `—`):
```
            Speak a voice note on site and TradePals turns it into the quote, the certificate and the
            invoice — the whole firm, run from your pocket.
```
**Replacement** (the approved sub from `docs/marketing-site-v2.md` §3, verbatim, rewrapped to two lines):
```
            Jobs, schedule, team, certificates, quotes and invoices. Speak it on site or type it
            at the desk. Free to use, 3.9% only when an invoice gets paid.
```
**Reason:** same chained-reading problem, and §3 already approved a replacement that fixes it.
⚠️ **Ownership:** if the homepage rebuild (plan phase 1 item 4) lands first, it owns this string — skip 2.2 then.

### 2.3 — homepage FAQ, noisy-site answer
**File:** `src/app/(marketing)/page.tsx:80` — *"the AI drafts the quote, certificate or invoice"*
**Action: no edit.** "or" is already per-document, not chained, and all three are true (§0). Accurate as written.

**Also verified clean:**
- `src/app/(marketing)/whats-new/page.tsx:41-42` — *"they land as priced line items on the quote, then carry through to the invoice"* is exactly right (`src/components/dashboard/VoiceMaterials.tsx`, used at `QuoteEditor.tsx:151`).
- `src/app/(marketing)/pricing/page.tsx:18` — *"Quotes, typed or by voice"* is correct.
- `src/app/privacy/page.tsx:41` — *"audio you capture so the AI can produce a quote or help complete a certificate"* is correctly scoped.

---

## §3 · The standards strip heading implies scheme endorsement

### 3.1 — homepage strip heading
**File:** `src/app/(marketing)/page.tsx:95`
**Current:**
```
          Certificates, schemes and payments the trade already trusts
```
**Replacement:**
```
          Built to the standards you certify to.
```
**Reason:** the strip carries NICEIC and NAPIT logos (`page.tsx:28-29`); "the trade already trusts" reads as their endorsement, and `about/page.tsx:54` says we are only *seeking* to partner with the governing bodies. Wording is verbatim from `docs/marketing-site-v2.md` §7 row 3.

**Not changed, deliberately:** the logo set itself. §7 row 3 says *"Keeps the logos, drops the implied
endorsement."* See §12 Q1 — the plan's own backing column for that row lists BS 7671 / BS 5839 /
BS 5266 / Stripe, which is a different set from what ships, and only
`public/logos/{bs-iet,niceic,napit,stripe}.png` exist. That is an asset decision, not a copy edit.

---

## §4 · "50+ integrations" and unbuilt parts ordering

Backing: `src/lib/integrations-types.ts:12-16` — exactly three providers (Xero, QuickBooks,
FreeAgent). `src/app/dashboard/parts/page.tsx:8` is labelled *"FRONT-END PREVIEW"*;
`src/components/dashboard/PartsPanel.tsx:27-29` — *"PLACEHOLDER — the catalogue, prices and
suppliers below are in-file sample data. There is no backend: 'Order' doesn't place a real order."*

### 4.1 — About roadmap, item title
**File:** `src/app/(marketing)/about/page.tsx:42`
**Current:**
```
    title: "Parts and 50+ integrations",
```
**Replacement:**
```
    title: "Parts ordering and more integrations",
```
**Reason:** three integrations exist, not fifty-plus.

### 4.2 — About roadmap, item body
**File:** `src/app/(marketing)/about/page.tsx:44` (single line; contains two em dashes `—`)
**Current:**
```
    p: "Speak your materials and we compare prices across wholesalers like CEF and Screwfix, order the parts and drop the cost onto the job. Plus the tools electricians already use every day — accounting, calendars and more — plugged straight in, so the job record talks to the rest of the business on its own.",
```
**Replacement:**
```
    p: "Speaking your materials onto a quote already works. Next is ordering those parts from a supplier catalogue in the app and dropping the cost onto the job, which is roadmap and not built yet. Xero, QuickBooks and FreeAgent connect today, and more of the tools electricians use every day will follow.",
```
**Reason:** three separate unsourced claims in one sentence — live price comparison across CEF and Screwfix (no such code), placing an order (no backend), and calendar integrations (only accounting providers exist). What is true — speaking materials onto a quote — is kept.

### 4.3 — homepage FAQ, parts
**File:** `src/app/(marketing)/page.tsx:83`
⚠️ **Contains `’` (U+2019) in "It’s".** Match on the typographic apostrophe.
**Current:**
```
  { q: "When is supplier parts ordering coming?", a: "It’s in build. Ordering materials by voice with live wholesaler price comparison is coming soon." },
```
**Replacement:**
```
  { q: "When is supplier parts ordering coming?", a: "Parts ordering is on the roadmap and not built yet. You can already speak your materials onto a quote. We will post it on the What’s new page when ordering ships." },
```
**Reason:** "It's in build … coming soon" states active development of a placeholder screen, and promises live wholesaler price comparison, which does not exist in any form.
*(Keep `’` in "What’s new" to match the file's existing style.)*

### 4.4 — About roadmap, partnership title
**File:** `src/app/(marketing)/about/page.tsx:52`
**Current:**
```
    title: "Partnered with the industry",
```
**Replacement:**
```
    title: "Alongside the industry bodies",
```
**Reason:** the body (`:54`) correctly says *"We are seeking to partner"*, but a title reading "Partnered with the industry" asserts it as achieved; a partnership is an ambition, not a fact. The `when: "The goal"` label is not enough to carry a title in the past tense.

---

## §5 · The "every week" cadence claim on /whats-new

Newest entry is **2 July 2026** (`whats-new/page.tsx:15`). Today is **30 July 2026** — 28 days, so
the claim is false on the very page that disproves it.

### 5.1 — /whats-new H1
**File:** `src/app/(marketing)/whats-new/page.tsx:58`
**Current:**
```
          Every week the tool gets sharper.
```
**Replacement:**
```
          The tool keeps getting sharper.
```
**Reason:** drops a cadence promise the changelog contradicts, keeps the sentiment and the terminal period.

**Not changed:** `whats-new/page.tsx:61-63` — *"What we've shipped recently. The app updates itself,
so everything below is already in your account."* is true and carries no cadence.
**Alternative:** publish an entry dated within the last seven days and keep the original H1. That is
a content decision, not a code change — see §12 Q2.

---

## §6 · The certificate list on /pricing omits three types

All ten types ship: `src/app/dashboard/tools/page.tsx:59-68` — EIC · EICR · Minor Works · PAT ·
Fire alarm (BS 5839) · Emergency lighting (BS 5266) · EV charger · Solar PV · Battery storage ·
G98/G99 DNO notification. The list on /pricing names seven of them.

### 6.1 — /pricing feature list
**File:** `src/app/(marketing)/pricing/page.tsx:21` (one line becomes two)
**Current:**
```
  "PAT, fire alarm, emergency lighting & EV certs",
```
**Replacement:**
```
  "PAT, fire alarm, emergency lighting & EV",
  "Solar PV, battery storage & G98/G99",
```
**Reason:** three shipped certificate types were unlisted. Per `docs/marketing-site-v2.md` §7a the list is **extended by name and never given a count** — a competitor ships ~60 forms, so any number on our side loses the moment a buyer opens two tabs. The list renders in a 2-column grid (`pricing/page.tsx:56`) and takes an eleventh item without a layout change.

**Do not add anywhere:** "10 certificates", "ten certificate types", or any certificate count, on
this page or any other. `pricing/page.tsx:20` must keep naming EICR, EIC and Minor Works rather
than counting them.

**Not a violation:** `pricing/page.tsx:22` *"Test results & 9 calculators"* — §7a bans certificate
counts only, and nine is verified (`src/app/dashboard/tools/page.tsx:91-99`, nine entries).

---

## §7 · Recurring jobs — zero instances, guardrail only

Migration 080 is not applied to production, so the feature returns `null` on read and a friendly
error on write (`src/app/dashboard/recurrence-actions.ts:9-14`).

**Grep run at `796020d`:**
```
grep -rni "recurring\|recurrence" src/app/\(marketing\) src/app/support src/components/marketing
→ (no matches)
```

**Nothing to fix.** Recorded so the next writer does not add it. The one near-miss below is a
false positive and must be left alone:

- `src/app/terms/page.tsx:49` — *"there are no subscription plans, recurring charges or usage limits."*
  "Recurring charges" is about billing frequency, not repeat jobs. **Do not edit.**

---

## §8 · The dead newsletter form and the `href="#"` socials

### 8.1 — newsletter form collects an address nothing stores
**File:** `src/components/marketing/SiteChrome.tsx:99-121`
The form is `action="/support"` with no `method`, so it issues a **GET to a static page**:
the visitor is navigated to `/support?email=…`, sees a Support page, and reasonably believes they
subscribed. `src/app/support/page.tsx` has no handler, no `searchParams`, and no list is wired
anywhere in the repo.

**Current** (delete the whole block, comment included):
```
            {/* Newsletter input (placeholder — routes to Support until a list is wired up) */}
            <form action="/support" className="mt-5">
              <label htmlFor="newsletter-email" className="text-[12px] font-medium text-faint">
                Get product updates
              </label>
              <div className="mt-1.5 flex max-w-xs items-center gap-2">
                <input
                  id="newsletter-email"
                  type="email"
                  name="email"
                  required
                  placeholder="you@company.co.uk"
                  aria-label="Email address"
                  className="h-9 w-full rounded-xl bg-paper px-3 text-[13px] text-ink outline-none ring-0 transition-shadow placeholder:text-faint focus:ring-2 focus:ring-ink/15"
                />
                <button
                  type="submit"
                  className="h-9 shrink-0 rounded-xl bg-ink px-3.5 text-[13px] font-semibold text-paper transition-opacity hover:opacity-90"
                >
                  Subscribe
                </button>
              </div>
            </form>
```
**Replacement:**
```
            {/* No mailing list is wired up, so point at the changelog rather than
                collect an address nothing stores. */}
            <p className="mt-5 text-[13px] leading-relaxed text-muted">
              Product updates land on{" "}
              <Link href="/whats-new" className="font-medium text-ink underline underline-offset-2">
                What&apos;s new
              </Link>
              .
            </p>
```
**Reason:** a form that silently discards the address is worse than no form; this also gives `/whats-new` its first link outside the footer column.
**If a list is wired in the same pass** (Resend is a connected service), post to a real route handler
instead and keep the form — but do not ship the `action="/support"` version either way.

### 8.2 — remove the dead social row from the footer
**File:** `src/components/marketing/SiteChrome.tsx:123-128`
**Current:**
```
            <div className="mt-6 flex items-center gap-2">
              <SocialLinks />
              <span className="ml-1">
                <SiteThemeToggle />
              </span>
            </div>
```
**Replacement:**
```
            <div className="mt-6 flex items-center gap-2">
              <SiteThemeToggle />
            </div>
```
**Reason:** all three icons are `href="#"`, which scrolls to the top of the page. No social profile URL exists anywhere in the repo — verified: `grep -rniE "x\.com/|twitter\.com|instagram\.com|linkedin\.com|facebook\.com" src/ public/` returns only Mapbox URLs. Three links that visibly do nothing read as abandoned; none reads as clean. The footer theme toggle must keep working (plan §5), so it stays.

### 8.3 — delete the now-unused `SocialLinks`
**File:** `src/components/marketing/SiteChrome.tsx:158-183`
**Action:** delete the whole function including its doc comment `/** Social icon links (placeholder hrefs — set the real profiles before launch). */`.
**Reason:** its only call site is removed in 8.2; leaving it trips the unused-symbol lint and invites someone to re-mount it.
**Restore condition:** put it back, with real `href`s, when the profiles exist.

---

## §9 · The top bar sells "Contact us" on a free self-serve product

A stranger's first CTA is `Contact us → /support` (`SiteChrome.tsx:45-50`). The nav never links to
signup at all, and never links `/about`, `/whats-new` or the live demo. `APP_SIGNUP_URL` is already
exported from `src/lib/links.ts:24`.

### 9.1 — add the links import
**File:** `src/components/marketing/SiteChrome.tsx:1-2`
**Current:**
```
import Link from "next/link";
import SiteThemeToggle from "@/components/marketing/SiteThemeToggle";
```
**Replacement:**
```
import Link from "next/link";
import SiteThemeToggle from "@/components/marketing/SiteThemeToggle";
import { APP_LOGIN_URL, APP_SIGNUP_URL } from "@/lib/links";
```
**Reason:** 9.2 needs both. `Link` stays imported — the logo, nav and footer all still use it.

### 9.2 — swap the top-bar CTA
**File:** `src/components/marketing/SiteChrome.tsx:43-51`
**Current:**
```
        {/* Contact us CTA (right) */}
        <div className="ml-auto lg:ml-0">
          <Link
            href="/support"
            className="rounded-xl bg-ink px-4 py-2 text-[14px] font-semibold text-paper transition-opacity hover:opacity-90"
          >
            Contact us
          </Link>
        </div>
```
**Replacement:**
```
        {/* Sign in + the primary CTA (right). Get started free is the onyx primary —
            never blue, blue is money-only (CLAUDE.md #2 / #13). */}
        <div className="ml-auto flex items-center gap-4 lg:ml-0">
          <a
            href={APP_LOGIN_URL}
            className="hidden text-[14px] font-medium text-muted transition-colors hover:text-ink sm:inline"
          >
            Sign in
          </a>
          <a
            href={APP_SIGNUP_URL}
            className="rounded-xl bg-ink px-4 py-2 text-[14px] font-semibold text-paper transition-opacity hover:opacity-90"
          >
            Get started free
          </a>
        </div>
```
**Reason:** the product is free and self-serve, so routing the only CTA to a support mailbox reads as enterprise sales and hides the actual next step (plan §7 row 1). Plain `<a>` because both hrefs are absolute cross-origin URLs to `app.tradepals.co`. Onyx fill, not blue — blue is money-only.

### 9.3 — put /demo, /whats-new and /about in the nav
**File:** `src/components/marketing/SiteChrome.tsx:12-17`
**Current:**
```
const NAV_LINKS = [
  { label: "Features", href: "/#features" },
  { label: "Reviews", href: "/#reviews" },
  { label: "FAQ", href: "/#faq" },
  { label: "Pricing", href: "/pricing" },
];
```
**Replacement:**
```
const NAV_LINKS = [
  { label: "Features", href: "/#features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Live demo", href: "/demo" },
  { label: "What's new", href: "/whats-new" },
  { label: "About", href: "/about" },
];
```
**Reason:** `/demo` is the strongest asset on the site and is currently linked from exactly one place, a button two thirds down `/about` (`about/page.tsx:153`); `/whats-new` and `/about` are footer-only. Reviews and FAQ come out because they are same-page anchors reachable by scrolling, and five is the most this bar holds beside Sign in and the CTA.
Uses ASCII `'` in "What's new" to match the existing footer entry at `SiteChrome.tsx:63`.
⚠️ **Ownership:** the nav rebuild (plan phase 0 item 2) replaces this array with an outcome mega-menu. If it lands first, skip 9.3.

### 9.4 — footer Company column links /support twice, and /feedback not at all
**File:** `src/components/marketing/SiteChrome.tsx:67-73`
**Current:**
```
  {
    title: "Company",
    links: [
      { label: "About us", href: "/about" },
      { label: "Support", href: "/support" },
      { label: "Contact us", href: "/support" },
    ],
  },
```
**Replacement:**
```
  {
    title: "Company",
    links: [
      { label: "About us", href: "/about" },
      { label: "Support", href: "/support" },
      { label: "Feedback", href: "/feedback" },
    ],
  },
```
**Reason:** "Support" and "Contact us" are the same destination listed twice, while `/feedback` — a real, working page at `src/app/(marketing)/feedback/page.tsx` — is linked from **nowhere on the site** (`grep -rn '"/feedback"' src/` returns only its own analytics tag at `feedback/actions.ts:33`).

---

## §10 · Dead components to delete

The `(marketing)` layout renders exactly three things: `MarketingShell`, `SiteTopBar` and
`SiteFooter` (`src/app/(marketing)/layout.tsx:19-23`). Everything below is unreachable.

### The three the plan names

**10.1 — `src/components/marketing/MarketingNav.tsx`**
```
grep -rn "MarketingNav" src/
→ src/components/marketing/MarketingNav.tsx:20:export default function MarketingNav() {
```
Only its own declaration. No importer.

**10.2 — `src/components/marketing/MarketingFooter.tsx`**
```
grep -rn "MarketingFooter" src/
→ src/components/marketing/MarketingFooter.tsx:33:export default function MarketingFooter() {
```
Only its own declaration. No importer.

**10.3 — `src/components/marketing/Security.tsx`**
```
grep -rn "marketing/Security" src/   → (no matches)
grep -rn "<Security"        src/     → (no matches)
grep -rn "#security"        src/
→ src/components/marketing/MarketingNav.tsx:16:  { label: "Security", href: "#security" },
```
No import, no JSX usage, and the single `#security` anchor reference lives inside `MarketingNav.tsx`,
which is itself dead (10.1). Delete 10.1 and the anchor has no referrer at all.

### Also dead — same grep, found while verifying

These were not in `docs/marketing-site-v2.md` §9 but fail the identical test. Each returns only its
own `export default function` line under `grep -rn "<name>" src/`:

| # | File | Note |
|---|---|---|
| 10.4 | `src/components/marketing/Proof.tsx` | also holds three `Placeholder — …` testimonials and the "free tier" string from §1.4 |
| 10.5 | `src/components/marketing/TrustStrip.tsx` | superseded by the homepage standards strip (§3) |
| 10.6 | `src/components/marketing/FeatureRows.tsx` | superseded by the `ShotCard` grid on `page.tsx` |
| 10.7 | `src/components/marketing/ClosingCta.tsx` | superseded by the inline CTA at `page.tsx:197-209` |
| 10.8 | `src/components/marketing/Hero.tsx` | superseded by `HeroShowcase` |

### The illustrations directory — dead by transitive reachability

```
grep -rn "illustrations" src/ --include='*.tsx' --include='*.ts' --include='*.css' \
  | grep -v "^src/components/marketing/illustrations/"
→ src/components/marketing/Hero.tsx:2:import { HeroBoard } from "./illustrations";
→ src/components/marketing/FeatureRows.tsx:3:import { CertificateIllo, QuoteToPaid, TeamVoice } from "./illustrations";
```
Both importers are 10.8 and 10.6. Additionally `illustrations/index.ts:4` states *"Consumers must
import ./illustrations.css once (the (marketing) layout)"* — and the layout does **not** import it
(`grep -rn "illustrations.css" src/` matches only that comment), so these were already rendering
unstyled. Delete the directory **after** 10.6 and 10.8:

10.9 `illustrations/index.ts` · 10.10 `illustrations/HeroBoard.tsx` ·
10.11 `illustrations/CertificateIllo.tsx` · 10.12 `illustrations/QuoteToPaid.tsx` ·
10.13 `illustrations/TeamVoice.tsx` · 10.14 `illustrations/IlloFrame.tsx` ·
10.15 `illustrations/stroke.ts` · 10.16 `illustrations/illustrations.css`

Consistent with plan §5: *"real app screenshots + real photography. No stock, no 3D characters."*

### Hold — dead but do not delete yet

| File | Grep result | Why hold |
|---|---|---|
| `src/components/marketing/DemoFullScreenButton.tsx` | no importer | It is exactly the "open the live demo full screen" control the nav rebuild (plan phase 0 item 2) needs, and §6 of the plan requires `/demo` in the nav. Re-mount it rather than rewrite it. Delete only if that ticket declines it. |
| `src/components/SocialProof.tsx` | `grep -rn "SocialProof" src/` → only its own `export default function SocialProof()` at `:27` | Outside `src/components/marketing/`, so outside this sweep's remit. Dead on the same evidence. Confirm with the dashboard owner, then delete. |

**Deletion order:** 10.1–10.8 first, then 10.9–10.16, then re-run each grep to confirm nothing new
dangles. `npx tsc --noEmit` after the batch.

---

## §11 · Advisory — real problems, not mechanical string swaps

Flagged with evidence, deliberately **not** specced as find-and-replace because each needs a
decision or belongs to another ticket.

**11.1 — Green breaks the three-colour palette on two live pages.** `CLAUDE.md` rule 2 is
White / Onyx `#0D0D0D` / Blue `#007AFF`, full stop. Violations:
`src/app/(marketing)/pricing/page.tsx:59` `<Check className="… text-green-600" />` and
`src/app/(marketing)/whats-new/page.tsx:76` `border-green-600/35 text-green-600` on the "New" chip.
Fix is to move both to `text-muted` / `border-line` + `text-ink`, but it is a visual change on a live
page, so it wants the founder's eye rather than a blind sweep.

**11.2 — Hardcoded hex greys on /about.** `about/page.tsx:116` and `:122` use
`border-[#c9c9cf]`, against `CLAUDE.md` rule 14 (all colour from semantic tokens, never hardcoded).
Should be `border-line`. Same reason for holding: it is a rendering change, not a copy change.

**11.3 — Homepage H2s do not end in a period.** Plan §4: *"Every H2 is a full sentence ending in a
period. This single rule is what makes a site read coherent."* Three offenders:
`page.tsx:121` "Built to run the whole firm" · `page.tsx:140` "Trusted by electricians who bill for
their time" · `page.tsx:171` "Questions, answered". `/pricing`, `/about` and `/whats-new` already
comply. Held because the homepage rebuild (phase 1 item 4) rewrites all three headings anyway —
applying it here would just create a conflict.

**11.4 — "a signed PDF an inspector will accept" is a promise about a third party.**
`page.tsx:79`. We control the form's conformance to the 18th Edition model forms; we do not control
whether a given inspector accepts a given document. Suggest *"…and output as a signed PDF built to
the 18th Edition model forms."* Founder call, because it is the FAQ's strongest reassurance.

**11.5 — `/support` renders with no site chrome and off-palette.** It sits at
`src/app/support/page.tsx`, **outside** the `(marketing)` route group, so it gets no `SiteTopBar` and
no `SiteFooter` — the only way back is the text link at `:15`. It also styles entirely in raw
Tailwind greys (`text-gray-900`, `bg-gray-50`, `text-brand-600`) instead of the semantic tokens every
other page uses, so it will not follow the marketing theme toggle. Both the footer and the homepage
FAQ link to it. Moving it into the route group is a routing change and needs its own ticket.

**11.6 — the About outro claims industry recognition as an endpoint.** `about/page.tsx:134-142`:
*"TradePals becomes the industry's standard software … recognised by the bodies that set its
standards."* Future-framed under "Where this is going", so it is not a false statement of fact, but
it is the strongest claim on the site and sits two paragraphs below the partnership timeline item
(§4.4). Worth a second read once §4.4 lands.

**11.7 — there is no mobile navigation at all.** `SiteChrome.tsx:31` hides the nav below `lg`
(`hidden … lg:flex`) and `SiteTopBar` has no disclosure menu — so on a phone the entire site is
reachable only via the footer. The disclosure menu that would fix it exists in `MarketingNav.tsx:109-136`,
which §10.1 deletes. **Salvage the mobile-menu pattern before deleting that file**, or hand it to the
nav rebuild ticket. This is the most consequential finding in this section: the audience is
electricians, largely on phones.

**11.8 — cross-ticket, not applied here.** The hero H1 (`HeroShowcase.tsx:38`, *"A modern workflow
tool, for modern day electricians"*) and the homepage `<title>` (`page.tsx:21`, *"TradePals — the
workflow tool for electricians"*) both fail the positioning test in plan §3: a stranger cannot tell
what category of product this is. The approved H1 is *"Run the whole electrical firm from one job
record."* Owned by the homepage rebuild, listed here so it is not lost.

**11.9 — `/coming-soon` carries the chained voice claim.** `src/app/coming-soon/page.tsx:27-29`:
*"TradePals is the workflow tool for tradesmen — the quote, invoice and certificate fall out of a
conversation, not a form."* Two issues: the same chained reading as §2, and "tradesmen" against a
positioning of UK electrical contractors. The page is `robots: { index: false }` (`:7`) and only
serves while `COMING_SOON` is set, so it is out of the sweep's blast radius — but if that flag is
ever flipped on again it is the whole site. Suggested: *"TradePals is job management for electrical
firms — the quote, the certificate and the invoice fall out of a conversation, not a form."*

---

## §12 · Questions for the founder

**Q1 — Do the NICEIC and NAPIT logos stay on the strip?** §7 row 3 of the plan says keep the logos
and reword the heading, which §3.1 above does. But that same row's backing column lists
BS 7671 / BS 5839 / BS 5266 / Stripe — a different set from the four that ship
(`page.tsx:26-31`; `public/logos/` holds only `bs-iet`, `niceic`, `napit`, `stripe`). A scheme logo
under any heading still reads as endorsement to some buyers. Three ways: (a) keep as the plan says,
(b) drop NICEIC and NAPIT and add BS 5839 / BS 5266 wordmarks, which needs two new assets, or
(c) keep the two slots but render them as text via the `{ text }` branch already built at
`page.tsx:107-114`, which needs no assets. My recommendation is (c) as the zero-asset middle ground.

**Q2 — /whats-new: fix the words or fix the cadence?** §5.1 removes the weekly promise. The
alternative is to keep the promise and publish an entry — there is shippable news since 2 July
(Solar PV, battery storage and G98/G99 certificates; the Parts preview). Publishing is the stronger
answer if the cadence is real; §5.1 is the honest answer if it is not.

**Q3 — §0. Voice-to-invoice is built. Which option?** A (tighten the chained reading, specced as §2)
or B (leave both strings alone)? Either way `docs/marketing-site-v2.md` §9 row 2 needs correcting so
the stale premise does not leak into `/certificates`, `/how-it-works` and `/switch`.
