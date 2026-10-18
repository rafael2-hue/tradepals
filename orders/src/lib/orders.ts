import { hash, variantLine, type Catalogue } from "@/lib/catalogue";
import { matchInvoice, type InvoiceLine } from "@/lib/match";

/**
 * The product's core: a contractor's invoice is paid → the materials on it become an
 * order at the wholesaler's branch, reserved for pickup. Lines match the wholesaler's
 * codes and trade prices (src/lib/match.ts); labour is left out; anything unclear is
 * listed for the branch to confirm. This is what POST /api/v1/orders returns, and what
 * the wholesaler's trade account system receives by webhook.
 */

export type Branch = { code: string; name: string };

export type PaidInvoice = { number: string; paid_at: string; currency?: string; lines: InvoiceLine[] };

export type OrderConfirmation = {
  id: string;
  /** reserved: materials held at the branch. needs_check: nothing matched for sure yet. */
  status: "reserved" | "needs_check" | "nothing_to_order";
  wholesaler: string;
  branch: Branch;
  account: string;
  /** The contractor's invoice number, so both sides can find it. */
  reference: string;
  paid_at: string;
  collect: { method: "pickup"; ready_from: string; ready_label: string };
  lines: {
    line: number;
    description: string;
    quantity: number;
    sku: string | null;
    product: string;
    unit: string | null;
    unit_price: number | null;
    total: number | null;
    matched_by: "code" | "description";
  }[];
  to_check: { line: number; description: string; quantity: number; reason: "not_in_catalogue" | "unclear" | "size_or_colour"; suggestion: string | null }[];
  skipped: { line: number; description: string; reason: "labour" }[];
  totals: { lines: number; net: number; unpriced: number; currency: string };
};

export function routeOrder(input: {
  catalogue: Catalogue;
  wholesaler: string;
  branches: Branch[];
  branch?: string | null;
  account: string;
  invoice: PaidInvoice;
}): OrderConfirmation {
  const { catalogue, invoice } = input;
  const branch = input.branches.find((b) => b.code.toLowerCase() === (input.branch ?? "").toLowerCase()) ?? input.branches[0];
  const matches = matchInvoice(catalogue, invoice.lines);

  const lines: OrderConfirmation["lines"] = [];
  const toCheck: OrderConfirmation["to_check"] = [];
  const skipped: OrderConfirmation["skipped"] = [];
  matches.forEach((m, i) => {
    const n = i + 1;
    if (m.status === "matched") {
      const price = m.variant.price;
      lines.push({
        line: n,
        description: m.line.description,
        quantity: m.line.quantity,
        sku: m.variant.sku,
        product: variantLine(m.product, m.variant),
        unit: m.variant.unit ?? m.product.unit,
        unit_price: price,
        total: price === null ? null : round(price * m.line.quantity),
        matched_by: m.by,
      });
    } else if (m.status === "check") {
      toCheck.push({ line: n, description: m.line.description, quantity: m.line.quantity, reason: m.reason, suggestion: m.product?.name ?? null });
    } else {
      skipped.push({ line: n, description: m.line.description, reason: m.reason });
    }
  });

  const paid = new Date(invoice.paid_at);
  const ready = readyFrom(Number.isNaN(paid.getTime()) ? new Date() : paid);
  return {
    id: `ORD-${hash(`${input.wholesaler}|${input.account}|${invoice.number}|${invoice.paid_at}`).toUpperCase().slice(0, 7)}`,
    status: lines.length ? "reserved" : toCheck.length ? "needs_check" : "nothing_to_order",
    wholesaler: input.wholesaler,
    branch,
    account: input.account,
    reference: invoice.number,
    paid_at: invoice.paid_at,
    collect: { method: "pickup", ready_from: ready.at.toISOString(), ready_label: ready.label },
    lines,
    to_check: toCheck,
    skipped,
    totals: {
      lines: lines.length,
      net: round(lines.reduce((s, l) => s + (l.total ?? 0), 0)),
      unpriced: lines.filter((l) => l.total === null).length,
      currency: catalogue.currency,
    },
  };
}

const round = (n: number) => Math.round(n * 100) / 100;

// Branch hours (UK time): picking takes about 45 minutes while the counter's open
// (Mon–Fri 07:00–17:00, Sat 07:00–12:00); paid after that, it's ready at 07:30 next
// opening day. A real network sets its own hours per branch.
const LONDON = "Europe/London";

function londonParts(d: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: LONDON, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return { y: +parts.year, m: +parts.month, d: +parts.day, h: +parts.hour, min: +parts.minute, weekday: parts.weekday as string };
}

/** The instant a London wall-clock time happens. */
function fromLondon(y: number, m: number, d: number, h: number, min: number): Date {
  const guess = Date.UTC(y, m - 1, d, h, min);
  const p = londonParts(new Date(guess));
  const shown = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
  return new Date(guess - (shown - guess));
}

function readyFrom(paid: Date): { at: Date; label: string } {
  const close = (weekday: string) => (weekday === "Sun" ? 0 : weekday === "Sat" ? 12 * 60 : 17 * 60);
  const p = londonParts(paid);
  const minutes = p.h * 60 + p.min;
  const soon = new Date(Math.ceil((paid.getTime() + 45 * 60_000) / (15 * 60_000)) * 15 * 60_000);
  if (close(p.weekday) && minutes >= 7 * 60 && minutes + 45 <= close(p.weekday)) return { at: soon, label: `${time(soon)} today` };
  // Next opening day at 07:30.
  for (let i = minutes < 7 * 60 ? 0 : 1; i < 8; i++) {
    const day = londonParts(new Date(Date.UTC(p.y, p.m - 1, p.d + i, 12)));
    if (!close(day.weekday)) continue;
    const at = fromLondon(day.y, day.m, day.d, 7, 30);
    return { at, label: i === 0 ? "07:30 today" : i === 1 ? "07:30 tomorrow" : `07:30 ${day.weekday}` };
  }
  return { at: soon, label: time(soon) };
}

const time = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: LONDON, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
