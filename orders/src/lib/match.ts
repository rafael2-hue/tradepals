import type { Catalogue, Product, Variant } from "@/lib/catalogue";

/**
 * A contractor's invoice line → the wholesaler's product and variant. The invoice says
 * "2.5mm T&E cable 100m" or "MCB 32A type B"; the catalogue says "Twin and earth cable
 * 6242Y, 2.5mm²" and "MCB Type B, 32A". A line carrying the wholesaler's code matches on
 * the code. Otherwise it matches the product whose name it covers best (rare words count
 * for more), then the variant whose sizes and colours it names. Labour and other
 * non-stock lines are left out; anything that can't be matched with confidence goes to
 * the branch to check, never silently guessed.
 */

export type InvoiceLine = { description: string; quantity: number; sku?: string | null };

export type LineMatch =
  | { status: "matched"; line: InvoiceLine; product: Product; variant: Variant; by: "code" | "description" }
  | { status: "check"; line: InvoiceLine; reason: "not_in_catalogue" | "unclear" | "size_or_colour"; product: Product | null }
  | { status: "skipped"; line: InvoiceLine; reason: "labour" };

const STOP = new Set(["and", "with", "the", "of", "for", "in", "to", "per", "x", "inc", "incl", "ex", "or"]);

// Trade shorthand and the ways sizes get written, so both sides read the same.
const REWRITES: [RegExp, string][] = [
  [/²/g, ""],
  [/(\d)\s*mm(?:2|\s*sq)(?![\w.])/g, "$1mm"],
  [/(\d)\s*sq\.?\s*mm\b/g, "$1mm"],
  [/\bt\s*(?:&|\+|\/|and)\s*e\b/g, "twin and earth"],
  [/\btrvs?\b/g, "thermostatic radiator valve"],
  [/\bk2\b/g, "double panel convector"],
  [/\bk1\b/g, "single panel convector"],
  [/\brads?\b/g, "radiator"],
  [/\bdbl\b/g, "double"],
  [/\bsgl\b/g, "single"],
  [/\bskts?\b/g, "socket"],
  [/\bcomp\b/g, "compression"],
  [/\bmr\b/g, "moisture resistant"],
  [/\bply\b/g, "plywood"],
  [/[‐-―-]/g, " "],
  [/(\d)\s*(?:metres?|meters?|mtrs?)\b/g, "$1m"],
  [/(\d)\s*(?:litres?|liters?|ltrs?)\b/g, "$1l"],
  [/(\d)\s*amps?\b/g, "$1a"],
  [/(\d)\s*x\s*(?=\d)/g, "$1x"],
  [/(\d)\s+(mm|cm|m|kg|g|ml|l|ma|a|w|kw|v|in|way|gang|core)\b/g, "$1$2"],
];
const UNIT = /^(.*\d)(mm|cm|m|kg|g|ml|l|ma|a|w|kw|v|in)$/;

function tokens(text: string): string[] {
  let s = text.toLowerCase();
  for (const [re, to] of REWRITES) s = s.replace(re, to);
  return s
    .split(/[^a-z0-9./]+/)
    .map((t) => t.replace(/^[./]+|[./]+$/g, ""))
    .filter((t) => t && !STOP.has(t) && (t.length > 1 || /\d/.test(t)))
    .map((t) => (/^[a-z]{3,}[^s]s$/.test(t) ? t.slice(0, -1) : t)); // "sockets" reads as "socket"
}

/** The words of a name that say what it is, not its size ("6242y" and "13a" are sizes). */
const isWord = (t: string) => /^[a-z]/.test(t);

/** A line's tokens, plus each size without its unit ("600x1000mm" also as "600x1000"). */
function lineTokens(text: string): Set<string> {
  const out = new Set<string>();
  for (const t of tokens(text)) {
    out.add(t);
    const m = UNIT.exec(t);
    if (m) out.add(m[1]);
  }
  return out;
}

/** How much of an option value the line names: "Warm white 3000K" in "downlight warm white" → 2/3. */
function valueScore(value: string, line: Set<string>): number {
  const ts = tokens(value);
  if (!ts.length) return 0;
  return ts.filter((t) => line.has(t) || (UNIT.test(t) && line.has(UNIT.exec(t)![1]))).length / ts.length;
}

const LABOUR =
  /\b(labou?r|hours?|hrs?|day ?rate|days?|call ?out|testing|inspection|certificat\w*|installation|first fix|second fix|disposal|skip hire|waste removal|travel|mileage|parking|deposit|making good|survey|registration)\b/i;

type Prepared = { product: Product; words: string[]; specs: Set<string>; vocab: Set<string> };

export type Matcher = (line: InvoiceLine) => LineMatch;

