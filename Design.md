# TradePals Web — Design System

The control center follows one visual philosophy, established in the WEB-84 redesign.

## Panels on a canvas

- **Canvas** — a still, tinted background (`bg-canvas`) that fills the viewport and **never scrolls**. The sidebar nav, profile menu and search icon sit directly on the canvas (no panel frame behind them).
- **Panels** — content lives in white rounded surfaces (`bg-paper`, `rounded-3xl`, `border-line`, `shadow-soft`) that float on the canvas. **Scrolling happens inside panels, never on the canvas.**
- Reference: Linear's project view, Google NotebookLM.

## Shell (`src/app/dashboard/layout.tsx`)

- Root is a fixed-height frame: `flex h-screen overflow-hidden bg-canvas`.
- Left: `<aside>` — `ProfileMenu` (top-left, opens the account dropdown) + `GlobalSearch` (icon, ⌘K) + `DashboardNav`. No background — sits on the canvas.
- Right: `<main className="flex-1 overflow-y-auto">` — owns the scroll for simple pages.
- **No top bar.** Search is the icon by the profile menu (WEB-91).

## Page pattern

Every dashboard page is a canvas that holds panels. Two equivalent shapes:

- **Fixed canvas + scroll region** (lists, record views):
  `<div className="flex flex-col gap-4 p-4 sm:p-5 lg:h-[100dvh] lg:gap-5 lg:overflow-hidden lg:p-6">` → optional action header (`shrink-0`) on the canvas → `min-h-0 flex-1 lg:overflow-y-auto` scroll region holding the panel(s).
- **Scrolling canvas** (tools, forms): `<div className="px-4 py-5 sm:px-6 lg:h-[100dvh] lg:overflow-y-auto lg:p-6">` → content scrolls within the fixed-height canvas.

Record views (Job/Lead, Customer) = a header on the canvas + **two `Panel`s** (main + context) that scroll independently (`lg:flex` + each `lg:min-h-0 lg:overflow-y-auto`).

`100dvh` is correct now that there is no top bar; if a bar returns, subtract its height.

**Record fields are inline-edit-in-place (WEB-210/212), not modal.** A record's own fields — title, value, the customer block (name/phone/email/address), description — are **click-to-edit in place** via `InlineField` (`components/dashboard/InlineField.tsx`): click the value → input, Enter/blur saves, Escape cancels, empty shows a muted placeholder (never literal "New job" text).

**Creating a record lands on its editable detail page — not a modal or a separate form (WEB-250).** Every "Create A New Job / Project / Customer" inserts an *empty* record (`createEmptyJob` / `createEmptyProject` / `createEmptyContact`) and routes straight to its `/[id]` detail in editable state, where the user fills it in inline. There is **no `ProjectsCreate` modal, no `/customers/new` form, and no "quick-create"** — all three record entities share the Jobs pattern (inline fields + right Properties panel + Linked + Notes/Activity), content tailored per entity. Modals remain only for *lighter* create/edit (templates, project members, snags), not record entities. An open record edits itself. Properties (Status/Priority/Assignee/…) edit via their pickers in the context panel; **Status lives only there** (no lifecycle stepper). Actions = one context-aware **money** primary by stage (Send invoice → Mark as paid) + Mark complete as a utility button — never giant full-width pills, and **one** assignment control (Properties), never two.

## No page titles

This is an app, not a marketing site. **No H1 page title or descriptive subheadline** on nav surfaces — the sidebar already names the page. Keep only action buttons and, on detail views, the **record identity** (customer/job name). (WEB-92)

**Exception — Settings (WEB-174).** The settings sections (Preferences, Profile, Billing…) are deliberately distinct: a **centred** section title down the middle of the canvas with the content in a centred max-width column of grouped setting-row cards (`SettingsShell` / `SettingsSection` / `SettingRow`). The left sidebar swaps to the grouped, searchable settings nav (`SettingsNav`). This is the one place a centred page title is correct — it reads as a focused settings surface, not a nav page.

## Components

- `Panel` (`components/dashboard/Panel.tsx`) — the white surface. Pass sizing/scroll via `className`.
- `CollapsibleCard` — a flat titled section (no card chrome); used inside the record-view context panel, separated by `divide-y divide-line`.
- Content components (`JobActions`, `PassLead`, `JobNotes`, `CustomerForm` with `flat`) render flat so they sit cleanly inside a panel — no nested card chrome (no white-on-white).

