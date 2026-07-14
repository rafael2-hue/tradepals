/**
 * Shared table density tokens (WEB-416) — ONE source of truth so every dashboard
 * table (Jobs · Customers · Projects · Certificates · Invoices · Quotes) matches
 * the mock's density EXACTLY.
 *
 * Reference mock: docs/site-mockup/one-pager/01-home-jobs.html (+ 02-schedule /
 * 03-customers). The mock's table rules, mapped to our tokens:
 *   table { width:100%; }                          → T_TABLE
 *   th { font-size:11.5px; font-weight:550;        → TH
 *        color:var(--faint); padding:4px 10px 8px }
 *   td { padding:8px 10px; font-size:13px }         → TD (append the text colour)
 *   tr.hover td { background:var(--hover) }          → ROW + ROW_HOVER
 *   tr td:first/last-child { border-radius:8px }     → ROW (rounds the row ends)
 *
 * Borderless (CLAUDE.md #7): rows separate by the rounded neutral hover/selected
 * highlight + tight spacing — never row-divider lines. The selected highlight is a
 * THIN cleanly-rounded NEUTRAL grey (never blue — blue is money-only, rule #2).
 * TD carries only the density (padding + size); each cell appends its own text
 * colour / alignment so column intent stays local.
 */

/** <table> — full width, left aligned. */
export const T_TABLE = "w-full text-left";

/** Header cell — 11.5px, medium, faint, tight (mock th: 4px 10px 8px). Append
 *  `text-right` and any responsive `hidden …:table-cell` per column. */
export const TH = "px-2.5 pb-2 pt-1 text-[11.5px] font-medium text-faint";

/** Body cell density — 13px, tight (mock td: 8px 10px). Append the text colour
 *  (`text-ink` / `text-muted` / `text-faint`), `text-right tabular-nums` for
 *  numbers, and any responsive modifiers. */
export const TD = "px-2.5 py-2 text-[13px]";

/** Narrow leading (checkbox) / trailing (⋯) cell — matches the row height. */
export const ICON_CELL = "px-2 py-2";

/** Leading multi-select cell (WEB-418) — a tight, left-hugging column so the first
 *  data column sits close to the card's left edge like the mock (no wide reserved
 *  gutter). Pairs with a small `h-3 w-3` checkbox, vertically centred in the row. */
export const SEL_CELL = "w-6 pl-1 pr-1 py-2 align-middle";

/** The multi-select checkbox itself — small + understated (mock has no heavy control),
 *  onyx accent (never blue — money-only, rule #2). Append the opacity/hover logic. */
export const CHECKBOX = "h-3 w-3 cursor-pointer accent-ink align-middle";

/** Row base — pointer + the rounded row ends (the highlight is cleanly rounded). */
export const ROW =
  "group cursor-pointer transition-colors [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg";
/** Hover highlight for an unselected row (mock var(--hover)). */
export const ROW_HOVER = "hover:bg-canvas";
/** Selected row — a thin, cleanly-rounded NEUTRAL highlight (never blue). */
export const ROW_SELECTED = "bg-line/60";

/** Compose the row className: hover when not selected, the neutral highlight when
 *  selected (so hover never washes a selected row back out). */
export function rowClass(selected = false): string {
  return `${ROW} ${selected ? ROW_SELECTED : ROW_HOVER}`;
}
