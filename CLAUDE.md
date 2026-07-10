# TradePals — Web Control Center (app.tradepals.co)

The electrician-facing **desktop hub**. A different frontend over the **same Supabase backend** as the phone app — one product across surfaces, **never a parallel schema**. Built here in `~/sitepilot` (Next.js + TypeScript + Tailwind, `@supabase/ssr`). Same prod Supabase project as the app (`rlvypiebdocvcqitdcmf`).

---

## Source of truth — read before building

- **Product structure, navigation, features & field-level specs:** Notion → *Company HQ → 2 · Product & Technology → **Product & Workflow*** (the product map). It defines every page, what's inside it, and what you can do. Read the relevant section before building a page.
- **Tasks:** Linear → **Web App (Business Control Center)** project. Every ticket carries its build spec + links back to the product map. Move a ticket to **In Review** when done (the founder verifies before Done).

---

## Design principles — non-negotiable

> **Build shared layout primitives (AppShell · Canvas · PageHeader · Menu) and compose EVERY page from them — never re-implement layout per page. Bespoke per-page layout is the #1 cause of inconsistency.**

1. **One persistent canvas (like the Linear app).** The whole app is a **gray background + a single fixed, rounded white canvas** (≈80% of the screen, to the right of the sidebar, with a consistent gray gutter on all sides). It **never moves or resizes between pages — only its contents change.**
   - Every route renders **into the one canvas**. No page renders its own top-level white card on the gray.
   - Page components (tables, the Tools catalog cards, charts, the record view's right-hand panel) sit **inside** the canvas, tailored per page.
   - Inner groupings separate with **subtle borders / very-light-gray fills**, NOT white-cards-floating-on-gray. Gray appears **only** as the gutter + the sidebar background.
   - The sidebar stays on the gray, outside the canvas. Content scrolls inside the canvas; the frame stays put. (Build ref: **WEB-100**.)
2. **Palette: White / Onyx `#0D0D0D` / Blue `#007AFF`.** Blue is reserved for **money-moving / payment actions only** (primary non-money actions use **Onyx** — see the button hierarchy #13). **Selected/active states (nav items, tabs) use a subtle grey highlight, NOT blue.**
3. **Mirror the phone app's design language** (cards, type scale, spacing) — this is one product, not a cousin.
4. **Create/edit happen in modals** over a blurred background — thin list pages, no multi-page journeys. The **full-page editors** (the exceptions) are **Certificates** and the **PDF editor**. **Record entities (Jobs · Projects · Customers) are the other exception (WEB-250): creating one lands on its empty, inline-editable detail page** (`createEmpty*` → `/[id]`), never a modal or a separate `/new` form — modals stay for *lighter* create/edit (templates, members, snags). The modal/overlay **backdrop is a theme-aware dark scrim + blur** (darker in dark mode, never a grey/white wash — see #14).
5. **One consistent type scale (like Linear).** Define it ONCE as shared tokens and use it everywhere — all sibling items share a size, section labels are a *smaller* muted label, and nothing is dramatically bigger than its neighbours. Guide: nav + menu items ~13px medium · section labels & table column headers (e.g. "Workspace", "Address") ~11–12px muted, **normal case — NOT uppercase** · page titles ~20–24px semibold. **Weight: body ~450 (Inter reads thin at 400 on white — Linear's body sits heavier); nav / table / UI text 500; emphasis & headings 600. Never 300/400 as the default. Font is Inter (variable) + `-webkit-font-smoothing: antialiased` — don't swap it, it's what Linear uses.** Never set ad-hoc font sizes per component.
6. **Icons sparingly + neutral.** The main nav uses icons; the **account/profile dropdown does not** (text only). Don't put icons on everything. Icon colour and any icon tile/background are **neutral (onyx / grey), never blue** — blue is money-only (#2).
7. **Minimal lines; borderless tables.** No hairline/divider lines in the sidebar, gray areas, section headers or dropdown menus — separate with **spacing + gray/white contrast**. **Tables are borderless too** — no row dividers, no underline under the column header; rows separate by **subtle hover-highlight + spacing** (like Linear). The only intentional line in the app is the **full-width page-header divider** (see #9).
8. **Near-square corners — one very tight radius everywhere (~2%).** Every corner uses a single, barely-there radius (a ~2% curve — engineer-grade, not playful; when in doubt, tighter). **No fully-rounded pill / stretched / circle shapes anywhere** — buttons (incl. the Record-voice / Autofill pills, Save / Create-&-send, and the round icon buttons), inputs, cards, chips, badges, and the canvas all use the SAME tight near-square radius. Drive it from the **shared radius tokens** (set the tokens to the tight value so it applies app-wide); never hardcode `rounded-full` / `rounded-xl` / `rounded-2xl` / ad-hoc radii per component. (Only genuinely circular photo elements — profile avatars / company logos — may stay round; confirm before squaring those.)
9. **Consistent in-canvas page header.** Every page uses the same header stack inside the canvas:
   - **header row** — left: the **breadcrumb** (`Workspace › Jobs`), **clickable at every level**, with the nav **icon** beside any segment that has one. **No large page-title H1 — the breadcrumb is the page identifier.** Sub-page tabs sit here where a page has them. Right: an action cluster of **round icon buttons (our style — white circle, soft shadow, NOT a literal Linear copy)** = **`+` create** (context-aware to the page), **filter**, **view/display**, and **open-details** (toggles the right panel / 3rd column: properties · original request · linked · notes · activity — shown only where a right panel exists) →
   - a **full-width subtle divider line spanning the entire canvas width, edge to edge** (allowed — inside the canvas, see #7) →
   - the **content**.
10. **Menus & popovers are dismissible and exclusive.** Every dropdown/menu/popover closes on **outside-click** and **Escape**, only **one is open at a time**, and closes **on select**. Build on a popover primitive (Radix / Headless UI / Floating UI), never hand-rolled — and never allow click-through to the app while a menu is open. **Exception — the AI assistant chat** (`AssistantDock` → `AssistantChat`) is a **non-modal companion**, NOT a popover: **no backdrop**, the app stays interactive while it's open, agent navigations land on a **live** page, and it closes **only via the X** (never on outside-click / navigation / Escape). Don't re-add a backdrop or outside-click/Escape close — that reintroduces the navigate-behind-a-frozen-screen bug (WEB-165).
11. **One search, minimal chrome.** A single **global search** (by the account) — **no per-page search bars**. Collapse list controls (status filters, staff, view toggle, export) into the header's **round action-cluster buttons**, not inline chips/dropdowns in the content.
12. **Card components on the white canvas.** Cards (record-panel cards, content cards) are **white surfaces delineated by a very subtle border** (Linear-style) — a soft shadow alone doesn't read white-on-white, so don't let them blend into the canvas. Their **titles are medium weight + dark-grey, not bold/black**. (Tables stay borderless — #7.)
13. **Button hierarchy — three styles only.**
   - **Money / payment** → **blue (`#007AFF`)** fill (e.g. an invoice's Pay). Blue NEVER appears outside money.
   - **Primary (non-money)** → **Onyx (`#0D0D0D`)** fill, `text-paper` label (e.g. Sign in · Save · Create). **Pair `bg-ink` with `text-paper`, never `text-white`** — both tokens invert by theme, so in dark mode the button flips to a light fill with dark text; a fixed `text-white` label would vanish on it (WEB-307).
   - **Utility / secondary** → **white** surface + a **faint, barely-there grey border + a light shadow** (delineates on the canvas, like the cards #12).
   All shadows light / restrained, never heavy. The header's round icon buttons = the **utility** style, small.
14. **Theme-aware tokens — light + dark.** All colours / shadows / borders come from **semantic tokens** that swap by theme; **never hardcode a colour**. Both **light and dark** must work (dark mode: WEB-144). Generated documents (invoices · certificates · PDFs) stay **light** — they're print artifacts.
15. **Consistent content gutter.** Every page's content uses **one shared horizontal padding** (equal left + right inset) and one top padding below the divider — the **same edges as the breadcrumb/header**. Content is **left-aligned and stretches to the right inset** (equal gap on both sides). **No per-page centering (`mx-auto` / `max-w`) or ad-hoc padding** — render every page through one shared content wrapper so the left/right edges always match. Reference: Documents / Tools / Schedule.
16. **Full-page form actions live in the header, NOT at the bottom of the content.** On any full-page form / editor (Quote, Invoice, Certificates, every tool page, record detail pages, etc.) the primary + secondary actions — **Save · Create & send · Generate · Export · a tool's Record-voice / Autofill-AI**, etc. — sit in the in-canvas `PageHeader` **action cluster (top-right)**, never stacked at the bottom of the content. Style them with the shared button components per #13 (utility = white pill + faint border · primary non-money = onyx · money = blue). **Follow this on every page unless explicitly told otherwise.** Modal create/edit dialogs (#4) keep their footer actions — this rule is for full-page surfaces.
17. **Tool sub-pages: content sits DIRECTLY on the main canvas — no inner card wrappers.** Every Tools sub-page (Quote, Invoice, Certificates, Tests, RAMS, EDN, Circuit Schedule, Service/Callout Report, Handover, etc.) renders its content — section headings, labels, input fields, tables — **directly on the white main canvas**. Do NOT wrap sections/fields/tables in inner white rounded cards ("squares"). Separate sections with a **bold section heading + spacing** only; input fields keep their light-grey fill. **The Tests page (Schedule of Test Results) is the reference.** This is the tool-page application of #1 — the only surface is the main canvas. (The generated PDF/print document is unaffected — #14.) **Exception — the Calculators page:** it is a *grid of many independent calculators* with differing heights, so **each calculator keeps its own card** (a bounded box); without them the grid masonries out of alignment. The no-inner-cards rule is for single-flow forms, NOT a multi-item grid.

---

## Navigation (canonical — see Linear WEB-82)

`📥 Inbox` (landing) · `📅 Schedule` · `⭐ Favorites` · **Workspace** (`Jobs` · `Projects` · `Customers` · `Tools` → a catalog page of Quote/Invoice/Certificate/Test · `Certificates` → the certs list (WEB-379) · `Document Folder`) · two corner menus (top-left = profile management, bottom-left = help & resources). **Schedule** sits directly under Inbox, above Workspace (WEB-129); **Document Folder** lives in Workspace (WEB-128). **Certificates** is a first-class Workspace destination (WEB-379), not only reachable via Tools.

**AI assistant:** a small **"Ask …" pill at the bottom-right, beneath the canvas** (on the gray, with bottom padding so it's not flush to the edge) + a history icon; clicking opens the assistant panel **above** it, dockable to a right column (WEB-139). Our Orb identity + palette, neutral styling — adapted from Linear, not a copy.

**No money/Home dashboard** — TradePals is a *workflow* tool, not a money tool, so the landing is the Inbox. Admin settings (Money, Integrations, Developers, AI Training, Referrals) live inside the Settings page.

---

## Build & verify

- One tab/feature per pass → **In Review**. App work stacks on **`rafaeljvj22/web-317-deployable-branch`** (WEB-317 — the single deployable branch; contains the whole web-32→WEB-311 stack). Marketing-site work (WEB-313+) stacks separately on the `web-315` line.
- Supabase migrations live **only in the mobile repo** (`~/sitepilot-mobile/supabase/migrations`, the linked project). Never add SQL files under `supabase/` here — the provisional `060_assistant_conversations.sql` was folded into the mobile repo as `20260703000000_…` (WEB-316).
- Gates before pushing: `tsc --noEmit` + `npx next build`. `next dev` on :3000 for live check (auth-gated — log in with a real account).
- Gating/access: `src/lib/access.ts` — **no tiers/plans since WEB-326 (PAYG pivot): every feature is available to every account; nothing may gate or render on subscription tier.** The only gating is the SPT-387 role/permission model (owner/admin/employee + per-employee capabilities); route gating via `src/lib/nav.ts`.
- Reuse the app's edge functions (`send-invoice`, `stripe-webhook`, `extract-*`, etc.) — don't build parallel backends.
