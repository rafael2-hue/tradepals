/**
 * Branch orders (founder, 14 Oct 2026) — an electrician orders a job's parts for
 * collection at their wholesaler branch, and the branch works the order on its board.
 * The tables and the board's two functions are in the mobile repo's migration
 * `20261014120000_branch_orders.sql`. This module is pure (no server imports) so the
 * order sheet, the board and the server actions all share it.
 */

export type OrderItem = { name: string; qty: number };

export type OrderStatus = "sent" | "seen" | "ready" | "missing" | "collected" | "cancelled";

/** How each status reads, to the electrician and at the counter. */
export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: "wait" | "good" | "warn" | "done" }> = {
  sent: { label: "Sent", tone: "wait" },
  seen: { label: "Being picked", tone: "wait" },
  ready: { label: "Ready to collect", tone: "good" },
  missing: { label: "Part missing", tone: "warn" },
  collected: { label: "Collected", tone: "done" },
  cancelled: { label: "Cancelled", tone: "done" },
};

/** An order the branch hasn't acknowledged in this long can be nudged. */
export const NUDGE_AFTER_MS = 15 * 60 * 1000;

export const MAX_ITEMS = 60;

/** Trimmed, sensible lines only: a name, a positive quantity (2 places), at most 60. */
export function cleanItems(raw: unknown): OrderItem[] {
  if (!Array.isArray(raw)) return [];
  const out: OrderItem[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const name = typeof o.name === "string" ? o.name.replace(/\s+/g, " ").trim().slice(0, 120) : "";
    const n = typeof o.qty === "number" ? o.qty : typeof o.quantity === "number" ? o.quantity : Number(o.qty ?? o.quantity);
    const qty = Number.isFinite(n) && n > 0 ? Math.min(Math.round(n * 100) / 100, 100000) : 1;
    if (name) out.push({ name, qty });
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}

/** A job's parts, from its quote's materials (the official quote first, then the estimate). */
export function partsFromQuotes(
  ...quotes: ({ materials?: unknown } | null | undefined)[]
): OrderItem[] {
  for (const q of quotes) {
    const items = cleanItems(q?.materials);
    if (items.length) return items;
  }
  return [];
}

/** "50 × 2.5mm² twin and earth" — quantities without needless decimals. */
export function itemLine(i: OrderItem): string {
  return `${Number.isInteger(i.qty) ? i.qty : i.qty.toFixed(2).replace(/0+$/, "")} × ${i.name}`;
}

const LONDON = "Europe/London";
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");

/** A date's London calendar day and clock, as numbers. Built by hand rather than with
 *  toLocaleString, whose punctuation differs between Node and browsers ("Fri 16 Oct" vs
 *  "Fri, 16 Oct") and would make the server's page disagree with the browser's. */
function london(d: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: LONDON,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour") % 24, min: get("minute") };
}

/** YYYY-MM-DD in London for a date. */
function londonDay(d: Date): string {
  const l = london(d);
  return `${l.y}-${pad(l.m)}-${pad(l.d)}`;
}

/** "Today 09:30", "Tomorrow 07:00", "Thu 16 Oct, 09:30" — or "As soon as possible". */
export function collectLabel(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return "As soon as possible";
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "As soon as possible";
  const l = london(d);
  const day = `${l.y}-${pad(l.m)}-${pad(l.d)}`;
  const time = `${pad(l.h)}:${pad(l.min)}`;
  const t = london(now);
  if (day === `${t.y}-${pad(t.m)}-${pad(t.d)}`) return `Today ${time}`;
  const next = new Date(Date.UTC(t.y, t.m - 1, t.d + 1));
  if (day === `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`) return `Tomorrow ${time}`;
  const weekday = WEEKDAYS[new Date(Date.UTC(l.y, l.m - 1, l.d)).getUTCDay()];
  return `${weekday} ${l.d} ${MONTHS[l.m - 1]}, ${time}`;
}

/** "3 min ago" / "1 h ago" / "Yesterday" — for the board and the job page. */
export function agoLabel(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return "";
  const ms = now.getTime() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 60_000) return "Just now";
  const min = Math.round(ms / 60_000);
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  return londonDay(new Date(iso)) === londonDay(new Date(now.getTime() - 24 * 3600 * 1000)) ? "Yesterday" : `${Math.round(h / 24)} days ago`;
}

/** Whether a sent order has waited long enough, unacknowledged, to nudge the branch. */
export function canNudge(o: { status: string; created_at: string; nudged_at: string | null }, now = Date.now()): boolean {
  if (o.status !== "sent") return false;
  const last = Math.max(Date.parse(o.created_at) || 0, o.nudged_at ? Date.parse(o.nudged_at) || 0 : 0);
  return now - last >= NUDGE_AFTER_MS;
}
