/**
 * Minimal RFC-5545 RRULE helpers (WEB-208) — client-safe, no external dependency
 * (no RRULE lib is present in this repo, so we keep the rule small and explicit).
 *
 * Supported: FREQ = DAILY | WEEKLY | MONTHLY, INTERVAL (every-N covers "custom"),
 * BYDAY (weekly), and an end of never / COUNT=N / UNTIL=date. That's the exact
 * surface the Repeat control exposes; anything richer is out of scope for v1.
 *
 * `expandOccurrences` is the ready-to-use generator for the visible window — it is
 * intentionally NOT yet wired into the jobs list / schedule (occurrence generation
 * is deferred, see the ticket), but it's here so that work is a small follow-up.
 */

export type Freq = "DAILY" | "WEEKLY" | "MONTHLY";
export type Weekday = "MO" | "TU" | "WE" | "TH" | "FR" | "SA" | "SU";

export type RecurEnd =
  | { kind: "never" }
  | { kind: "count"; count: number }
  | { kind: "until"; until: string }; // YYYY-MM-DD

export type Recurrence = {
  freq: Freq;
  interval: number; // >= 1
  byday: Weekday[]; // weekly only
  end: RecurEnd;
};

export const WEEKDAYS: { code: Weekday; short: string; dow: number }[] = [
  { code: "MO", short: "Mon", dow: 1 },
  { code: "TU", short: "Tue", dow: 2 },
  { code: "WE", short: "Wed", dow: 3 },
  { code: "TH", short: "Thu", dow: 4 },
  { code: "FR", short: "Fri", dow: 5 },
  { code: "SA", short: "Sat", dow: 6 },
  { code: "SU", short: "Sun", dow: 0 },
];
const DOW: Record<Weekday, number> = Object.fromEntries(WEEKDAYS.map((w) => [w.code, w.dow])) as Record<Weekday, number>;

export const DEFAULT_RECURRENCE: Recurrence = { freq: "WEEKLY", interval: 1, byday: [], end: { kind: "never" } };

const FREQS: Freq[] = ["DAILY", "WEEKLY", "MONTHLY"];
const isWeekday = (v: string): v is Weekday => WEEKDAYS.some((w) => w.code === v);

/** Recurrence → RRULE string (e.g. "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=10"). */
export function formatRRule(r: Recurrence): string {
  const parts = [`FREQ=${r.freq}`];
  if (r.interval > 1) parts.push(`INTERVAL=${r.interval}`);
  if (r.freq === "WEEKLY" && r.byday.length) parts.push(`BYDAY=${r.byday.join(",")}`);
  if (r.end.kind === "count") parts.push(`COUNT=${Math.max(1, r.end.count)}`);
  else if (r.end.kind === "until") parts.push(`UNTIL=${r.end.until.replace(/-/g, "")}`);
  return parts.join(";");
}

/** RRULE string → Recurrence (null when absent / unparseable). Tolerant of casing. */
export function parseRRule(s: string | null | undefined): Recurrence | null {
  if (!s || !s.trim()) return null;
  const kv = new Map<string, string>();
  for (const seg of s.trim().replace(/^RRULE:/i, "").split(";")) {
    const [k, v] = seg.split("=");
    if (k && v != null) kv.set(k.trim().toUpperCase(), v.trim());
  }
  const freqRaw = (kv.get("FREQ") ?? "").toUpperCase() as Freq;
  const freq: Freq = FREQS.includes(freqRaw) ? freqRaw : "WEEKLY";
  const interval = Math.max(1, Number(kv.get("INTERVAL") ?? "1") || 1);
  const byday = (kv.get("BYDAY") ?? "")
    .split(",")
    .map((d) => d.trim().toUpperCase())
    .filter(isWeekday);
  let end: RecurEnd = { kind: "never" };
  if (kv.has("COUNT")) end = { kind: "count", count: Math.max(1, Number(kv.get("COUNT")) || 1) };
  else if (kv.has("UNTIL")) {
    const u = kv.get("UNTIL")!.slice(0, 8);
    if (u.length === 8) end = { kind: "until", until: `${u.slice(0, 4)}-${u.slice(4, 6)}-${u.slice(6, 8)}` };
  }
  return { freq, interval, byday: freq === "WEEKLY" ? byday : [], end };
}