## Auth surfaces — the 40/60 split (WEB-412)

Signup, login, onboarding, forgot-password and reset all render through one shared shell, `components/auth/AuthShell.tsx`:

- **LEFT 40%** is an **onyx `#0D0D0D` brand panel** — the slogan "The workflow tool for electricians" in the middle and the **brand lockup (logo + "TradePals" wordmark, together) bottom-left** (WEB-417 moved the logo down beside the wordmark; it is no longer a separate top-left mark). It is a **fixed brand lockup**: unlike the rest of the app it does **NOT** invert by theme — it always renders onyx with white text (explicit `bg-[#0d0d0d]` + `text-white`, not the semantic ink/paper tokens that flip). Same rationale as the force-light print artifacts. Hidden below `lg` (the form goes full-width).
- **RIGHT 60%** is the interactive column: OAuth (Google + Apple) at the top, then the fields. Signup's verification-code entry is **step 2 in the same right panel** (not a new page). The primary CTA is **onyx** (`bg-ink` / `text-paper`) — never blue (blue stays money-only). Inputs + buttons use the tight `rounded-xl` radius, not pills. Password fields carry a neutral **show/hide eye toggle** (`components/auth/PasswordField.tsx`). Signup + login close with on-brand legal fine print — "By continuing, you agree to TradePals's [Terms of Service] and [Privacy Policy]." — linking the real `/terms` + `/privacy` routes (`AuthLegal`, neutral, never money-blue).
- **Forgot / reset**: login shows a "Forgot password?" link under the password field → `/forgot-password` (native `resetPasswordForEmail`) → emailed link routes through `/auth/callback?next=/auth/reset` → the on-brand `/auth/reset` set-new-password screen.

Signup is **company-first**: First/Last name · Company name · Company email · Company phone · Password. **Company email hard-rejects free/personal domains** (`lib/consumer-domains.ts`, shared client + server). OAuth is exempt from that check.

## AI assistant chat — non-modal companion

