"use client";

import { useMemo, useState } from "react";
import {
  availableValues,
  categoryTree,
  findVariant,
  formatPrice,
  priceLabel,
  searchProducts,
  variantLine,
  type Catalogue,
  type Product,
} from "@/lib/catalogue";
import { ArrowLeft, Cart, Check, ChevronRight, Minus, Plus, Search, Trash, X } from "./icons";
import { BUTTON } from "./ui";

/**
 * What a distributor's customers see: their catalogue to tap through (category → product
 * → size or colour as buttons → quantity → Add), a search for anyone who'd rather type,
 * and the basket. In the importer it's the live preview, so `onSend` is optional.
 */

export type BasketLine = { productId: string; variantId: string; qty: number };

const ROUND =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5 active:bg-ink/10 disabled:opacity-40";
const QTY = "h-9 w-14 rounded-md border border-line bg-paper text-center text-[14px] tabular-nums outline-none focus:border-ink/40";

export default function CatalogueBrowser({
  catalogue,
  storeName,
  onSend,
  sendLabel = "Send order",
}: {
  catalogue: Catalogue;
  storeName: string;
  onSend?: (lines: BasketLine[]) => void;
  sendLabel?: string;
}) {
  const tree = useMemo(() => categoryTree(catalogue), [catalogue]);
  const byId = useMemo(() => new Map(catalogue.products.map((p) => [p.id, p])), [catalogue]);
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [basket, setBasket] = useState<BasketLine[]>([]);
  const [showBasket, setShowBasket] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const query = q.trim();
  const hits = useMemo(() => (query ? searchProducts(catalogue, query) : []), [catalogue, query]);
  const category = tree.find((c) => c.name === cat) ?? null;
  const cur = catalogue.currency;

  const lines = basket
    .map((l) => {
      const p = byId.get(l.productId);
      const v = p?.variants.find((x) => x.id === l.variantId);
      return p && v ? { ...l, p, v } : null;
    })
    .filter((l): l is NonNullable<typeof l> => !!l);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((n, l) => n + (l.v.price ?? 0) * l.qty, 0);
  const unpriced = lines.some((l) => l.v.price === null);

  function add(p: Product, variantId: string, qty: number) {
    setBasket((b) => {
      const at = b.findIndex((l) => l.variantId === variantId);
      if (at < 0) return [...b, { productId: p.id, variantId, qty }];
      return b.map((l, i) => (i === at ? { ...l, qty: l.qty + qty } : l));
    });
    setOpen(null);
    setAdded(p.id);
    window.setTimeout(() => setAdded((x) => (x === p.id ? null : x)), 1500);
  }

  const setQty = (variantId: string, qty: number) =>
    setBasket((b) => (qty <= 0 ? b.filter((l) => l.variantId !== variantId) : b.map((l) => (l.variantId === variantId ? { ...l, qty } : l))));

  const row = (p: Product, sub?: string) => (
    <ProductRow
      key={p.id}
      product={p}
      currency={cur}
      sub={sub}
      isOpen={open === p.id}
      justAdded={added === p.id}
      onToggle={() => setOpen((o) => (o === p.id ? null : p.id))}
      onAdd={(variantId, qty) => add(p, variantId, qty)}
    />
  );

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-paper/95 px-4 pb-3 pt-4 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3">
          {cat && !query ? (
            <button type="button" onClick={() => setCat(null)} aria-label="All categories" className={ROUND}>
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px] font-semibold">{storeName}</p>
            <p className="truncate text-[12.5px] text-faint">{cat && !query ? cat : `${catalogue.products.length.toLocaleString("en-GB")} products`}</p>
          </div>
        </div>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(null);
            }}
            placeholder={`Search ${storeName}`}
            aria-label="Search"
            enterKeyHint="search"
            className="h-10 w-full rounded-md border border-line bg-canvas pl-9 pr-10 text-[14px] outline-none placeholder:text-faint focus:border-ink/40 focus:bg-paper"
          />
          {q ? (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-faint hover:bg-ink/5 hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </header>

      <main className="flex-1 px-2 py-4 sm:px-4">
        {query ? (
          hits.length ? (
            <ul>{hits.map((p) => row(p, [p.category, p.subcategory].filter(Boolean).join(" · ")))}</ul>
          ) : (
            <p className="px-3 py-10 text-center text-[14px] text-muted">Nothing matches &ldquo;{query}&rdquo;.</p>
          )
        ) : category ? (
          category.groups.map((g) => (
            <section key={g.name ?? ""} className="mb-5">
              {g.name ? <h3 className="mb-1 px-3 text-[12px] font-medium text-faint">{g.name}</h3> : null}
              <ul>{g.products.map((p) => row(p))}</ul>
            </section>
          ))
        ) : (
          <div className="grid grid-cols-2 gap-2 px-2 sm:grid-cols-3">
            {tree.map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => setCat(c.name)}
                className="flex min-h-[72px] flex-col justify-between rounded-lg border border-line bg-paper px-3.5 py-3 text-left transition-colors hover:bg-ink/5"
              >
                <span className="text-[14px] font-medium leading-snug">{c.name}</span>
                <span className="mt-1 text-[12px] text-faint">{c.count.toLocaleString("en-GB")} products</span>
              </button>
            ))}
          </div>
        )}
      </main>

      {lines.length ? (
        <div className="sticky bottom-0 border-t border-line bg-paper px-4 py-3 sm:px-6">
          <button type="button" onClick={() => setShowBasket(true)} className={`${BUTTON.primary} h-11 w-full text-[14px]`}>
            <Cart className="h-4 w-4" /> {count} {count === 1 ? "item" : "items"}
            {total > 0 ? ` · ${formatPrice(total, cur)}${unpriced ? "+" : ""}` : ""}
          </button>
        </div>
      ) : null}

      {showBasket ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => setShowBasket(false)}>
          <div
            role="dialog"
            aria-label="Your order"
            className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-xl bg-paper sm:rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <p className="text-[15px] font-semibold">Your order</p>
              <button type="button" onClick={() => setShowBasket(false)} aria-label="Close" className={ROUND}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="flex-1 overflow-y-auto px-3 py-2">
              {lines.map((l) => (
                <li key={l.variantId} className="flex items-center gap-2 px-2 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] leading-snug">{variantLine(l.p, l.v)}</p>
                    <p className="text-[12px] text-faint">
                      {[l.v.sku, l.v.price !== null ? formatPrice(l.v.price, cur) : "Price on request", l.v.unit ?? l.p.unit].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <button type="button" onClick={() => setQty(l.variantId, l.qty - 1)} aria-label="Fewer" className={ROUND}>
                    {l.qty === 1 ? <Trash className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                  </button>
                  <span className="w-8 text-center text-[14px] tabular-nums">{l.qty}</span>
                  <button type="button" onClick={() => setQty(l.variantId, l.qty + 1)} aria-label="More" className={ROUND}>
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="border-t border-line px-5 py-4">
              {total > 0 ? (
                <p className="mb-3 flex justify-between text-[14px]">
                  <span className="text-muted">Total{unpriced ? " (some items priced on request)" : ""}</span>
                  <span className="font-semibold tabular-nums">{formatPrice(total, cur)}</span>
                </p>
              ) : null}
              <button
                type="button"
                disabled={!onSend}
                onClick={() => onSend?.(basket)}
                className={`${BUTTON.primary} h-11 w-full text-[14px]`}
              >
                {sendLabel}
              </button>
              {!onSend ? <p className="mt-2 text-center text-[12px] text-faint">This is a preview. Ordering opens once the catalogue is published.</p> : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ProductRow({
  product,
  currency,
  sub,
  isOpen,
  justAdded,
  onToggle,
  onAdd,
}: {
  product: Product;
  currency: string;
  sub?: string;
  isOpen: boolean;
  justAdded: boolean;
  onToggle: () => void;
  onAdd: (variantId: string, qty: number) => void;
}) {
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [qty, setQty] = useState("1");
  const variant = findVariant(product, choice);
  const price = priceLabel(product, currency);
  const details = [product.brand, ...product.attributes.map((a) => a.value), product.unit].filter(Boolean).join(" · ");
  const n = Number(qty) || 0;

  function choose(option: string, value: string) {
    setChoice((c) => {
      const cleared = c[option] === value ? option : null;
      const next = { ...c, [option]: cleared ? "" : value };
      // Drop any other choice that no longer leads to a variant…
      for (const o of product.options) {
        if (o.name !== option && next[o.name] && !availableValues(product, o.name, next).has(next[o.name])) next[o.name] = "";
      }
      // …and fill in any that's down to one possibility (Black only comes in 1.5mm²).
      for (let pass = 0; pass < product.options.length; pass++) {
        let changed = false;
        for (const o of product.options) {
          if (next[o.name] || o.name === cleared) continue;
          const left = availableValues(product, o.name, next);
          if (left.size === 1 && Object.values(next).some(Boolean)) {
            next[o.name] = [...left][0];
            changed = true;
          }
        }
        if (!changed) break;
      }
      return next;
    });
  }

  const missing = product.options.filter((o) => !choice[o.name]).map((o) => o.name.toLowerCase());

  return (
    <li className={isOpen ? "rounded-lg bg-canvas" : undefined}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors hover:bg-ink/5"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-medium leading-snug">{product.name}</span>
          {sub || details ? <span className="mt-0.5 block truncate text-[12.5px] text-faint">{sub ?? details}</span> : null}
        </span>
        {justAdded ? (
          <span className="flex shrink-0 items-center gap-1 text-[12.5px] font-medium text-good">
            <Check className="h-3.5 w-3.5" /> Added
          </span>
        ) : (
          <>
            {price ? <span className="shrink-0 text-[13px] tabular-nums text-muted">{price}</span> : null}
            <ChevronRight className={`h-4 w-4 shrink-0 text-faint transition-transform ${isOpen ? "rotate-90" : ""}`} />
          </>
        )}
      </button>

      {isOpen ? (
        <div className="px-3 pb-4">
          {product.description ? <p className="mb-2 text-[13px] text-muted">{product.description}</p> : null}
          {product.options.map((o) => {
            const can = availableValues(product, o.name, choice);
            return (
              <div key={o.name} className="mt-2">
                <p className="mb-1.5 text-[12px] font-medium text-faint">{o.name}</p>
                <div className="flex flex-wrap gap-1.5">
                  {o.values.map((v) => {
                    const on = choice[o.name] === v;
                    return (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={on}
                        disabled={!can.has(v)}
                        onClick={() => choose(o.name, v)}
                        className={`rounded-md border px-2.5 py-1.5 text-[13px] transition-colors disabled:opacity-35 ${
                          on ? "border-ink/60 bg-paper font-medium text-ink" : "border-line text-muted hover:bg-ink/5 hover:text-ink"
                        }`}
                      >
                        {v}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setQty(String(Math.max(1, n - 1)))} disabled={n <= 1} aria-label="Fewer" className={ROUND}>
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input className={QTY} value={qty} inputMode="numeric" aria-label="Quantity" onChange={(e) => setQty(e.target.value.replace(/[^0-9]/g, ""))} />
              <button type="button" onClick={() => setQty(String(n + 1))} aria-label="More" className={ROUND}>
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <button type="button" disabled={!variant || n < 1} onClick={() => variant && onAdd(variant.id, n)} className={`${BUTTON.primary} ml-auto`}>
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <p className="mt-2 text-[12.5px] text-faint">
            {variant
              ? [variant.price !== null ? formatPrice(variant.price, currency) : "Price on request", variant.unit ?? product.unit, variant.sku ? `Code ${variant.sku}` : null]
                  .filter(Boolean)
                  .join(" · ")
              : missing.length
                ? `Choose the ${missing.join(" and ")}`
                : "That combination isn't available"}
          </p>
        </div>
      ) : null}
    </li>
  );
}
