import type { LucideIcon } from "@/lib/icons";
import type { StatusKind, PriorityLevel } from "@/lib/status";

/**
 * Status & property display (WEB-176 → WEB-416). A status renders as a **plain
 * coloured dot + label** — no icons (the semantic icons were removed as noise).
 * The palette is deliberately narrow: **grey / orange / green** (+ red for a true
 * failure), matching the mock (docs/site-mockup/one-pager/01-home-jobs.html):
 *   grey   = neutral / new / waiting   (dot #b9b9c0, muted label)
 *   orange = in progress / on the way  (var(--amber) #d97706)
 *   green  = done / paid / satisfied   (var(--green) #16a34a)
 * **Blue is never a status colour** — it stays money-only (CLAUDE.md #2).
 */
export type { StatusKind, PriorityLevel } from "@/lib/status";

type Tone = "grey" | "orange" | "green" | "red";

const TONE: Record<Tone, { dot: string; text: string }> = {
  grey: { dot: "bg-zinc-400", text: "text-muted" },
  orange: { dot: "bg-amber-600", text: "text-amber-600" },
  green: { dot: "bg-green-600", text: "text-green-600" },
  red: { dot: "bg-red-500", text: "text-red-600" },
};

/** Derive the tone from an explicit tint colour class when present (job stages
 *  carry a per-stage tint so grey "Scheduled" is told apart from orange "On site"),
 *  else from the semantic kind. */
function toneFromTint(tint?: string): Tone | null {
  if (!tint) return null;
  if (/amber|orange|yellow/.test(tint)) return "orange";
  if (/green|emerald|teal|lime/.test(tint)) return "green";
  if (/red|rose/.test(tint)) return "red";
  if (/zinc|slate|gray|grey|neutral|stone/.test(tint)) return "grey";
  return null;
}
function toneFromKind(kind: StatusKind): Tone {
  switch (kind) {
    case "in_progress":
      return "orange";
    case "in_review":
    case "done":
      return "green";
    case "failed":
      return "red";
    default:
      return "grey"; // backlog · todo · cancelled
  }
}

/** The dot + text classes for a status — shared so non-badge surfaces (e.g. the
 *  Schedule event cards) render the exact same coloured dot. */
export function statusTone(kind: StatusKind, tint?: string): { dot: string; text: string } {
  return TONE[toneFromTint(tint) ?? toneFromKind(kind)];
}

export function StatusBadge({
  kind,
  label,
  size = "md",
  className = "",
  tint,
}: {
  kind: StatusKind;
  label: string;
  size?: "sm" | "md";
  className?: string;
  // `icon` is still accepted so `{...JOB_STATUS_META[s]}` spreads type-check, but it
  // is intentionally UNUSED — statuses are dot-only now (WEB-416). `tint` sets the tone.
  icon?: LucideIcon;
  tint?: string;
}) {
  const tone = statusTone(kind, tint);
  const dot = size === "sm" ? "h-1.5 w-1.5" : "h-[7px] w-[7px]";
  const text = size === "sm" ? "text-[11px]" : "text-[13px]";
  return (
    <span className={`inline-flex items-center gap-1.5 ${text} font-medium ${tone.text} ${className}`}>
      <span className={`${dot} shrink-0 rounded-full ${tone.dot}`} aria-hidden />
      {label}
    </span>
  );
}

/* ── Priority — a bar-style set (no-priority dashes · low · medium · high · urgent) ── */

export const PRIORITY_LABEL: Record<PriorityLevel, string> = {
  none: "No priority",
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

function PriorityBars({ level }: { level: PriorityLevel }) {
  const filled = level === "urgent" || level === "high" ? 3 : level === "medium" ? 2 : level === "low" ? 1 : 0;
  const on = level === "urgent" ? "fill-amber-500" : "fill-ink";
  const bars = [
    { x: 1.5, y: 9, h: 4 },
    { x: 5.5, y: 6, h: 7 },
    { x: 9.5, y: 3, h: 10 },
  ];
  return (
    <svg viewBox="0 0 14 14" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={b.y} width={3} height={b.h} rx={0.75} className={i < filled ? on : "fill-zinc-300"} />
      ))}
    </svg>
  );
}

export function PriorityBadge({ level, size = "md" }: { level: PriorityLevel; size?: "sm" | "md" }) {
  const text = size === "sm" ? "text-[11px]" : "text-[13px]";
  return (
    <span className={`inline-flex items-center gap-1.5 ${text} font-medium ${level === "none" ? "text-faint" : "text-ink"}`}>
      <PriorityBars level={level} />
      {PRIORITY_LABEL[level]}
    </span>
  );
}

/* ── Labels — a coloured dot + name (deterministic colour, never blue — money-only) ── */

const LABEL_DOTS = [
  "bg-rose-400",
  "bg-amber-400",
  "bg-emerald-400",
  "bg-violet-400",
  "bg-orange-400",
  "bg-teal-400",
  "bg-fuchsia-400",
  "bg-lime-500",
];

export function labelDot(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return LABEL_DOTS[h % LABEL_DOTS.length];
}

export function LabelChip({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const text = size === "sm" ? "text-[11px]" : "text-[12px]";
  return (
    <span className={`inline-flex items-center gap-1.5 ${text} text-muted`}>
      <span className={`h-2 w-2 shrink-0 rounded-full ${labelDot(name)}`} />
      {name}
    </span>
  );
}
