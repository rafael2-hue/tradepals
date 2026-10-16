"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ChargingStation,
  Check,
  ChevronRight,
  Cube,
  Fan,
  Fire,
  Lightbulb,
  Minus,
  Nut,
  Plug,
  PlugsConnected,
  Plus,
  Search,
  ShieldCheck,
  Toolbox,
  X,
  type LucideIcon,
} from "@/lib/icons";
import {
  PARTS_CATALOGUE,
  isPerMetre,
  missingOptions,
  partLine,
  searchParts,
  startingChoice,
  type Part,
  type PartCategory,
} from "@/lib/parts-catalogue";
import { itemLine, type OrderItem } from "@/lib/branch-orders";
import { buttonClass } from "./Button";

const ICONS: Record<PartCategory["id"], LucideIcon> = {
  cable: PlugsConnected,
  protection: ShieldCheck,
  accessories: Plug,
  lighting: Lightbulb,
  containment: Cube,
  fixings: Nut,
  fire: Fire,
  heating: Fan,
  outdoor: ChargingStation,
  tools: Toolbox,
};

const HEADING = "mb-1 px-3 text-[12px] font-medium text-faint";
// The shared field, with room for the search icon and the clear button.
const SEARCH =
  "h-[38px] w-full rounded-lg border border-line bg-canvas pl-9 pr-10 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const QTY =
  "h-9 w-16 rounded-lg border border-line bg-paper px-2 text-center text-[13px] tabular-nums text-ink outline-none focus:border-ink/40";
const ROUND =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5 active:bg-ink/10 disabled:opacity-40";

type Open = { id: string; choice: Record<string, string>; qty: string };

/**
 * The parts catalogue inside the order form (founder, 16 Oct 2026: "I'd rather just
 * click a few buttons and find it"). Category → part → its size, rating or finish as
 * buttons → quantity → Add. What they order most sits on top ("Your usual"), search is
 * there for anyone who'd rather type, and anything not listed can go in as written.
 */
