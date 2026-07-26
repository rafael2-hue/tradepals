"use client";

import { useMemo, useState } from "react";
import { Mic, Square, Sparkles, Plus, Trash2, Truck, Check } from "@/lib/icons";
import { buttonClass } from "./Button";

/**
 * Part Ordering — FRONT-END PREVIEW (WEB-486, phase 1).
 *
 * The whole ordering flow on one canvas: describe materials by voice → an AI-extracted
 * editable materials list → a wholesaler price comparison → a cart with delivery choice
 * → a sample order-tracking timeline. Rendered both as the standalone Workspace "Parts"
 * page and as the job-detail "Parts" tab (same panel, `scope` only tweaks the intro).
 *
 * ⚠️ EVERYTHING HERE IS PLACEHOLDER. No backend, DB, edge function or external call —
 * prices, stock, suppliers and tracking are in-file sample data. Record-voice / Autofill
 * are visual only (no mic, no AI). See the banner at the top of the view.
 *
 * Design: one canvas, no inner content cards (CLAUDE.md #17); borderless tables (#7);
 * near-square radius (#8); onyx primaries, blue money-only (#2/#13) — the Order button is
 * the only blue because it moves money. Tokens are theme-aware (#14).
 */

type Material = { id: string; description: string; qty: string; unit: string };
type StockTone = "green" | "orange";
type Supplier = {
  id: string;
  name: string;
  note: string;
  price: number;
  stock: string;
  stockTone: StockTone;
  eta: string;
  sponsored?: boolean;
};

const SECTION = "text-[13px] font-semibold text-ink";
const SUBLABEL = "text-[11.5px] font-medium text-faint";
const INPUT =
  "w-full rounded-md bg-canvas px-2 py-1.5 text-[13px] text-ink outline-none transition-shadow focus:ring-1 focus:ring-line";
// Tool voice/AI affordance — mirrors ToolAssist's PILL (not blue, near-square #8).
const TOOL_BTN =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium shadow-button transition-colors disabled:opacity-60";

const UNITS = ["m", "each", "box", "roll", "pack", "kg"];

const SAMPLE_MATERIALS: Material[] = [
  { id: "m1", description: "100m 2.5mm² Twin & Earth cable", qty: "1", unit: "roll" },
  { id: "m2", description: "10-way dual-RCD consumer unit", qty: "1", unit: "each" },
  { id: "m3", description: "6W LED downlight (warm white)", qty: "6", unit: "each" },
  { id: "m4", description: "45A cooker switch with neon", qty: "1", unit: "each" },
  { id: "m5", description: "Double socket, white moulded", qty: "8", unit: "each" },
];

const SAMPLE_SUPPLIERS: Supplier[] = [
  {
    id: "voltage",
    name: "Voltage Wholesale",
    note: "Local independent · trade counter · 1.2 mi",
    price: 344.75,
    stock: "In stock",
    stockTone: "green",
    eta: "Collect today",
  },
  {
    id: "cef",
    name: "CEF",
    note: "Trade counter · 2.1 mi",
    price: 348.2,
    stock: "In stock",
    stockTone: "green",
    eta: "Collect today · next-day delivery",
    sponsored: true,
  },
  {
    id: "city",
    name: "City Electrical Factors",
    note: "Trade counter · 3.4 mi",
    price: 352.9,
    stock: "In stock",
    stockTone: "green",
    eta: "Next-day delivery",
  },
  {
    id: "screwfix",
    name: "Screwfix",
    note: "Click & collect · 0.8 mi",
    price: 361.4,
    stock: "Low stock",
    stockTone: "orange",
    eta: "Collect in 5 min",
  },
];

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
}

function uid(): string {
  return `m${Math.random().toString(36).slice(2, 8)}`;
}

