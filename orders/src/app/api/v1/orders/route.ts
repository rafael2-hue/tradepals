import { NextResponse } from "next/server";
import { z } from "zod";
import { routeOrder } from "@/lib/orders";

/**
 * POST /api/v1/orders: the checkout API. A contractor's invoicing software sends a paid
 * invoice; the response is the branch order it became (matched lines, what the branch
 * should check, labour left out, when it's ready to collect).
 *
 * Live, an API key will identify the wholesaler, and their catalogue and branches will
 * be stored against it. Until accounts exist (the demo), they travel with the request
 * as `wholesaler`.
 */

const Variant = z.object({
  id: z.string().max(80),
  sku: z.string().max(80).nullable(),
  price: z.number().nonnegative().nullable(),
  unit: z.string().max(120).nullable(),
  options: z.record(z.string().max(80), z.string().max(200)),
});

const Product = z.object({
  id: z.string().max(120),
  name: z.string().min(1).max(300),
  brand: z.string().max(120).nullable(),
  description: z.string().max(4000).nullable(),
  category: z.string().max(160),
  subcategory: z.string().max(160).nullable(),
  unit: z.string().max(120).nullable(),
  options: z.array(z.object({ name: z.string().max(80), values: z.array(z.string().max(200)).max(1000) })).max(12),
  attributes: z.array(z.object({ name: z.string().max(80), value: z.string().max(300) })).max(30),
  variants: z.array(Variant).min(1).max(2000),
});

const Body = z.object({
  wholesaler: z.object({
    name: z.string().min(1).max(160),
    branches: z.array(z.object({ code: z.string().min(1).max(16), name: z.string().min(1).max(120) })).min(1).max(500),
    catalogue: z.object({ currency: z.string().regex(/^[A-Z]{3}$/), products: z.array(Product).min(1).max(20000) }),
  }),
  account: z.string().min(1).max(60),
  branch: z.string().max(16).nullish(),
  invoice: z.object({
    number: z.string().min(1).max(60),
    status: z.literal("paid"),
    paid_at: z.iso.datetime({ offset: true }),
    lines: z
      .array(z.object({ description: z.string().min(1).max(500), quantity: z.number().positive().max(1_000_000), sku: z.string().max(80).nullish() }))
      .min(1)
      .max(500),
  }),
});

// Vercel refuses bodies over ~4.5 MB before they get here; refuse a little under that.
const MAX_BYTES = 4_000_000;

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) {
    return NextResponse.json({ error: "too_large", message: "The request is over 4 MB." }, { status: 413 });
  }
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json", message: "The body isn't valid JSON." }, { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    const paid = (json as { invoice?: { status?: unknown } } | null)?.invoice?.status;
    if (paid !== undefined && paid !== "paid") {
      return NextResponse.json({ error: "not_paid", message: "Only a paid invoice becomes an order." }, { status: 422 });
    }
    return NextResponse.json(
      {
        error: "invalid_request",
        issues: parsed.error.issues.slice(0, 10).map((i) => ({ path: i.path.join("."), message: i.message })),
      },
      { status: 400 },
    );
  }
  const { wholesaler, account, branch, invoice } = parsed.data;
  const order = routeOrder({ catalogue: wholesaler.catalogue, wholesaler: wholesaler.name, branches: wholesaler.branches, branch, account, invoice });
  return NextResponse.json({ order }, { status: 201 });
}
