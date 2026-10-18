/** The three button styles and the shared field (TradePals' rules, kept). */
const BASE =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md px-3.5 text-[13px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-50";

export const BUTTON = {
  primary: `${BASE} bg-primary text-white hover:bg-primary-hover`,
  utility: `${BASE} text-ink hover:bg-ink/5`,
  quiet: `${BASE} h-8 px-2.5 text-muted hover:bg-ink/5 hover:text-ink`,
} as const;

export const FIELD =
  "h-10 w-full rounded-md border border-line bg-canvas px-3 text-[14px] text-ink outline-none transition-colors placeholder:text-faint focus:border-ink/40 focus:bg-paper";
