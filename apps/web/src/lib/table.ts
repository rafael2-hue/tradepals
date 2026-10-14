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
/** Phones (below md): no column-header row — each row reads as a stacked item (the
 *  lead cell carries the sub-lines), so headings like "Job / Status" are just noise. */
export const T_TABLE = "w-full text-left max-md:[&>thead]:hidden";

/** Shared horizontal-scroll wrapper for a dashboard table (WEB-471). Wrap every
 *  table in this so wide tables NEVER clip off the canvas edge on tablet: columns
 *  that don't fit scroll within the canvas instead of being cut off. Pairs with the
 *  per-column responsive hiding (`hidden md:table-cell` …) + the mobile stacked
 *  sub-lines, so narrow screens show only the key columns and this rarely engages.
 *  NB: `overflow-x-auto` also clips overflow-y, so any dropdown rendered INSIDE a
 *  wrapped table must use the Menu `portal` prop to escape it (WEB-366). */
export const T_WRAP = "overflow-x-auto";

/** Header cell — 11.5px, medium, faint, tight (mock th: 4px 10px 8px). Append
 *  `text-right` and any responsive `hidden …:table-cell` per column. */
export const TH = "px-2.5 pb-2 pt-1 text-[11.5px] font-medium text-faint";

/** Body cell density — 13px, tight (mock td: 8px 10px). Append the text colour
 *  (`text-ink` / `text-muted` / `text-faint`), `text-right tabular-nums` for
 *  numbers, and any responsive modifiers. */
export const TD = "px-2.5 py-2 text-[13px] max-md:whitespace-nowrap max-md:py-3";

/** Header / body cell for the FIRST (identifier) column — same as TH/TD but with NO
 *  left padding (WEB-419). The tight leading SEL_CELL supplies the only left inset, so
 *  the star + text hug the card's left edge like the mock instead of floating behind a
 *  wide reserved checkbox gutter. */
export const TH_LEAD = "pr-2.5 pb-2 pt-1 text-[11.5px] font-medium text-faint";
/** Phones: `max-w-0 w-full` lets the lead cell take the spare width and truncate long
 *  titles, so the status column is never pushed off the edge. */
export const TD_LEAD = "pr-2.5 py-2 text-[13px] max-md:w-full max-md:max-w-0 max-md:py-3 max-md:text-[15px] max-lg:pl-1";

/** Narrow leading (checkbox) / trailing (⋯) cell — matches the row height. */
/** Phones: hidden — tapping the row opens the record, where every action lives; the
 *  ⋯ column only crowds the status off the edge. */
export const ICON_CELL = "px-2 py-2 max-md:hidden";

/** Leading multi-select cell (WEB-419) — collapsed to just the small checkbox's width
 *  with a hair of left inset, so the first data column hugs the card's left edge like
 *  the mock (the checkbox reveals in that tight space on hover — no wide reserved
 *  gutter). Pairs with a small `h-2.5 w-2.5` checkbox, vertically centred in the row. */
/** Phones/tablets: hidden — select-on-hover has no hover on touch, and the gutter it
 *  reserves only pushes every row in — until something is selected (`selCell`). */
export const SEL_CELL = "w-4 pl-1 pr-0 py-2 align-middle max-lg:hidden";

/** The select cell for a list that may be selecting (founder, 14 Oct 2026): on phones and
 *  tablets a row's menu (long-press) has Select, and once anything is selected the
 *  checkboxes show on every row so taps can add and remove more. */
export function selCell(selecting: boolean): string {
  return selecting ? "w-4 pl-1 pr-0 py-2 align-middle max-lg:pr-1" : SEL_CELL;
}

/** Whether a tap on a row should select it rather than open it: while something is
 *  selected, on phones and tablets — where there's no hover and the box is small. */
export function tapSelects(selecting: boolean): boolean {
  return selecting && typeof window !== "undefined" && window.matchMedia("(max-width: 1023.98px)").matches;
}

/** The bar over a list while rows are selected. It stays at the top as the list scrolls,
 *  so a row picked far down still shows it. */
export const BULK_BAR =
  "sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-canvas px-4 py-2.5";

/** The multi-select checkbox itself — small + understated (mock has no heavy control),
 *  onyx accent (never blue — money-only, rule #2). Use `checkboxClass()` to add the
 *  hover-reveal opacity logic rather than hand-writing it per table. */
export const CHECKBOX = "h-2.5 w-2.5 cursor-pointer accent-ink align-middle max-lg:h-4 max-lg:w-4";

/** Multi-select checkbox className with the mock's hover-reveal (WEB-419): invisible by
 *  default, fades in on row/header hover (`group-hover`), and stays solid while `visible`
 *  (a row is selected, or — for the header — any row is selected). The header/row `<tr>`
 *  must carry `group` for the hover reveal to key off it. */
export function checkboxClass(visible: boolean): string {
  return `${CHECKBOX} transition-opacity ${visible ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`;
}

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