export default function PartsCatalogue({
  lines,
  usual,
  onAdd,
  onDone,
}: {
  lines: OrderItem[];
  usual: OrderItem[];
  onAdd: (item: OrderItem) => void;
  onDone: () => void;
}) {
  const [catId, setCatId] = useState<PartCategory["id"] | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Open | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const category = PARTS_CATALOGUE.find((c) => c.id === catId) ?? null;
  const query = q.trim();
  const hits = useMemo(() => (query ? searchParts(query) : []), [query]);

  const inOrder = (name: string) => lines.find((l) => l.name.toLowerCase() === name.toLowerCase())?.qty ?? 0;

  function flash(key: string) {
    setAdded(key);
    window.setTimeout(() => setAdded((k) => (k === key ? null : k)), 1600);
  }

  function toggle(part: Part, choice?: Record<string, string>) {
    setOpen((o) => (o?.id === part.id ? null : { id: part.id, choice: choice ?? startingChoice(part), qty: String(part.qty ?? 1) }));
  }

  // Switching between a drum and "per metre" changes what the quantity counts.
  function choose(part: Part, key: string, value: string) {
    setOpen((o) => {
      if (!o) return o;
      const choice = { ...o.choice, [key]: value };
      const was = isPerMetre(partLine(part, o.choice));
      const now = isPerMetre(partLine(part, choice));
      return { ...o, choice, qty: was === now ? o.qty : now ? String(part.qty && part.qty > 1 ? part.qty : 10) : "1" };
    });
  }

  function add(part: Part) {
    if (!open) return;
    const n = Number(open.qty);
    onAdd({ name: partLine(part, open.choice), qty: Number.isFinite(n) && n > 0 ? n : 1 });
    setOpen(null);
    flash(part.id);
  }

  function goTo(id: PartCategory["id"] | null) {
    setCatId(id);
    setOpen(null);
  }

  const row = (part: Part, sub?: string, choice?: Record<string, string>) => (
    <PartRow
      key={part.id}
      part={part}
      sub={sub ?? part.hint}
      state={open?.id === part.id ? open : null}
      justAdded={added === part.id}
      inOrder={inOrder}
      onToggle={() => toggle(part, choice)}
      onChoose={(k, v) => choose(part, k, v)}
      onQty={(qty) => setOpen((o) => (o ? { ...o, qty } : o))}
      onAdd={() => add(part)}
    />
  );

  return (
    <>
      <div className="space-y-6 p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input
            className={SEARCH}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(null);
            }}
            placeholder="Search parts"
            aria-label="Search parts"
            enterKeyHint="search"
            autoComplete="off"
          />
          {q ? (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-faint transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        {query ? (
          <section>
            <ul>{hits.map((h) => row(h.part, `${h.category.name} · ${h.group.name}`, h.choice))}</ul>
            <button
              type="button"
              onClick={() => {
                onAdd({ name: query.slice(0, 120), qty: 1 });
                flash(`typed:${query}`);
              }}
              className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-ink/5"
            >
              <span className="min-w-0 flex-1 truncate text-[14px] text-muted">
                {hits.length ? "Not here? Add " : "Nothing by that name. Add "}
                <span className="font-medium text-ink">&ldquo;{query}&rdquo;</span> as written
              </span>
              {added === `typed:${query}` ? <AddedTick /> : <Plus className="h-4 w-4 shrink-0 text-faint" />}
            </button>
          </section>
        ) : category ? (
          <section>
            <button type="button" onClick={() => goTo(null)} className={`${buttonClass("utility")} -ml-2`}>
              <ArrowLeft className="h-3.5 w-3.5" /> All parts
            </button>
            <h3 className="mt-3 px-3 text-[16px] font-semibold text-ink">{category.name}</h3>
            {category.groups.map((g) => (
              <div key={g.name} className="mt-5">
                <h4 className={HEADING}>{g.name}</h4>
                <ul>{g.parts.map((p) => row(p))}</ul>
              </div>
            ))}
          </section>
        ) : (
          <>
            {usual.length ? (
              <section>
                <h3 className={HEADING}>Your usual</h3>
                <ul>
                  {usual.map((u) => (
                    <li key={u.name}>
                      <button
                        type="button"
                        onClick={() => {
                          onAdd(u);
                          flash(`usual:${u.name}`);
                        }}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-ink/5"
                      >
                        <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{itemLine(u)}</span>
                        {added === `usual:${u.name}` ? <AddedTick /> : <Plus className="h-4 w-4 shrink-0 text-faint" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section>
              {usual.length ? <h3 className={HEADING}>All parts</h3> : null}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PARTS_CATALOGUE.map((c) => {
                  const Icon = ICONS[c.id];
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => goTo(c.id)}
                      className="flex min-h-[64px] items-center gap-3 rounded-lg border border-line bg-paper px-3 py-3 text-left transition-colors hover:bg-ink/5"
                    >
                      <Icon className="h-5 w-5 shrink-0 text-ink" />
                      <span className="text-[13.5px] font-medium leading-snug text-ink">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>

      <div className="sticky bottom-0 flex items-center gap-2 border-t border-line bg-paper px-5 py-3">
        <span className="mr-auto text-[12px] text-faint">
          {lines.length ? `${lines.length} ${lines.length === 1 ? "part" : "parts"} in this order` : "Nothing added yet"}
        </span>
        <button type="button" onClick={onDone} className={buttonClass("primary")}>
          Done
        </button>
      </div>
    </>
  );
}

function AddedTick() {
  return (
    <span className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-emerald-600">
      <Check className="h-3.5 w-3.5" /> Added
    </span>
  );
}

function PartRow({
  part,
  sub,
  state,
  justAdded,
  inOrder,
  onToggle,
  onChoose,
  onQty,
  onAdd,
}: {
  part: Part;
  sub?: string;
  state: Open | null;
  justAdded: boolean;
  inOrder: (name: string) => number;
  onToggle: () => void;
  onChoose: (key: string, value: string) => void;
  onQty: (qty: string) => void;
  onAdd: () => void;
}) {
  const line = state ? partLine(part, state.choice) : "";
  const missing = state ? missingOptions(part, state.choice) : [];
  const metres = state ? isPerMetre(line) : false;
  const step = metres ? 5 : 1;
  const n = state ? Number(state.qty) || 0 : 0;
  const already = state && !missing.length ? inOrder(line) : 0;

  return (
    <li className={state ? "rounded-lg bg-canvas" : undefined}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!!state}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-ink/5"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-medium text-ink">{part.name}</span>
          {sub ? <span className="block truncate text-[12px] text-faint">{sub}</span> : null}
        </span>
        {justAdded ? (
          <AddedTick />
        ) : (
          <ChevronRight className={`h-4 w-4 shrink-0 text-faint transition-transform ${state ? "rotate-90" : ""}`} />
        )}
      </button>

      {state ? (
        <div className="px-3 pb-4">
          {(part.options ?? []).map((o) => (
            <div key={o.key} className="mt-2">
              <p className="mb-1.5 text-[12px] font-medium text-faint">{o.label}</p>
              <div className="flex flex-wrap gap-1.5">
                {o.values.map((v) => {
                  const on = state.choice[o.key] === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onChoose(o.key, v)}
                      className={`rounded-md border px-2.5 py-1.5 text-[13px] transition-colors ${
                        on ? "border-ink/50 bg-paper font-medium text-ink" : "border-line text-muted hover:bg-ink/5 hover:text-ink"
                      }`}
                    >
                      {v}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => onQty(String(Math.max(1, n - step)))} disabled={n <= 1} aria-label="Fewer" className={ROUND}>
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                className={QTY}
                value={state.qty}
                inputMode="decimal"
                aria-label={metres ? "Metres" : "Quantity"}
                onChange={(e) => onQty(e.target.value.replace(/[^0-9.]/g, ""))}
              />
              <button type="button" onClick={() => onQty(String(n + step))} aria-label="More" className={ROUND}>
                <Plus className="h-3.5 w-3.5" />
              </button>
              {metres ? <span className="ml-1 text-[13px] text-muted">metres</span> : null}
            </div>
            <button type="button" onClick={onAdd} disabled={!!missing.length} className={`${buttonClass("primary")} ml-auto`}>
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <p className="mt-2 text-[12px] text-faint">
            {missing.length
              ? `Choose the ${missing.map((o) => o.label.toLowerCase()).join(" and ")}`
              : `${line}${already ? ` · ${already} already in this order` : ""}`}
          </p>
        </div>
      ) : null}
    </li>
  );
}
