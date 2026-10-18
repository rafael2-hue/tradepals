import type { RawProduct } from "@/lib/catalogue";

/**
 * The import without AI: a spreadsheet's own columns, recognised by their headings
 * ("Description", "Product code", "Trade price", "Group", "Size"…). Rows that share a
 * name become one product, and columns like Size or Colour become its choices. Good
 * for a tidy export; the AI import handles the messy ones.
 */

type Role = "name" | "sku" | "price" | "category" | "subcategory" | "brand" | "unit" | "description" | "option";

const HEADINGS: Record<Exclude<Role, "option">, string[]> = {
  name: ["product name", "product", "item name", "item", "description", "item description", "product description", "product title", "name", "title", "article", "desc", "part"],
  sku: ["sku", "code", "product code", "item code", "item no", "item number", "part number", "part no", "stock code", "stock no", "product id", "item id", "ref", "reference", "article number", "article no", "cat no", "catalogue number", "mpn", "model", "barcode", "ean"],
  price: ["trade price", "net price", "unit price", "wholesale price", "trade", "net", "wholesale", "price ex vat", "price", "sell price", "selling price", "cost price", "cost", "case price", "unit cost", "list price", "rrp", "each"],
  category: ["category", "product group", "group", "department", "range", "family", "section", "class", "division", "aisle"],
  subcategory: ["subcategory", "sub category", "sub group", "subgroup", "sub department", "sub section", "type"],
  brand: ["brand", "manufacturer", "make", "supplier", "label"],
  unit: ["unit", "uom", "unit of measure", "pack size", "pack", "case size", "case", "outer", "pack qty", "per", "sold as", "sold in", "packaging"],
  description: ["long description", "details", "notes", "specification", "features"],
};
const OPTION_HEADINGS = [
  "size", "colour", "color", "length", "rating", "finish", "weight", "volume", "capacity", "variant", "option",
  "flavour", "flavor", "width", "height", "depth", "diameter", "gauge", "thickness", "dimensions", "dimension",
  "grade", "spec", "shade", "strength", "scent", "fragrance", "style", "fit", "fitting", "material", "voltage",
  "wattage", "power", "pack quantity", "quantity", "age", "vintage",
];

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Which heading a cell looks like, best match first (exact beats "starts with"). */
function roleOf(cell: string): Role | null {
  const c = norm(cell);
  if (!c || c.length > 40) return null;
  for (const [role, names] of Object.entries(HEADINGS) as [Role, string[]][]) if (names.includes(c)) return role;
  if (OPTION_HEADINGS.includes(c)) return "option";
  for (const [role, names] of Object.entries(HEADINGS) as [Role, string[]][]) if (names.some((n) => c.startsWith(`${n} `) || c.endsWith(` ${n}`))) return role;
  if (OPTION_HEADINGS.some((n) => c.startsWith(`${n} `) || c.endsWith(` ${n}`))) return "option";
  return null;
}

/** "£1,234.50" → 1234.5; anything that isn't a price → null. */
export function parsePrice(cell: string): number | null {
  const s = cell
    .replace(/[£$€\s,]/g, "")
    .replace(/(ex|inc)\.?vat$/i, "")
    .replace(/(each|ea|perunit)$/i, "");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function currencyOf(rows: string[][]): string {
  const text = rows.slice(0, 200).flat().join(" ");
  if (text.includes("£")) return "GBP";
  if (text.includes("€")) return "EUR";
  if (text.includes("$")) return "USD";
  return "GBP";
}

export type HeuristicResult = {
  products: RawProduct[];
  /** The headings it understood, for the review screen: "Description → name". */
  columns: { heading: string; role: Role }[];
  skipped: number;
  ok: boolean;
};

/** Find the heading row (the one with the most recognised headings) in the first 25 rows. */
function headingRow(rows: string[][]): { index: number; roles: (Role | null)[] } | null {
  let best: { index: number; roles: (Role | null)[]; score: number } | null = null;
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const roles = rows[i].map(roleOf);
    const score = new Set(roles.filter((r) => r && r !== "option")).size + roles.filter((r) => r === "option").length * 0.5;
    if (roles.includes("name") && score >= 2 && (!best || score > best.score)) best = { index: i, roles, score };
  }
  return best ? { index: best.index, roles: best.roles } : null;
}

export function importRows(rows: string[][], sheetName = ""): HeuristicResult {
  const head = headingRow(rows);
  if (!head) return { products: [], columns: [], skipped: rows.length, ok: false };
  const { roles } = head;
  // One column per role (the first), except options: every option column counts.
  const col: Partial<Record<Role, number>> = {};
  roles.forEach((r, i) => {
    if (r && r !== "option" && col[r] === undefined) col[r] = i;
  });
  const optionCols = roles.map((r, i) => (r === "option" ? i : -1)).filter((i) => i >= 0);
  const header = rows[head.index];
  const get = (row: string[], r: Role) => (col[r] !== undefined ? (row[col[r]!] ?? "").trim() : "");

  const products: RawProduct[] = [];
  let skipped = head.index + 1;
  let section = "";
  for (const row of rows.slice(head.index + 1)) {
    const name = get(row, "name");
    const filled = row.filter((c) => c.trim()).length;
    if (!name) {
      // A lone label on its own row is usually a section heading: use it as the category.
      if (filled === 1) section = row.find((c) => c.trim())!.trim().slice(0, 60);
      skipped++;
      continue;
    }
    const price = col.price !== undefined ? parsePrice(get(row, "price")) : null;
    products.push({
      name,
      brand: get(row, "brand") || null,
      description: get(row, "description") || null,
      category: get(row, "category") || section || sheetName || "Products",
      subcategory: get(row, "subcategory") || null,
      unit: get(row, "unit") || null,
      variants: [
        {
          sku: get(row, "sku") || null,
          price,
          unit: get(row, "unit") || null,
          options: optionCols
            .map((i) => ({ name: header[i].trim(), value: (row[i] ?? "").trim() }))
            .filter((o) => o.value),
        },
      ],
    });
  }
  return {
    products,
    columns: roles.map((r, i) => (r ? { heading: header[i].trim(), role: r } : null)).filter((c): c is { heading: string; role: Role } => !!c),
    skipped,
    ok: products.length > 0,
  };
}
