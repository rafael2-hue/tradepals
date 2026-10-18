import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { RawProduct } from "@/lib/catalogue";

/**
 * The AI import: one part of a price list (spreadsheet rows, a few PDF pages, or pasted
 * text) → the products in it, grouped the way a buyer shops (one product, its sizes as
 * choices), with codes and prices exactly as written. Claude with structured outputs, so
 * every answer is valid JSON of the shape below. Server-only: the key never reaches a
 * browser.
 */

const MODEL = "claude-opus-5-5";
// Claude Opus 5.5 defaults to medium effort; set it explicitly. Each part is a careful
// but bounded extraction, and a supplier waits on the whole import, so medium.
const EFFORT = "medium" as const;
// Generous for a part of ~120 rows or 4 pages (thinking counts towards it); a part whose
// answer still runs out is split in half and read again.
const MAX_TOKENS = 16000;

const Variant = z.object({
  sku: z.string().nullable().describe("The product code exactly as written, or null"),
  price: z.number().nullable().describe("The customer's unit price as a number, no currency symbol, or null"),
  unit: z.string().nullable().describe("What one quantity buys, e.g. 'each', 'box of 100', '100m drum', or null"),
  options: z
    .array(z.object({ name: z.string(), value: z.string() }))
    .describe("What sets this variant apart from the product's others, e.g. [{name:'Size', value:'2.5mm²'}]"),
});

const Product = z.object({
  name: z.string(),
  brand: z.string().nullable(),
  description: z.string().nullable(),
  category: z.string(),
  subcategory: z.string().nullable(),
  unit: z.string().nullable(),
  variants: z.array(Variant),
});

const Part = z.object({
  currency: z.string().nullable().describe("ISO 4217 code of the prices, e.g. GBP, or null if no prices"),
  products: z.array(Product),
  skipped: z.number().describe("How many rows weren't products (headings, notes, totals)"),
});

const Tidy = z.object({
  map: z.array(
    z.object({
      category: z.string(),
      subcategory: z.string().nullable(),
      toCategory: z.string(),
      toSubcategory: z.string().nullable(),
    }),
  ),
});

const SYSTEM = `You turn a distributor's price list into the online catalogue their business customers will order from. You get one part of the list at a time: spreadsheet rows (tab-separated, heading row first), a few pages of a PDF, or pasted text.

Return every product in this part, each with all of its variants:
- A product is the thing a buyer looks for ("Nitrile gloves", "Engine oil", "Oat milk", "Plasterboard", "Twin and earth cable"). Rows that differ only by size, length, colour, grade, shade, strength, finish, pack size, flavour, scent or similar are variants of one product: list them under that product, each with its options ({name: "Size", value: "L"}).
- Keep every sellable row as a variant. Never invent products, options, codes or prices, and never drop a product.
- sku: the row's product code exactly as written, or null.
- price: the customer's unit price as a plain number. If the list gives several prices, take the trade or net price over RRP or list price, and the price excluding VAT over the price including it. null when there is no price.
- unit: what one quantity buys ("each", "box of 100", "100m drum", "24 x 330ml"), or null.
- name: a clear name in sentence case, without the sizes or colours that became options, without codes, and without the brand when the brand has its own field.
- category and subcategory: use the list's own sections or groups when it has them. Otherwise choose short, plain names a buyer in this trade would expect. At most two levels; subcategory may be null.
- Option names are short and consistent across products ("Size", "Colour", "Grade", "Pack", "Flavour"). Values as written, tidied ("XL", "5W-30", "2.5mm²", "Matt black").
- Ignore page headings, page numbers, terms and conditions, contact details and anything else that isn't a product.`;

export type PartResult = { ok: true; currency: string | null; products: RawProduct[]; skipped: number } | { ok: false; reason: PartFailure };
export type PartFailure = "no_key" | "too_long" | "busy" | "key" | "refused" | "failed";

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic());

export const aiReady = () => !!process.env.ANTHROPIC_API_KEY;

async function readPart(content: Anthropic.Beta.BetaContentBlockParam[]): Promise<PartResult> {
  if (!aiReady()) return { ok: false, reason: "no_key" };
  try {
    const res = await anthropic().beta.messages.parse({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      // Server-side fallback: if a request is declined, the API retries it on a fallback
      // model in the same call (a price list should never trip this, but it costs nothing).
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: EFFORT, format: betaZodOutputFormat(Part) },
      system: SYSTEM,
      messages: [{ role: "user", content }],
    });
    if (res.stop_reason === "max_tokens") return { ok: false, reason: "too_long" };
    if (res.stop_reason === "refusal") return { ok: false, reason: "refused" };
    const out = res.parsed_output;
    if (!out) return { ok: false, reason: "failed" };
    return { ok: true, currency: out.currency, products: out.products, skipped: out.skipped };
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError) return { ok: false, reason: "busy" };
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return { ok: false, reason: "key" };
    if (e instanceof Anthropic.APIError && e.status === 529) return { ok: false, reason: "busy" };
    console.error("[import] part failed:", e instanceof Error ? e.message : e);
    return { ok: false, reason: "failed" };
  }
}

export function readRows(text: string, where: string): Promise<PartResult> {
  return readPart([{ type: "text", text: `${where}\n\n<rows>\n${text}\n</rows>` }]);
}

export function readPdfPages(base64: string, where: string): Promise<PartResult> {
  return readPart([
    { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } },
    { type: "text", text: `${where} Count skipped as 0 for PDF pages.` },
  ]);
}

export function readPasted(text: string, where: string): Promise<PartResult> {
  return readPart([{ type: "text", text: `${where}\n\n<pasted>\n${text}\n</pasted>` }]);
}

/**
 * Parts were read separately, so the same section can come back as "Gloves" in one and
 * "Gloves & PPE" in another. One short pass merges them into a tidy tree.
 */
export async function tidyCategories(
  list: { category: string; subcategory: string | null; products: number }[],
): Promise<{ category: string; subcategory: string | null; toCategory: string; toSubcategory: string | null }[] | null> {
  if (!aiReady() || list.length < 2) return null;
  try {
    const res = await anthropic().beta.messages.parse({
      model: MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(Tidy) },
      system:
        "You tidy the category tree of a distributor's online catalogue. Merge duplicates and near-duplicates (\"Gloves\" and \"Gloves & PPE\"), keep the supplier's own wording where it's clear, aim for at most 12 top-level categories, and keep names short and plain. Subcategories are optional. Return one entry for every input pair, mapping it to where it belongs.",
      messages: [
        {
          role: "user",
          content: `Categories found (category > subcategory: number of products):\n${list
            .map((c) => `${c.category} > ${c.subcategory ?? "(none)"}: ${c.products}`)
            .join("\n")}`,
        },
      ],
    });
    return res.stop_reason === "end_turn" && res.parsed_output ? res.parsed_output.map : null;
  } catch (e) {
    console.error("[import] tidy failed:", e instanceof Error ? e.message : e);
    return null;
  }
}
