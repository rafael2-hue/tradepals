/**
 * One shared type scale (WEB-101 / CLAUDE.md design principle 5). Define it ONCE
 * here and use these tokens everywhere — never set ad-hoc font sizes per
 * component. Restrained and even, like Linear: siblings share one size; section
 * labels are a smaller muted caps; only the page heading is larger.
 */
export const TYPE = {
  /** Company / workspace name — the top-left profile trigger (slim, not bold). */
  trigger: "text-[13px] font-medium",
  /** Every dropdown / menu item — one size, medium. */
  item: "text-[13px] font-medium",
  /** Sidebar nav items — a touch larger than menu items so the primary nav reads
   *  clearly (WEB-181, ~5% up from `item`). Sidebar nav only, not dropdowns. */
  navItem: "text-[14px] font-medium",
  /** Sidebar nav section headers (e.g. "Workspace") — proportionate to navItem
   *  (WEB-181, ~5% up from `sectionLabel`). */
  navSection: "text-[12.6px] font-medium",
  /** Section group labels — smaller, muted, normal case (WEB-121). */
  sectionLabel: "text-[12px] font-medium",
  /** The one larger size — a page heading inside the canvas. */
  pageTitle: "text-[22px] font-semibold tracking-[-0.01em]",
} as const;
