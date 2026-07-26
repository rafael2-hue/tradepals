"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  X,
  Package,
  Lightbulb,
  Lightning,
  Cube,
  Plug,
  Wrench,
} from "@/lib/icons";
import { buttonClass } from "./Button";

/**
 * Parts — a minimal supplier marketplace / store (WEB-486, rebuild).
 *
 * A calm online store, not a dashboard tool: browse products → add to basket → order.
 * Products come from several suppliers shown together (the "marketplace of suppliers"),
 * each card labelled with its supplier; one or two are flagged Sponsored. Rendered both
 * as the Workspace "Parts" page and the job-detail "Parts" tab (same panel, `scope` only
 * tweaks the one-line intro).
 *
 * ⚠️ PLACEHOLDER — the catalogue, prices and suppliers below are in-file sample data.
 * There is no backend: "Order" doesn't place a real order.
 *
 * Design: one canvas, product cards are the only cards (white + subtle border, near-square
 * radius #8/#12); onyx text, blue ONLY on the Order/checkout money button (#2/#13);
 * theme-aware tokens (#14). Minimal above all — few controls, lots of whitespace.
 */

type Category = "Cable" | "Consumer units" | "Lighting" | "Sockets & switches" | "Accessories";

type Product = {
  id: string;
  name: string;
  supplier: string;
  price: number;
  category: Category;
  sponsored?: boolean;
};

const CATEGORIES: Category[] = [
  "Cable",
  "Consumer units",
  "Lighting",
  "Sockets & switches",
  "Accessories",
];

// Neutral per-category tile icon (onyx/grey, never blue #6).
const CATEGORY_ICON: Record<Category, typeof Package> = {
  Cable: Lightning,
  "Consumer units": Cube,
  Lighting: Lightbulb,
  "Sockets & switches": Plug,
  Accessories: Wrench,
};

const CATALOGUE: Product[] = [
  { id: "p1", name: "2.5mm² Twin & Earth 100m", supplier: "CEF", price: 89.99, category: "Cable", sponsored: true },
  { id: "p2", name: "6mm² Twin & Earth 50m", supplier: "City Electrical Factors", price: 78.5, category: "Cable" },
  { id: "p3", name: "3-core 1.5mm² SWA 100m", supplier: "CEF", price: 145.0, category: "Cable" },
  { id: "p4", name: "10-way dual-RCD consumer unit", supplier: "Screwfix", price: 74.99, category: "Consumer units" },
  { id: "p5", name: "32A Type B MCB", supplier: "CEF", price: 4.25, category: "Consumer units" },
  { id: "p6", name: "40A 30mA RCBO", supplier: "City Electrical Factors", price: 18.9, category: "Consumer units" },
  { id: "p7", name: "6W LED downlight, warm white", supplier: "Screwfix", price: 8.49, category: "Lighting", sponsored: true },
  { id: "p8", name: "5ft LED batten 40W", supplier: "Voltage Wholesale", price: 22.0, category: "Lighting" },
  { id: "p9", name: "13A double socket, USB-A + USB-C", supplier: "Screwfix", price: 16.99, category: "Sockets & switches" },
  { id: "p10", name: "13A double socket, white moulded", supplier: "CEF", price: 3.75, category: "Sockets & switches" },
  { id: "p11", name: "13A single socket, white moulded", supplier: "CEF", price: 2.95, category: "Sockets & switches" },
  { id: "p12", name: "45A cooker switch with neon", supplier: "City Electrical Factors", price: 9.5, category: "Sockets & switches" },
  { id: "p13", name: "1-gang 2-way light switch", supplier: "Voltage Wholesale", price: 2.4, category: "Sockets & switches" },
  { id: "p14", name: "20mm PVC conduit 3m", supplier: "Screwfix", price: 3.2, category: "Accessories" },
  { id: "p15", name: "30A 5-terminal junction box", supplier: "CEF", price: 1.85, category: "Accessories" },
  { id: "p16", name: "35mm galvanised back box", supplier: "Voltage Wholesale", price: 0.95, category: "Accessories" },
];

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
}

const SEARCH_INPUT =
  "w-full rounded-md border border-line bg-canvas py-2 pl-9 pr-3 text-[13px] text-ink outline-none transition-shadow placeholder:text-faint focus:ring-1 focus:ring-line";

