import type { SVGProps } from "react";

/**
 * Shared stroke props for the illustration system (WEB-314).
 * One weight (1.5), round caps/joins, non-scaling so the line stays hairline
 * at any rendered size. Colours are the semantic tokens — never a hex — so
 * every illustration inverts with the theme. See docs/illustration-system.md.
 */
const base = {
  fill: "none",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  vectorEffect: "non-scaling-stroke",
} satisfies SVGProps<SVGElement>;

/** Primary line — object outlines, main wires. */
export const INK = { ...base, stroke: "var(--color-ink)" } as const;

/** Secondary line — inner detail, document text-lines. */
export const MUTED = { ...base, stroke: "var(--color-muted)" } as const;

/** Tertiary line — dimension ticks, small flourishes. */
export const FAINT = { ...base, stroke: "var(--color-faint)" } as const;

/** In-art construction hairlines (screens, inner frames, table cells). */
export const LINE = { ...base, stroke: "var(--color-line)" } as const;

/** Dashed construction / dimension lines. */
export const DASH = { ...FAINT, strokeDasharray: "4 4" } as const;

/** Money — ONLY inside the get-paid illustration (QuoteToPaid). */
export const MONEY = { ...base, stroke: "var(--color-brand-500)" } as const;

/** A face that must mask the backdrop: paper fill under an ink outline. */
export const KNOCKOUT = { ...INK, fill: "var(--color-paper)" } as const;

/** Solid terminal / junction dot (≤3px radius). */
export const DOT = { fill: "var(--color-ink)", stroke: "none" } as const;

/** Blue terminal dot — QuoteToPaid only. */
export const DOT_MONEY = { fill: "var(--color-brand-500)", stroke: "none" } as const;
