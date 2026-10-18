/**
 * A distributor's catalogue, however it arrived (a spreadsheet, a PDF price list, a
 * paste): products in a category (and maybe a subcategory), each sold in one or more
 * variants (size, colour, pack…) with its own code and price. Customers tap through it;
 * an order line is a variant and a quantity.
 */

export type Catalogue = {
  /** ISO 4217, e.g. "GBP". */
  currency: string;
  products: Product[];
};

export type Product = {
  id: string;
  name: string;
  brand: string | null;
  description: string | null;
  category: string;
  subcategory: string | null;
  /** What one quantity buys, when every variant shares it ("each", "box of 100"). */
  unit: string | null;
  /** The choices that pick a variant, in the order to ask them ("Size", "Colour"). */
  options: { name: string; values: string[] }[];
  /** What every variant shares ("Colour: Grey"): shown, but not a choice. */
  attributes: { name: string; value: string }[];
  variants: Variant[];
};

export type Variant = {
  id: string;
  sku: string | null;
  /** The customer's unit price, or null when the list gave none. */
  price: number | null;
  unit: string | null;
  /** Option name → value, e.g. { Size: "2.5mm²", Length: "100m" }. */
  options: Record<string, string>;
};

/** A product as an importer reads it, before ids and merging. */
export type RawProduct = {
  name: string;
  brand: string | null;
  description: string | null;
  category: string;
  subcategory: string | null;
  unit: string | null;
  variants: { sku: string | null; price: number | null; unit: string | null; options: { name: string; value: string }[] }[];
};

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const key = (s: string | null | undefined) => clean(s).toLowerCase();
const collator = new Intl.Collator("en-GB", { numeric: true, sensitivity: "base" });

// Sizes in different units of one kind ("500ml", "1L", "5L") compare by amount.
const UNITS: Record<string, [kind: string, factor: number]> = {
  ml: ["volume", 1], cl: ["volume", 10], l: ["volume", 1000], ltr: ["volume", 1000], litre: ["volume", 1000], litres: ["volume", 1000],
  g: ["weight", 1], kg: ["weight", 1000],
  mm: ["length", 1], cm: ["length", 10], m: ["length", 1000],
};
function amount(value: string): [kind: string, amount: number] | null {
  const m = /^(\d+(?:\.\d+)?)\s*([a-z]+)$/i.exec(value.trim());
  const unit = m && UNITS[m[2].toLowerCase()];
  return unit ? [unit[0], Number(m[1]) * unit[1]] : null;
}
const LETTER_SIZES: Record<string, number> = {
  xxs: 0, xs: 1, s: 2, small: 2, m: 3, medium: 3, l: 4, large: 4, xl: 5, "extra large": 5, xxl: 6, "2xl": 6, xxxl: 7, "3xl": 7, "4xl": 8, "5xl": 9,
};
/** A number per value when every value is a letter size (S, M, XL), or an amount in units of one kind. */
function sizeKeys(values: string[]): number[] | null {
  const letters = values.map((v) => LETTER_SIZES[v.trim().toLowerCase()]);
  if (letters.every((n) => n !== undefined)) return letters;
  const amounts = values.map(amount);
  const kind = amounts[0]?.[0];
  return kind && amounts.every((a) => a?.[0] === kind) ? amounts.map((a) => a![1]) : null;
}
/** Option values in the order people count: 2.5 before 10, 500ml before 1L, S before XL. */
function sortValues(values: string[]): string[] {
  const keys = sizeKeys(values);
  if (!keys) return values.sort(collator.compare);
  return values
    .map((v, i) => ({ v, n: keys[i] }))
    .sort((a, b) => a.n - b.n || collator.compare(a.v, b.v))
    .map((x) => x.v);
}

/** FNV-1a, base 36: short stable ids from text. */
export function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

function slug(s: string): string {
  return (
    clean(s)
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "product"
  );
}

const productKey = (p: { name: string; brand: string | null; category: string; subcategory: string | null }) =>
  [key(p.name), key(p.brand), key(p.category), key(p.subcategory)].join("|");

const variantKey = (v: { sku: string | null; unit: string | null; options: Record<string, string> }) =>
  v.sku
    ? `sku:${key(v.sku)}`
    : `opt:${Object.keys(v.options)
        .sort()
        .map((k) => `${key(k)}=${key(v.options[k])}`)
        .join("&")}|${key(v.unit)}`;

/**
 * Raw products from every part of an import → one catalogue. The same product split
 * across two parts (its sizes either side of a page break) comes back together, and a
 * variant seen twice (same code, or same options) is kept once.
 */