export default function PartsPanel({ scope = "workspace" }: { scope?: "workspace" | "job" }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "All">("All");
  const [basket, setBasket] = useState<Record<string, number>>({});
  const [basketOpen, setBasketOpen] = useState(false);
  const [placed, setPlaced] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATALOGUE.filter((p) => {
      if (category !== "All" && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.supplier.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const basketLines = useMemo(
    () =>
      Object.entries(basket)
        .map(([id, qty]) => ({ product: CATALOGUE.find((p) => p.id === id)!, qty }))
        .filter((l) => l.product && l.qty > 0),
    [basket],
  );
  const basketCount = basketLines.reduce((n, l) => n + l.qty, 0);
  const basketTotal = basketLines.reduce((sum, l) => sum + l.product.price * l.qty, 0);

  function add(id: string) {
    setPlaced(false);
    setBasket((b) => ({ ...b, [id]: (b[id] ?? 0) + 1 }));
  }
  function setQty(id: string, qty: number) {
    setBasket((b) => {
      const next = { ...b };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });
  }
  function order() {
    if (!basketCount) return;
    setBasket({});
    setPlaced(true);
  }

  // Close the basket on Escape (dismissible overlay, rule #10).
  useEffect(() => {
    if (!basketOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setBasketOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [basketOpen]);

  return (
    <div className="pb-6">
      {/* ── Top row: one search bar (primary control) + basket ─────────────── */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search parts & materials…"
            className={SEARCH_INPUT}
            aria-label="Search parts and materials"
          />
        </div>
        <button
          type="button"
          onClick={() => setBasketOpen(true)}
          className={buttonClass("utility", "h-9 px-3.5")}
          aria-label={`Open basket, ${basketCount} ${basketCount === 1 ? "item" : "items"}`}
        >
          <ShoppingBag className="h-4 w-4" />
          Basket
          {basketCount > 0 ? (
            <span className="ml-0.5 inline-flex min-w-[18px] items-center justify-center rounded-md bg-ink px-1 py-0.5 text-[10.5px] font-semibold tabular-nums text-paper">
              {basketCount}
            </span>
          ) : null}
        </button>
      </div>

      {/* ── One slim row of category chips (subtle filter) ─────────────────── */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {(["All", ...CATEGORIES] as const).map((c) => {
          const on = category === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              aria-pressed={on}
              className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
                on ? "bg-canvas text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {c}
            </button>
          );
        })}
      </div>

      {/* Subtle preview note (not a banner). */}
      <p className="mt-3 text-[11.5px] text-faint">
        {scope === "job"
          ? "Preview — sample catalogue for browsing. Ordering isn’t wired up yet."
          : "Preview — a sample catalogue from local suppliers. Ordering isn’t wired up yet."}
      </p>

      {/* ── Product grid (the main content) ────────────────────────────────── */}
      {filtered.length ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {filtered.map((p) => {
            const Icon = CATEGORY_ICON[p.category];
            const qty = basket[p.id] ?? 0;
            return (
              <div key={p.id} className="flex flex-col rounded-md border border-line bg-paper p-2.5">
                <div className="relative mb-2.5 flex aspect-[4/3] items-center justify-center rounded-md bg-canvas">
                  <Icon className="h-7 w-7 text-faint" aria-hidden />
                  {p.sponsored ? (
                    <span className="absolute left-1.5 top-1.5 rounded-md bg-paper px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-faint">
                      Sponsored
                    </span>
                  ) : null}
                </div>
                <p className="line-clamp-2 text-[12.5px] font-medium leading-snug text-ink">{p.name}</p>
                <p className="mt-0.5 text-[11px] text-faint">{p.supplier}</p>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold tabular-nums text-ink">{gbp(p.price)}</span>
                  <button
                    type="button"
                    onClick={() => add(p.id)}
                    className={buttonClass("utility", "px-2.5")}
                    aria-label={`Add ${p.name} to basket`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {qty > 0 ? qty : "Add"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-10 text-center text-[13px] text-muted">No parts match “{query}”.</p>
      )}

      {/* ── Basket (slide-over) ────────────────────────────────────────────── */}
      {basketOpen ? (
        <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Basket">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setBasketOpen(false)} aria-hidden />
          <div className="absolute right-0 top-0 flex h-full w-full max-w-sm flex-col bg-paper shadow-xl">
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="text-[14px] font-semibold text-ink">
                Basket{basketCount > 0 ? ` · ${basketCount}` : ""}
              </h2>
              <button
                type="button"
                onClick={() => setBasketOpen(false)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-faint transition-colors hover:bg-canvas hover:text-ink"
                aria-label="Close basket"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5">
              {basketLines.length ? (
                <div className="space-y-3">
                  {basketLines.map(({ product, qty }) => (
                    <div key={product.id} className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-medium text-ink">{product.name}</p>
                        <p className="mt-0.5 text-[11px] text-faint">{product.supplier}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQty(product.id, qty - 1)}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-line bg-paper text-ink transition-colors hover:bg-canvas"
                          aria-label={`Decrease ${product.name}`}
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-5 text-center text-[12.5px] tabular-nums text-ink">{qty}</span>
                        <button
                          type="button"
                          onClick={() => setQty(product.id, qty + 1)}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-line bg-paper text-ink transition-colors hover:bg-canvas"
                          aria-label={`Increase ${product.name}`}
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="w-16 shrink-0 text-right text-[12.5px] font-medium tabular-nums text-ink">
                        {gbp(product.price * qty)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center pb-16 text-center">
                  <ShoppingBag className="h-7 w-7 text-faint" aria-hidden />
                  <p className="mt-3 text-[13px] font-medium text-ink">
                    {placed ? "Order placed" : "Your basket is empty"}
                  </p>
                  <p className="mt-1 text-[12px] text-muted">
                    {placed ? "Preview — no real order was placed." : "Add parts to get started."}
                  </p>
                </div>
              )}
            </div>

            {basketLines.length ? (
              <div className="space-y-3 px-5 py-4">
                <div className="flex items-center justify-between text-[14px] font-semibold text-ink">
                  <span>Total</span>
                  <span className="tabular-nums">{gbp(basketTotal)}</span>
                </div>
                {/* Money action → blue is correct here (#2/#13). Preview only. */}
                <button type="button" onClick={order} className={buttonClass("money", "h-9 w-full justify-center")}>
                  Order · {gbp(basketTotal)}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