function fmtUntil(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** Human summary for a rule, e.g. "Every 2 weeks on Mon, Wed · until 1 Aug 2026". */
export function summarizeRRule(s: string | null | undefined): string {
  const r = parseRRule(s);
  if (!r) return "Doesn't repeat";
  const unit = r.freq === "DAILY" ? "day" : r.freq === "WEEKLY" ? "week" : "month";
  let base = r.interval === 1 ? `Every ${unit}` : `Every ${r.interval} ${unit}s`;
  if (r.freq === "WEEKLY" && r.byday.length) {
    const days = r.byday
      .map((d) => WEEKDAYS.find((w) => w.code === d)?.short)
      .filter(Boolean)
      .join(", ");
    base += ` on ${days}`;
  }
  if (r.end.kind === "count") base += ` · ${r.end.count} times`;
  else if (r.end.kind === "until") base += ` · until ${fmtUntil(r.end.until)}`;
  return base;
}

// ── Occurrence generation (ready for the jobs list / schedule; not yet wired) ──

const startOfDay = (d: Date): Date => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const addDays = (d: Date, n: number): Date => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const addMonths = (d: Date, n: number): Date => {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
};
const startOfWeekMon = (d: Date): Date => {
  const x = startOfDay(d);
  return addDays(x, -((x.getDay() + 6) % 7));
};

/**
 * Occurrence dates for a rule within [windowStart, windowEnd], anchored at
 * `dtstart`. Respects INTERVAL, BYDAY (weekly), COUNT and UNTIL. Capped so a
 * malformed/never-ending rule can't loop. Returns [] when there's no rule/anchor.
 */
export function expandOccurrences(
  rule: string | null | undefined,
  dtstart: Date | null | undefined,
  windowStart: Date,
  windowEnd: Date,
  cap = 750,
): Date[] {
  const r = parseRRule(rule);
  if (!r || !dtstart) return [];
  const out: Date[] = [];
  const anchor = startOfDay(dtstart);
  const untilMs = r.end.kind === "until" ? startOfDay(new Date(`${r.end.until}T00:00:00`)).getTime() : Infinity;
  const maxCount = r.end.kind === "count" ? r.end.count : Infinity;
  const winStart = windowStart.getTime();
  const winEnd = windowEnd.getTime();
  let produced = 0;
  let iter = 0;

  if (r.freq === "WEEKLY" && r.byday.length) {
    const wanted = new Set(r.byday.map((w) => DOW[w]));
    const anchorWeek = startOfWeekMon(anchor);
    let week = anchorWeek;
    while (iter++ < cap && produced < maxCount) {
      const weeksSince = Math.round((week.getTime() - anchorWeek.getTime()) / (7 * 86400000));
      if (weeksSince % r.interval === 0) {
        for (let i = 0; i < 7; i++) {
          const day = addDays(week, i);
          if (day.getTime() < anchor.getTime() || !wanted.has(day.getDay())) continue;
          if (day.getTime() > untilMs) return out;
          if (produced >= maxCount) return out;
          produced++;
          if (day.getTime() >= winStart && day.getTime() <= winEnd) out.push(day);
        }
      }
      week = addDays(week, 7);
      if (week.getTime() > winEnd || week.getTime() > untilMs) break;
    }
    return out;
  }

  let cur = anchor;
  while (iter++ < cap && produced < maxCount) {
    const t = cur.getTime();
    if (t > untilMs || t > winEnd) break;
    produced++;
    if (t >= winStart) out.push(new Date(cur));
    cur = r.freq === "DAILY" ? addDays(cur, r.interval) : r.freq === "WEEKLY" ? addDays(cur, 7 * r.interval) : addMonths(cur, r.interval);
  }
  return out;
}