export function buildCatalogue(raw: RawProduct[], currency: string): Catalogue {
  const byKey = new Map<string, { p: Omit<Product, "id" | "options" | "attributes" | "variants">; variants: Map<string, Omit<Variant, "id">> }>();
  for (const r of raw) {
    const name = clean(r.name);
    if (!name) continue;
    const p = {
      name,
      brand: clean(r.brand) || null,
      description: clean(r.description) || null,
      category: clean(r.category) || "Other",
      subcategory: clean(r.subcategory) || null,
      unit: clean(r.unit) || null,
    };
    const k = productKey(p);
    let entry = byKey.get(k);
    if (!entry) {
      entry = { p, variants: new Map() };
      byKey.set(k, entry);
    } else if (!entry.p.description && p.description) {
      entry.p.description = p.description;
    }
    const variants = r.variants.length ? r.variants : [{ sku: null, price: null, unit: null, options: [] }];
    for (const v of variants) {
      const options: Record<string, string> = {};
      for (const o of v.options) {
        const n = clean(o.name);
        const val = clean(o.value);
        if (n && val) options[n.charAt(0).toUpperCase() + n.slice(1)] = val;
      }
      const variant = {
        sku: clean(v.sku) || null,
        price: typeof v.price === "number" && Number.isFinite(v.price) && v.price >= 0 ? Math.round(v.price * 10000) / 10000 : null,
        unit: clean(v.unit) || null,
        options,
      };
      const vk = variantKey(variant);
      if (!entry.variants.has(vk)) entry.variants.set(vk, variant);
    }
  }

  const products: Product[] = [];
  const usedIds = new Set<string>();
  for (const [k, { p, variants }] of byKey) {
    let id = `${slug(p.name)}-${hash(k)}`;
    while (usedIds.has(id)) id = `${id}x`;
    usedIds.add(id);
    const vs = [...variants.values()];
    // Rows that share a name and differ only in their pack ("5L", "750ml trigger") get the
    // pack as a choice; otherwise a customer couldn't pick between them.
    const sig = (v: Omit<Variant, "id">, withUnit: boolean) => JSON.stringify([Object.entries(v.options).sort(), withUnit ? v.unit : null]);
    const packChoice =
      vs.every((v) => v.unit) && new Set(vs.map((v) => sig(v, false))).size < vs.length && new Set(vs.map((v) => sig(v, true))).size === vs.length;
    if (packChoice) {
      const pack = vs.some((v) => v.options.Pack) ? "Pack size" : "Pack";
      for (const v of vs) {
        v.options = { ...v.options, [pack]: v.unit! };
        v.unit = null;
      }
    }
    // Options in the order they first appear; values sorted the way people count.
    const names: string[] = [];
    for (const v of vs) for (const n of Object.keys(v.options)) if (!names.includes(n)) names.push(n);
    const all = names.map((n) => ({ name: n, values: sortValues([...new Set(vs.map((v) => v.options[n]).filter(Boolean))]) }));
    // An option every variant shares with one value isn't a choice: it's a detail of the product.
    const fixed = (o: { name: string; values: string[] }) => o.values.length === 1 && vs.every((v) => v.options[o.name]);
    const options = all.filter((o) => !fixed(o));
    const attributes = all.filter(fixed).map((o) => ({ name: o.name, value: o.values[0] }));
    const kept = new Set(options.map((o) => o.name));
    const shared = vs.every((v) => v.unit === vs[0].unit) ? vs[0].unit : null;
    // A unit that differs between variants (or became the pack choice) isn't the product's.
    const varied = packChoice || new Set(vs.map((v) => v.unit).filter(Boolean)).size > 1;
    products.push({
      id,
      ...p,
      unit: varied ? null : (p.unit ?? shared),
      options,
      attributes,
      variants: vs.map((v) => ({
        id: hash(`${id}|${variantKey(v)}`),
        ...v,
        unit: shared && !p.unit ? null : v.unit,
        options: Object.fromEntries(Object.entries(v.options).filter(([n]) => kept.has(n))),
      })),
    });
  }
  return { currency: /^[A-Z]{3}$/.test(currency) ? currency : "GBP", products };
}