The Ask-AI chat (`AssistantDock` → `AssistantChat`) is a **non-modal companion**, an explicit exception to the popover rule (CLAUDE.md #10). It renders **no backdrop**: the whole app stays interactive while the chat is open, the user can navigate and click around freely, and when the agent opens a record the page loads **live** behind the chat (no freeze). It closes **only via the X** — never on outside-click, navigation, or Escape. Don't add a backdrop or an outside-click/Escape close (that reintroduces the navigate-behind-a-frozen-screen bug, WEB-165). The post-action "open the record" navigation is gated on the agent's `openAfter` flag, so it only happens when the user asked. Menu/dropdown popovers (`Menu.tsx`) stay modal — #10 still applies to them.

## Row context menu (WEB-175)

Right-click / two-finger-click (and a hover `⋯` button) on any list row opens a quick-edit menu — change status / assignee / priority / due date / labels and run actions (Open · Mark as · Copy link · Delete) **without opening the record**. Built on **Radix UI** (`@radix-ui/react-context-menu` for the right-click, `@radix-ui/react-dropdown-menu` for the `⋯` button) per rule #10 — never hand-rolled, so cursor positioning, submenu flip/collision, keyboard nav, focus and Esc/outside-click dismissal come for free.

`components/dashboard/ContextMenu.tsx` exports: `RowMenu` (wrap a `<tr>` → right-click trigger), `RowDots` (the `⋯` button), and the content items `CMItem` / `CMSub` (a property sub-picker) / `CMSep` / `CMLabel` / `useCMClose`. The content items read which Radix primitive set to use from context, so a consumer writes the menu **once** and passes the same node to both `RowMenu` and `RowDots`. Pickers reuse the WEB-176 status icons (Status) and `Avatar`s (Assignee). Per-entity — only the properties each entity has; writes go to the shared backend (optimistic + `router.refresh()`) and respect roles (`lib/access.ts`). Applied across Jobs / Customers / Projects / Certificates / Quotes / Invoices. (`Menu.tsx` is the separate in-cell dropdown primitive — unrelated.)

## Colour

White / **Onyx `#0D0D0D`** / **Blue `#007AFF`**. Blue (`brand-500`) is reserved for money-moving / payment actions (Send invoice, Mark as paid, primary CTAs). Tokens: `canvas` (tinted bg), `paper` (panel white), `ink` (text), `muted`/`faint` (secondary text), `line` (borders). **Onyx buttons pair `bg-ink` with `text-paper`** (both invert by theme) — never `text-white`: in dark mode `ink` flips to near-white and a fixed white label vanishes on the button (WEB-307). **Statuses no longer use tinted pills** — the only place an icon carries colour is a semantic status/property (see *Status & property icons*); blue is never used for a status.

## Toggles / switches (WEB-413)

Form toggle switches (e.g. the Members → employee **Access** switches) use **onyx when on** (`bg-ink`), never blue — blue stays money-only (rule #2), even for money-related capabilities. Off = `bg-line`. The knob is `bg-paper` (theme-aware, so it stays visible against the onyx track in dark mode) and is **pinned at `left-[2px]` with a fixed travel** (track − knob − 2×gap) so it sits flush inside the track in both states — never translate an unpinned knob (it overshoots the track edge).

### Exception — certificate editor header actions (WEB-428 · WEB-430)

The **certificate editor's four header actions** (`components/dashboard/CertHeaderActions.tsx`, portaled into the `PageHeader` via `HeaderSlot`) read at a glance:

- **Autofill with AI** + **Photo Capture with AI** → **text-only, no pill, no fill, fully neutral** — neutral medium text (`text-muted` → `hover:text-ink`, `text-[12px] font-medium`) that sits **natively among the header actions**, and the **icons inherit that same muted text colour — no violet accent at all**. (WEB-430 dropped both the earlier violet→indigo *gradient label* — `bg-clip-text` rendered heavy/near-black and stuck out — AND the leftover violet icon tint. The AI buttons are now pure neutral, identical in colour to the other header actions — do not reintroduce a gradient/bold/filled label or any icon accent.)
- **Download certificate** → a **distinct highlighted blue** (`bg-brand-500`) so the primary output stands out. (This is the one sanctioned non-money use of blue — cert download, not a payment.)
- **Save certificate** → standard **onyx** (`bg-ink` / `text-paper`), the normal primary.

This exception is **scoped to the cert editor header only** — do not spread the blue-download treatment to other surfaces. Download **opens the rendered `/pdf/certificate/[id]` in a new tab** (WEB-434) and the user saves it from the browser; the page's `<title>` is the cert's display name `{certificate_number} – {type label}` (WEB-435), so Save-as defaults to that filename. The cert editor header carries **no open-details / right-panel toggle**, and cert pages have **no right rail at all** (WEB-432 removed the entire right context column — the linked-job link, record links, and Details card — so the certificate form spans the **full canvas width** on every cert type). The shared `RecordDetails` right-panel primitive stays intact for Jobs/Projects/Customers; this full-width treatment is **certs-only**.

## Notification badges (WEB-182)

"Unread / something-new" indicators on nav items use **`NavBadge`** — a **red true circle** (white count, equal width & height, `99+` past two digits) or a small red **dot** when no count is needed. Red here is a notification indicator only — never money-blue. The canonical **Inbox unread count lives on the sidebar nav next to "Inbox"**, not in the Inbox panel header; it counts unread **emails + notes** and clears as they're read (the Inbox fires the `inbox:unread-changed` event — `lib/inbox-events.ts` — and `DashboardNav` listens + refetches). Reusable for any nav item that gains "new" items.

## Status → coloured dot + label (WEB-416, supersedes the WEB-176 icons)

A status renders as a **plain coloured dot + label — no icon** (the semantic status icons were removed as visual noise). Shared component: `StatusBadge` (`components/dashboard/StatusBadge.tsx`); the `StatusKind` vocabulary lives in `lib/status.ts`. Each entity's `*_STATUS_META` tags its values with a `kind` (+ an optional per-stage `tint`), and `StatusBadge` maps that — via `statusTone()` — to a **deliberately narrow palette: grey / orange / green** (+ red for a true failure). One source of truth, rendered the same in tables, property panels, pickers and the Schedule cards. Reference mock: `docs/site-mockup/one-pager/01-home-jobs.html` (+ `02-schedule.html`, `03-customers.html`).

- **grey** = neutral / new / waiting — dot `bg-zinc-400`, muted label · **orange** = in progress / on the way — `amber-600` (the mock's `--amber` #d97706) · **green** = done / paid / satisfied — `green-600` (mock `--green` #16a34a). **red** stays reserved for a genuine failure (e.g. an Unsatisfactory certificate).
- The tone comes from the stage's `tint` when present (so grey "Scheduled" and orange "On site" are told apart even though both carry the `in_progress` kind), else from the `kind`. Mapping: `backlog` / `todo` / `cancelled` → grey · `in_progress` → orange · `in_review` / `done` → green · `failed` → red.
- **Status colour carries meaning** — the one exception to the neutral-icon rule: **nav / UI / action icons stay neutral** (onyx/grey).
- **Blue is never a status colour.** Blue (`brand-500`) stays money-only — Done / Paid / Complete are **green**, never blue.
- **Schedule** event + rail cards use the exact same coloured dot (no icon), sharing `statusTone()` so they can't drift.
- **Third-party brand logos are a deliberate exception** — the Inbox source mark for Gmail is the real **colourful Google icon** (`public/icons/google.svg`, via `SourceIcon` in `InboxView`), not a tinted Lucide glyph (WEB-193). The connected-account indicator is a **top-right "[Google] Connected" badge** in the Inbox header (tooltip = the email), not a row at the foot of the list.

## Table density (WEB-416)

Every dashboard list (Jobs · Customers · Projects · Certificates · Invoices · Quotes) composes from **one set of density tokens in `src/lib/table.ts`**, so they all match the mock (`docs/site-mockup/one-pager/01-home-jobs.html`) and can't drift:

- `T_TABLE` — `w-full text-left`.
- `TH` — header cell: `px-2.5 pb-2 pt-1 text-[11.5px] font-medium text-faint` (mock th: 11.5px faint, 4/10/8 padding). Append `text-right` + any responsive `hidden …:table-cell`.
- `TD` — body-cell density: `px-2.5 py-2 text-[13px]` (mock td: 8/10 padding). Append the text colour (`text-ink` / `text-muted` / `text-faint`), `text-right tabular-nums` for numbers, and responsive modifiers.
- `ICON_CELL` — the narrow trailing-⋯ cell: `px-2 py-2` (same row height).
- `TH_LEAD` / `TD_LEAD` — the FIRST (identifier) column's header/body cell (WEB-419): `TH`/`TD` **minus the left padding**, so the star + name hug the card's left edge like the mock. The tight `SEL_CELL` supplies the only left inset — never a wide reserved gutter.
- `SEL_CELL` — the **leading multi-select cell** (WEB-419): `w-4 pl-1 pr-0 py-2` — collapsed to just the small checkbox's width plus a hair of inset, so the identifier column hugs the left edge and the checkbox reveals *in that tight space* on hover. `CHECKBOX` = `h-2.5 w-2.5 cursor-pointer accent-ink align-middle` — small + understated (mock has no heavy control), onyx accent (never blue).
- `checkboxClass(visible)` — the shared **hover-reveal** for every multi-select checkbox (WEB-419): invisible by default, fades in on hover of its `group` `<tr>`, and stays solid while `visible`. A **row** checkbox passes `isSelected || hasSelection`; the **header select-all** passes `hasSelection` (so it appears on header hover, or once any row is selected — like the mock). Both the header `<tr>` and each body row carry `group`. Multi-select is present + consistent on **Jobs · Projects · Customers · Certificates**; the favourite **star** (amber outline, `h-3 w-3`) renders inline before the name on Jobs + Customers (mock 01/03).
- `rowClass(selected)` — the row: pointer + **cleanly-rounded ends** (`[&>td:first/last-child]:rounded-l/r-lg`) + a neutral highlight — `hover:bg-canvas` when idle, a **thin rounded NEUTRAL grey** (`bg-line/60`) when selected. This replaces the old blue `bg-brand-50` selected tint (blue is money-only).

Tables stay **borderless** — no row-divider lines, no header underline (rule #7); the only in-canvas line is the page-header divider. Body cells follow the app's table baseline weight (500, via the global `table { font-weight: 500 }`), which already sits inside the mock's 480–540 range.

**Display / columns live in the toolbar sliders toggle (WEB-418).** There is **no standalone floating "Display" pill** above any table — the column show/hide options are folded into the header's sliders toggle (Jobs' *View*, Customers' *Filter & view*), or a dedicated round Display toggle where the header has no other sliders button (Projects' `ProjectsToolbar`, Certificates' `CertificatesToolbar`). Column defs are defined once in `src/lib/table-columns.ts` and the visibility state is a **single per-table external store** (`useColumnVisibility`, keyed by table) so the toolbar popover and the table body stay in lockstep. `DisplayProperties` exports `ColumnOptions` — the show-columns section without its own popover — for folding into an existing menu. The **Jobs** table defaults to the mock's exact column order: **Job · Customer · Address · Status · Scheduled · Value · Assignee** (`Scheduled` = when the job is due, rendered "Today 08:00" / "Thu 13:00" / "12 Jun" / "—" via `formatScheduled`; Value is money-gated, Assignee admin-gated). The **Customers** table mirrors `03-customers.html` exactly (WEB-419): **Customer · Contact (`email · phone`) · Address · Tag · Jobs · Lifetime value · Last activity**. **Tag** is a neutral outlined **badge** (`TagPill`, 11px muted, 1px line border at the shared tight near-square radius — `rounded-md`, no fully-rounded pill per design #8 / WEB-460) over the customer's `tags`/segments (WEB-245 — a free-form array, *not* a constrained Landlord/Domestic/Commercial enum); **Jobs** is a left-aligned muted count; **Lifetime value** (money-gated, right-aligned) = sum of paid invoices; **Last activity** = the latest job date rendered "Today / 2 days ago / 1 week ago / 12 Jun 2026" via `formatRelativePast` (client-side, `suppressHydrationWarning`).

Properties: **Priority** is a 3-bar set (`PriorityBadge`) — no-priority = faint bars, low/medium/high fill 1/2/3 onyx bars, urgent = 3 amber bars. **Labels** are a coloured dot + name (`LabelChip`), the dot hashed from the label name (never blue). **Every property shows its icon even when unset** (e.g. "No priority" dashes) for at-a-glance scanning.

Entity mappings live in `lib/{jobs,invoices,projects,certificates,quotes}-types.ts`. Exception: BS 7671 observation codes (C1/C2/C3/FI) keep their domain severity colours — they're codes, not statuses.

**Job status is settable (WEB-188).** A job's status is no longer derived from the money lifecycle — it's a stored `jobs.work_status` that staff set (owner / assignee / account-admin, via the `set_work_status` RPC + `setJobStatus`) through the same surfaces: the quick-edit Status submenu, the in-cell status menu, board drag-to-column, and the record's Status field. The real-world stages — **New · Quoted · Scheduled · On the way · On site · In progress · Awaiting parts · Completed · Invoiced · Paid · Cancelled** — each carry a **distinct semantic icon** (van, map-pin, wrench, hourglass, receipt, wallet, …) via an optional `icon` / `tint` on `StatusBadge`, beyond the 7 `StatusKind` glyphs: amber = active work, green = done / money-settled, grey = neutral / waiting (never blue). Money events (invoice sent, paid, complete) **auto-advance** `work_status`; `payment_status` / `invoice_status` stay the real money state, and a settled "paid" always wins on display.

## Type scale

One shared scale in `src/lib/type-scale.ts` — never set ad-hoc font sizes per component. `item` (13px medium) is for dropdown/menu rows; **`navItem` (14px medium) is a touch larger for the sidebar nav** so the primary navigation reads clearly (WEB-181) — used only in `DashboardNav` / `SettingsNav`, with 15px icons. Sidebar section headers (e.g. "Workspace") use **`navSection`** (12.6px), proportionate to `navItem`; the general `sectionLabel` stays 12px. The one big size is `pageTitle`.

## Responsive

Below `lg` the fixed-canvas behaviour is dropped (`lg:` prefixes): pages flow normally and `<main>` scrolls; record-view panels stack into one scroll. The sidebar is desktop-only (`lg:flex`) — mobile nav is a separate, not-yet-built concern.
