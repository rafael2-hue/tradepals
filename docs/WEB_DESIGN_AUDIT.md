# Web Control Center — Aesthetic / Design.md Alignment Audit (WEB-247)

Audited against the design rules in `CLAUDE.md` (web) + `Design.md`. Scope: the
`/dashboard` Control Center (the public marketing site, customer quote flow, auth and
print artifacts have their own brand styling and are out of scope except where noted).

Legend: 🔴 violation · 🟠 borderline / review · 🟢 verified OK · ⚪ deferred (needs dark-mode pass)

---

## Rule #2 / #13 — Blue (`#007AFF`) is money-only; primary non-money = Onyx; selected/active = subtle grey

**Verified OK (blue used correctly, money context):**
- 🟢 `InvoiceActions.tsx`, `InvoiceBuilder.tsx:262`, `MoneyTools.tsx:95`, `JobActions.tsx` (`MONEY` const), `quotes` Pay flows — invoice/pay/payout buttons are blue. Correct.
- 🟢 `ReportingView.tsx` chart bars/fills (money data viz) — acceptable.
- 🟢 `JobActivity.tsx:9` — invoice/quote event dots blue — money-adjacent, acceptable.

**🔴 Violations — blue on non-money UI (should be Onyx/grey):**
| # | File | What | Fix |
|---|------|------|-----|
| 1 | `certificates/[id]/page.tsx:156` | Certificate **send/action button is `bg-brand-500`** (blue). Certificates are compliance docs, not money. | → Onyx (`bg-ink`) primary button. |
| 2 | `ProfileMenu.tsx:29` | Avatar **initials fallback is a blue circle** (`bg-brand-500`). A person/identity element, not money. | → neutral (`bg-line`/onyx) — matches the shared `Avatar` component's fallback. |
| 3 | `TeamManager.tsx:45` + `AiTrainingForm.tsx:34,157` | **Toggle "on" state is `bg-brand-500`** (blue). Per #2 an active/selected state is a subtle grey/neutral, not blue. | → `bg-ink` when on (onyx), `bg-line` off. |
| 4 | `DeveloperPortal.tsx:134,180` | **Selected/active state uses blue** border + tint + text. | → grey-highlight selected state (`border-ink`, `bg-canvas`, `text-ink`). |
| 5 | `JobsToolbar.tsx:54`, `RoundIconButton.tsx:34`, `HelpMenu.tsx:66` | Small **blue accent dots** (active-filter / notification). #6: icon accents are onyx/grey, never blue. | → `bg-ink` dots. |

**🟠 Review:**
- `quotes/[id]/page.tsx:123` — blue button on the quote page. Quote → invoice is money-adjacent; if it's a "Send quote"/"Pay" CTA blue may be acceptable, if it's a neutral nav it should be Onyx. Confirm intent.

> Note: ~40 other `bg-brand-500` hits are in the **public/marketing/auth/customer-quote** pages — that's the brand identity surface, out of scope (blue is the brand there).

---

## Rule #14 — Theme-aware tokens; never hardcode a colour; light + dark must both work

**⚪ Dark-mode readiness gap (the big one).** Raw Tailwind palette colours are used directly instead of semantic tokens, so they won't adapt when dark mode (WEB-144) lands. Counts across the dashboard:

| Colour family | Uses | Typical role | Recommendation |
|---|---|---|---|
| `*-red-*` | ~109 | errors, delete/danger | add a `danger`/`error` token (text + bg) |
| `*-green-*` | ~38 | success, paid, "Active" | add a `success` token |
| `*-amber-*` | ~20 | warnings (e.g. duplicate banner, "Invited") | add a `warning` token |
| `violet/rose/emerald/zinc/orange/teal` | ~21 | misc status tints (role pills, inbox source tags) | fold into status tokens |

These read fine in **light** mode today (so not urgent for launch if launching light-only), but each is a hardcoded value that the dark theme can't re-map. Suggested: define `--color-danger / success / warning / info` semantic tokens (light + dark) and replace the raw `red/green/amber` utility classes with them in one pass — pairs naturally with the WEB-144 dark-mode work.

**🟢 Acceptable hardcoded colour:**
- `app/pay/[id]/page.tsx`, `app/opengraph-image.tsx` — inline hex in **print/standalone artifacts** (payment page, OG image). #14 explicitly exempts generated documents (they stay light). OK.

---

## Rule #5 — One type scale; section labels normal-case (NOT uppercase)

- 🟠 `InvoiceBuilder.tsx:291` — `"Bill to"` is `uppercase` + `text-gray-500` (raw grey). The invoice is a **print artifact** (stays light), so uppercase may be intentional invoice styling — but `text-gray-500` should still be a token if the builder preview is in-app. Confirm.
- 🟢 No other uppercase section labels found in the dashboard.

---

## Rules spot-checked 🟢 (no violations found in this pass)

- **#7 Borderless tables** — Jobs/Customers/Projects/Team/Documents tables use the borderless, hover-highlight pattern. OK.
- **#1 One canvas** — pages render into the shared canvas via `Page`/`AppShell`; no per-page white-card-on-grey. OK.
- **#10 Dismissible menus** — row/record menus use the Radix `ContextMenu`/`Menu` primitives (outside-click + Escape + close-on-select); the AI dock is the intended non-modal exception. OK.
- **#15 Consistent gutter** — list/detail pages use the shared content wrapper. OK.

---

## Recommended fix order
1. **🔴 Blue-misuse (#1–5 above)** — small, mechanical, high-visibility. ~half a day. *(Can be a quick follow-up ticket; each is a one-line className swap to `bg-ink`/grey.)*
2. **🟠 quotes/[id] + InvoiceBuilder review** — confirm intent, fix if needed.
3. **⚪ Semantic colour tokens** — bundle with the WEB-144 dark-mode pass (don't do piecemeal).

*Generated for WEB-247. Re-run the greps in this doc to verify after fixes.*