export default function PartsPanel({ scope = "workspace" }: { scope?: "workspace" | "job" }) {
  const [materials, setMaterials] = useState<Material[]>(SAMPLE_MATERIALS);
  const [note, setNote] = useState("");
  const [recording, setRecording] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [selected, setSelected] = useState<string>("cef");
  const [delivery, setDelivery] = useState<"site" | "branch">("site");
  const [placed, setPlaced] = useState(false);

  const cheapestId = useMemo(
    () => SAMPLE_SUPPLIERS.reduce((a, b) => (b.price < a.price ? b : a)).id,
    [],
  );
  const chosen = SAMPLE_SUPPLIERS.find((s) => s.id === selected) ?? SAMPLE_SUPPLIERS[0];
  const subtotal = chosen.price;
  const vat = subtotal * 0.2;
  const total = subtotal + vat;
  const itemCount = materials.reduce((n, m) => n + (Number(m.qty) || 0), 0);

  // Record voice / Autofill are VISUAL ONLY in this preview (no mic, no AI call).
  function toggleRecord() {
    setRecording((r) => !r);
  }
  function autofill() {
    setThinking(true);
    setRecording(false);
    // Simulate the AI populating the list from the spoken/typed note.
    window.setTimeout(() => {
      setMaterials((cur) => (cur.length ? cur : SAMPLE_MATERIALS));
      setThinking(false);
    }, 650);
  }

  function updateMaterial(id: string, patch: Partial<Material>) {
    setMaterials((cur) => cur.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }
  function removeMaterial(id: string) {
    setMaterials((cur) => cur.filter((m) => m.id !== id));
  }
  function addMaterial() {
    setMaterials((cur) => [...cur, { id: uid(), description: "", qty: "1", unit: "each" }]);
  }

  const trackingSteps = useMemo(
    () => [
      { label: "Order placed", detail: `Basket sent to ${chosen.name} trade counter`, state: "done" as const },
      { label: "Confirmed by supplier", detail: `${chosen.name} confirmed stock and price`, state: "done" as const },
      { label: "Picking & packing", detail: "Trade counter preparing your order", state: "current" as const },
      delivery === "site"
        ? { label: "Out for delivery", detail: "Van assigned · ETA tomorrow AM", state: "todo" as const }
        : { label: "Ready for collection", detail: "Waiting at the trade counter", state: "todo" as const },
      delivery === "site"
        ? { label: "Delivered to site", detail: "Signed for on site", state: "todo" as const }
        : { label: "Collected", detail: "Picked up from branch", state: "todo" as const },
    ],
    [chosen.name, delivery],
  );

  return (
    <div className="max-w-[95ch] space-y-9 pb-6">
      {/* ── Preview banner — honest that nothing is live ──────────────────── */}
      <div className="flex items-start gap-2.5 rounded-md border border-line bg-canvas px-3.5 py-3">
        <Truck className="mt-0.5 h-4 w-4 shrink-0 text-faint" aria-hidden />
        <div>
          <p className="text-[12.5px] font-medium text-ink">Preview — ordering back-end coming soon</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
            Prices, stock, suppliers and tracking below are sample data. Voice capture, AI autofill
            and ordering are not wired up yet — nothing here places a real order.
          </p>
        </div>
      </div>

      {/* ── 1 · Add materials by voice ────────────────────────────────────── */}
      <section>
        <h3 className={SECTION}>Add materials</h3>
        <p className="mt-0.5 text-[12px] text-muted">
          {scope === "job"
            ? "Describe the materials this job needs — SPARK turns it into an ordered list."
            : "Describe the materials you need and SPARK turns them into an ordered list."}
        </p>
        <div className="mt-3">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Describe the materials… e.g. a roll of 2.5 twin and earth, a 10-way dual-RCD board, six warm-white downlights"
            className={`${INPUT} resize-none leading-relaxed`}
          />
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleRecord}
              className={`${TOOL_BTN} ${recording ? "bg-red-50 text-red-700" : "bg-paper text-muted hover:text-ink"}`}
            >
              {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              {recording ? "Stop" : "Record voice"}
            </button>
            <button
              type="button"
              onClick={autofill}
              disabled={thinking}
              className={`${TOOL_BTN} bg-paper text-muted hover:text-ink`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {thinking ? "Thinking…" : "Autofill with AI"}
            </button>
            {recording ? (
              <span className="text-[11.5px] text-red-600">Listening… (preview)</span>
            ) : null}
          </div>
        </div>
      </section>

      {/* ── 2 · AI materials list (editable) ──────────────────────────────── */}
      <section>
        <div className="flex items-center justify-between gap-3">
          <h3 className={SECTION}>Materials list</h3>
          <span className="text-[11.5px] text-faint">{materials.length} lines · extracted by AI</span>
        </div>

        <div className="mt-3">
          <div className="grid grid-cols-[1fr_84px_104px_32px] gap-2 px-1 pb-1.5">
            <span className={SUBLABEL}>Description</span>
            <span className={SUBLABEL}>Qty</span>
            <span className={SUBLABEL}>Unit</span>
            <span className="sr-only">Remove</span>
          </div>

          {materials.map((m) => (
            <div
              key={m.id}
              className="grid grid-cols-[1fr_84px_104px_32px] items-center gap-2 rounded-md px-1 py-1 transition-colors hover:bg-canvas"
            >
              <input
                value={m.description}
                onChange={(e) => updateMaterial(m.id, { description: e.target.value })}
                placeholder="Item description"
                className={INPUT}
              />
              <input
                value={m.qty}
                inputMode="numeric"
                onChange={(e) => updateMaterial(m.id, { qty: e.target.value.replace(/[^\d.]/g, "") })}
                className={`${INPUT} text-right tabular-nums`}
              />
              <select
                value={m.unit}
                onChange={(e) => updateMaterial(m.id, { unit: e.target.value })}
                className={INPUT}
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => removeMaterial(m.id)}
                title="Remove line"
                aria-label="Remove line"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-faint transition-colors hover:bg-canvas hover:text-ink"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          <button type="button" onClick={addMaterial} className={buttonClass("utility", "mt-3")}>
            <Plus className="h-3.5 w-3.5" /> Add item
          </button>
        </div>
      </section>

      {/* ── 3 · Wholesaler price comparison ───────────────────────────────── */}
      <section>
        <div className="flex items-center justify-between gap-3">
          <h3 className={SECTION}>Compare wholesalers</h3>
          <span className="text-[11.5px] text-faint">Whole basket · {itemCount} items</span>
        </div>
        <p className="mt-0.5 text-[12px] text-muted">Prices across nearby suppliers. Pick where to order.</p>

        <div className="mt-3 space-y-2">
          {SAMPLE_SUPPLIERS.map((s) => {
            const on = s.id === selected;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelected(s.id)}
                aria-pressed={on}
                className={`flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors ${
                  on ? "border-ink bg-canvas" : "border-line bg-paper hover:bg-canvas"
                }`}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    on ? "border-ink bg-ink text-paper" : "border-line"
                  }`}
                  aria-hidden
                >
                  {on ? <Check className="h-2.5 w-2.5" /> : null}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[13px] font-medium text-ink">{s.name}</span>
                    {s.sponsored ? (
                      <span className="rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-faint">
                        Sponsored
                      </span>
                    ) : null}
                    {s.id === cheapestId ? (
                      <span className="text-[10.5px] font-medium text-green-600">Best price</span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block truncate text-[11.5px] text-muted">{s.note}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                    <span className={`h-1.5 w-1.5 rounded-full ${s.stockTone === "green" ? "bg-green-600" : "bg-amber-600"}`} aria-hidden />
                    <span className={s.stockTone === "green" ? "text-green-600" : "text-amber-600"}>{s.stock}</span>
                    <span className="text-faint">· {s.eta}</span>
                  </span>
                </span>

                <span className="shrink-0 text-right">
                  <span className="block text-[15px] font-semibold tabular-nums text-ink">{gbp(s.price)}</span>
                  <span className="block text-[10.5px] text-faint">ex VAT</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── 4 · Cart & order ──────────────────────────────────────────────── */}
      <section>
        <h3 className={SECTION}>Cart</h3>

        <div className="mt-3 max-w-md space-y-3">
          {/* Delivery choice — segmented, neutral (grey highlight, not blue #2). */}
          <div>
            <span className={SUBLABEL}>Fulfilment</span>
            <div className="mt-1.5 inline-flex rounded-md bg-canvas p-0.5">
              {(
                [
                  { key: "site", label: "Deliver to site" },
                  { key: "branch", label: "Collect from branch" },
                ] as const
              ).map((opt) => {
                const on = delivery === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setDelivery(opt.key)}
                    aria-pressed={on}
                    className={`rounded-md px-3 py-1 text-[12px] font-medium transition-colors ${
                      on ? "bg-paper text-ink shadow-button" : "text-muted hover:text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 pt-1 text-[13px]">
            <Row label="Supplier" value={chosen.name} />
            <Row label={`Items (${itemCount})`} value={gbp(subtotal)} />
            <Row label="Fulfilment" value={delivery === "site" ? "Delivery to site" : "Branch collection"} />
            <Row label="VAT (20%)" value={gbp(vat)} />
            <div className="flex items-center justify-between border-t border-line pt-2 text-[14px] font-semibold text-ink">
              <span>Total</span>
              <span className="tabular-nums">{gbp(total)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {/* Money action → blue is allowed (#2/#13); it is a preview so it never
                places a real order — it only reveals the sample tracking below. */}
            <button
              type="button"
              onClick={() => setPlaced(true)}
              className={buttonClass("money")}
            >
              <Truck className="h-3.5 w-3.5" /> {placed ? "Order placed" : `Order · ${gbp(total)}`}
            </button>
            <span className="text-[11.5px] text-faint">Preview — no real order is placed.</span>
          </div>
        </div>
      </section>

      {/* ── 5 · Order tracking (sample) ───────────────────────────────────── */}
      <section>
        <div className="flex items-center justify-between gap-3">
          <h3 className={SECTION}>Order tracking</h3>
          <span className="text-[11.5px] text-faint">Sample · {chosen.name}</span>
        </div>
        {placed ? (
          <p className="mt-0.5 text-[12px] text-green-600">Order placed (preview) — follow it below.</p>
        ) : null}

        <ol className="mt-3.5 space-y-0">
          {trackingSteps.map((step, i) => {
            const last = i === trackingSteps.length - 1;
            return (
              <li key={step.label} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                      step.state === "done"
                        ? "bg-green-600 text-white"
                        : step.state === "current"
                          ? "border-2 border-amber-600 bg-paper"
                          : "border border-line bg-paper"
                    }`}
                    aria-hidden
                  >
                    {step.state === "done" ? <Check className="h-2.5 w-2.5" /> : null}
                  </span>
                  {!last ? (
                    <span className={`w-px flex-1 ${step.state === "done" ? "bg-green-600/40" : "bg-line"}`} />
                  ) : null}
                </div>
                <div className={`pb-4 ${last ? "pb-0" : ""}`}>
                  <p
                    className={`text-[13px] font-medium ${
                      step.state === "todo" ? "text-muted" : "text-ink"
                    }`}
                  >
                    {step.label}
                    {step.state === "current" ? (
                      <span className="ml-2 text-[11px] font-normal text-amber-600">In progress</span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-faint">{step.detail}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted">{label}</span>
      <span className="tabular-nums font-medium text-ink">{value}</span>
    </div>
  );
}
