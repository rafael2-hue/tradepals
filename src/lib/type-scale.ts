/**
 * One shared type scale (WEB-101 / CLAUDE.md design principle 5). Define it ONCE
 * here and use these tokens everywhere — never set ad-hoc font sizes per
 * component. Restrained and even, like Linear: siblings share one size; section
 * labels are a smaller muted caps; only the page heading is larger.
 */
export const TYPE = {
  /** Company / workspace name — the top-left profile trigger (slim, not bold). */
  trigger: "text-[13px] font-medium",
  /** Every nav item + dropdown menu item — one size, medium. */
  item: "text-[13px] font-medium",
  /** Section group labels (WORKSPACE etc.) — smaller, muted, uppercase. */
  sectionLabel: "text-[11px] font-medium uppercase tracking-wide",
  /** The one larger size — a page heading inside the canvas. */
  pageTitle: "text-[22px] font-semibold tracking-[-0.01em]",
} as const;
