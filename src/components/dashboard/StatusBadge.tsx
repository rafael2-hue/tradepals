import { Circle, CircleDashed, CircleHalf, CheckCircle, XCircle, type LucideIcon } from "@/lib/icons";
import type { StatusKind, PriorityLevel } from "@/lib/status";

/**
 * Status & property display (WEB-176). Statuses render as a small **semantic
 * coloured icon + plain text** — the tinted-pill chips are retired. Status/property
 * icons MAY be coloured (the colour carries meaning); nav/UI icons stay neutral.
 * **Blue stays money-only** — done/paid use green or onyx, never blue.
 *
 * Vocabulary (Linear's meaning, our style): backlog dotted-grey · todo empty-grey ·
 * in-progress half-amber · in-review half-green · done/paid green filled-check ·
 * cancelled grey × · failed red ×.
 */
export type { StatusKind, PriorityLevel } from "@/lib/status";

const KIND: Record<StatusKind, { Icon: LucideIcon; tint: string; weight?: string }> = {
  backlog: { Icon: CircleDashed, tint: "text-zinc-400" },
  todo: { Icon: Circle, tint: "text-zinc-400" },
  in_progress: { Icon: CircleHalf, tint: "text-amber-500", weight: "fill" },
  in_review: { Icon: CircleHalf, tint: "text-green-600", weight: "fill" },
  done: { Icon: CheckCircle, tint: "text-green-600", weight: "fill" },
  cancelled: { Icon: XCircle, tint: "text-zinc-400" },
  failed: { Icon: XCircle, tint: "text-red-600" },
};

export function StatusIcon({ kind, className = "" }: { kind: StatusKind; className?: string }) {
  const m = KIND[kind];
  return <m.Icon className={`${className || "h-4 w-4"} shrink-0 ${m.tint}`} {...(m.weight ? { weight: m.weight } : {})} />;
}

export function StatusBadge({
  kind,
  label,
  size = "md",
  className = "",
  icon: Icon,
  tint,
}: {
  kind: StatusKind;
  label: string;
  size?: "sm" | "md";
  className?: string;
  // Optional explicit icon (WEB-188 job stages) — distinct semantic icons beyond the
  // 7 kinds; falls back to the kind icon when omitted.
  icon?: LucideIcon;
  tint?: string;
}) {
  const dim = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";
  const text = size === "sm" ? "text-[11px]" : "text-[13px]";
  return (
    <span className={`inline-flex items-center gap-1.5 ${text} font-medium text-ink ${className}`}>
      {Icon ? <Icon className={`${dim} shrink-0 ${tint ?? "text-zinc-400"}`} /> : <StatusIcon kind={kind} className={dim} />}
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