/** Re-file products under tidied categories, then merge any that now collide. */
export function recategorise(
  catalogue: Catalogue,
  map: { category: string; subcategory: string | null; toCategory: string; toSubcategory: string | null }[],
): Catalogue {
  const lookup = new Map(map.map((m) => [`${key(m.category)}|${key(m.subcategory)}`, m]));
  const raw: RawProduct[] = catalogue.products.map((p) => {
    const m = lookup.get(`${key(p.category)}|${key(p.subcategory)}`);
    return {
      name: p.name,
      brand: p.brand,
      description: p.description,
      category: m ? m.toCategory : p.category,
      subcategory: m ? m.toSubcategory : p.subcategory,
      unit: p.unit,
      variants: p.variants.map((v) => ({
        sku: v.sku,
        price: v.price,
        unit: v.unit ?? p.unit,
        options: [...p.attributes, ...Object.entries(v.options).map(([name, value]) => ({ name, value }))],
      })),
    };
  });
  return buildCatalogue(raw, catalogue.currency);
}

/** Every category and subcategory with how many products sit in it, in catalogue order. */
export function categoryCounts(catalogue: Catalogue): { category: string; subcategory: string | null; products: number }[] {
  const out = new Map<string, { category: string; subcategory: string | null; products: number }>();
  for (const p of catalogue.products) {
    const k = `${p.category}|${p.subcategory ?? ""}`;
    const had = out.get(k);
    if (had) had.products++;
    else out.set(k, { category: p.category, subcategory: p.subcategory, products: 1 });
  }
  return [...out.values()];
}

export type CategoryNode = { name: string; groups: { name: string | null; products: Product[] }[]; count: number };

/** Categories → subcategory groups → products, in the order the catalogue lists them. */
export function categoryTree(catalogue: Catalogue): CategoryNode[] {
  const cats = new Map<string, Map<string, Product[]>>();
  for (const p of catalogue.products) {
    let groups = cats.get(p.category);
    if (!groups) cats.set(p.category, (groups = new Map()));
    const g = p.subcategory ?? "";
    const list = groups.get(g);
    if (list) list.push(p);
    else groups.set(g, [p]);
  }
  return [...cats].map(([name, groups]) => ({
    name,
    // Products without a subcategory first, then each subcategory.
    groups: [...groups]
      .sort(([a], [b]) => (a === "" ? -1 : b === "" ? 1 : 0))
      .map(([g, products]) => ({ name: g || null, products })),
    count: [...groups.values()].reduce((n, l) => n + l.length, 0),
  }));
}

/** The variant matching every chosen option, if exactly one does. */
export function findVariant(product: Product, choice: Record<string, string>): Variant | null {
  if (product.variants.length === 1) return product.variants[0];
  const hits = product.variants.filter((v) => product.options.every((o) => (choice[o.name] ?? "") === (v.options[o.name] ?? "")));
  return hits.length === 1 ? hits[0] : null;
}

/** Values of one option that still lead to a variant, given the other choices. */
export function availableValues(product: Product, option: string, choice: Record<string, string>): Set<string> {
  const out = new Set<string>();
  for (const v of product.variants) {
    const fits = product.options.every((o) => o.name === option || !choice[o.name] || v.options[o.name] === choice[o.name]);
    if (fits && v.options[option]) out.add(v.options[option]);
  }
  return out;
}

export function formatPrice(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  } catch {
    return n.toFixed(2);
  }
}

/** "£1.20", "from £1.20", or "" when nothing is priced. */
export function priceLabel(product: Product, currency: string): string {
  const prices = product.variants.map((v) => v.price).filter((p): p is number => p !== null);
  if (!prices.length) return "";
  const min = Math.min(...prices);
  return `${prices.some((p) => p !== min) ? "from " : ""}${formatPrice(min, currency)}`;
}

/** How a variant reads on an order: "Twin and earth cable, 2.5mm², 100m, Grey". */
export function variantLine(product: Product, variant: Variant): string {
  const opts = product.options.map((o) => variant.options[o.name]).filter(Boolean);
  return [product.name, ...opts, ...product.attributes.map((a) => a.value)].join(", ");
}

/** Products matching every word (name, brand, code, category, option values). */
export function searchProducts(catalogue: Catalogue, q: string, limit = 50): Product[] {
  const words = q
    .toLowerCase()
    .replace(/²/g, "2")
    .split(/\s+/)
    .filter((w) => w.length > 1 || /\d/.test(w));
  if (!words.length) return [];
  const norm = (s: string) => s.toLowerCase().replace(/²/g, "2");
  const out: { p: Product; score: number }[] = [];
  for (const p of catalogue.products) {
    const name = norm(`${p.name} ${p.brand ?? ""}`);
    const hay = norm(
      [p.name, p.brand, p.category, p.subcategory, p.description, ...p.variants.flatMap((v) => [v.sku, ...Object.values(v.options)])]
        .filter(Boolean)
        .join(" "),
    );
    if (!words.every((w) => hay.includes(w))) continue;
    out.push({ p, score: words.filter((w) => name.includes(w)).length });
  }
  return out
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.p);
}