/** Index a catalogue once; match any number of lines against it. */
export function matcher(catalogue: Catalogue): Matcher {
  const items: Prepared[] = catalogue.products.map((p) => {
    const name = tokens(p.name);
    const vocab = new Set(
      [p.name, p.brand, p.category, p.subcategory, ...p.attributes.map((a) => a.value), ...p.options.flatMap((o) => o.values)]
        .filter((s): s is string => !!s)
        .flatMap(tokens)
        .filter(isWord),
    );
    return { product: p, words: [...new Set(name.filter(isWord))], specs: new Set(name.filter((t) => !isWord(t))), vocab };
  });
  // "osb" on an invoice is the catalogue's "osb3".
  const named = (w: string, ts: Set<string>) => ts.has(w) || ts.has(w.replace(/^([a-z]{2,})\d+$/, "$1"));
  const df = new Map<string, number>();
  for (const it of items) for (const w of it.words) df.set(w, (df.get(w) ?? 0) + 1);
  const n = Math.max(1, items.length);
  const idf = (w: string) => Math.log(1 + n / (df.get(w) ?? 0.5));
  const known = new Set(items.flatMap((it) => [...it.vocab]));
  const knownStems = new Set([...known].map((w) => w.replace(/^([a-z]{2,})\d+$/, "$1")));
  const bySku = new Map<string, { product: Product; variant: Variant }>();
  for (const p of catalogue.products) for (const v of p.variants) if (v.sku) bySku.set(v.sku.toLowerCase(), { product: p, variant: v });

  return (line) => {
    // The wholesaler's own code, given or written in the line, settles it.
    const codes = [line.sku, ...line.description.split(/[\s,;()[\]]+/)].filter((c): c is string => !!c).map((c) => c.toLowerCase());
    for (const c of codes) {
      const hit = bySku.get(c);
      if (hit) return { status: "matched", line, ...hit, by: "code" };
    }

    const ts = lineTokens(line.description);
    const words = [...ts].filter((t) => isWord(t) && (known.has(t) || knownStems.has(t)));
    // Words the catalogue doesn't know ("smoke alarm") count against a match, lightly.
    const unknown = [...ts].filter((t) => isWord(t) && !words.includes(t)).length;
    const wordWeight = words.reduce((s, w) => s + idf(w), 0) + unknown;
    const scored = items
      .map((it) => {
        const total = it.words.reduce((s, w) => s + idf(w), 0);
        const covered = it.words.filter((w) => named(w, ts)).reduce((s, w) => s + idf(w), 0);
        const coverage = total ? covered / total : 0;
        const explained = wordWeight ? words.filter((w) => it.vocab.has(w) || it.words.some((x) => x !== w && named(x, new Set([w])))).reduce((s, w) => s + idf(w), 0) / wordWeight : 0;
        const specs = [...it.specs].filter((s) => ts.has(s)).length;
        return { it, coverage, score: 0.6 * coverage + 0.4 * explained + Math.min(0.2, 0.1 * specs) };
      })
      .sort((a, b) => b.score - a.score);

    const best = scored[0];
    if (!best || best.score < 0.6 || best.coverage < 0.3) {
      if (LABOUR.test(line.description)) return { status: "skipped", line, reason: "labour" };
      return { status: "check", line, reason: best && best.score >= 0.4 ? "unclear" : "not_in_catalogue", product: best && best.score >= 0.4 ? best.it.product : null };
    }
    // Two products that fit about as well: the branch decides, not a guess.
    const second = scored[1];
    if (second && best.score - second.score < 0.05) return { status: "check", line, reason: "unclear", product: best.it.product };

    const variant = pickVariant(best.it.product, ts);
    if (!variant) return { status: "check", line, reason: "size_or_colour", product: best.it.product };
    return { status: "matched", line, product: best.it.product, variant, by: "description" };
  };
}

/** The variant whose option values the line names; the unit settles what the options leave open. */
function pickVariant(p: Product, line: Set<string>): Variant | null {
  if (p.variants.length === 1) return p.variants[0];
  const choice: Record<string, string> = {};
  for (const o of p.options) {
    let best: string | null = null;
    let top = 0;
    let tie = false;
    for (const v of o.values) {
      const s = valueScore(v, line);
      if (s > top) [best, top, tie] = [v, s, false];
      else if (s === top && s > 0) tie = true;
    }
    if (best && top >= 0.5 && !tie) choice[o.name] = best;
  }
  const fits = p.variants.filter((v) => Object.entries(choice).every(([name, value]) => v.options[name] === value));
  if (fits.length === 1) return fits[0];
  const byUnit = fits.filter((v) => v.unit && valueScore(v.unit, line) === 1);
  return byUnit.length === 1 ? byUnit[0] : null;
}

export function matchInvoice(catalogue: Catalogue, lines: InvoiceLine[]): LineMatch[] {
  const match = matcher(catalogue);
  return lines.map(match);
}
