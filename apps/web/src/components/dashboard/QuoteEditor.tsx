"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2, Pencil } from "@/lib/icons";
import { saveOfficialQuote, type ParsedPart } from "@/app/dashboard/quotes/actions";
import AmountInput from "./AmountInput";
import VoiceMaterials from "./VoiceMaterials";
import type { Quote, LineItem, Material } from "@/lib/types";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);
}

const FIELD =
  "w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none focus:border-ink/40";

/**
 * Build / edit the official quote on web (WEB-58). Line-item + materials editor
 * that writes the same official_quote shape the app reads; collapsed by default
 * so the read-only cards stay primary.
 */
export default function QuoteEditor({ jobId, seed }: { jobId: string; seed: Quote | null }) {
  const base: Quote = seed ?? {
    customer_name: "",
    job_summary: "",
    line_items: [],
    total_estimate_low: 0,
    total_estimate_high: 0,
    notes: "",
    urgency: "routine",
    timestamp: new Date().toISOString(),
    customer_description: "",
  };

  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState(base.job_summary ?? "");
  const [notes, setNotes] = useState(base.notes ?? "");
  const [items, setItems] = useState<LineItem[]>(base.line_items ?? []);
  const [materials, setMaterials] = useState<Material[]>(base.materials ?? []);
  const computed = useMemo(
    () =>
      items.reduce((s, i) => s + (Number(i.estimated_cost) || 0), 0) +
      materials.reduce((s, m) => s + (Number(m.estimated_cost) || 0), 0),
    [items, materials],
  );
  const [total, setTotal] = useState<number>(base.total_estimate_high || 0);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function setItem(idx: number, patch: Partial<LineItem>) {
    setItems((arr) => arr.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }
  function setMat(idx: number, patch: Partial<Material>) {
    setMaterials((arr) => arr.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  }

  function save() {
    const quote: Quote = {
      ...base,
      job_summary: summary.trim(),
      notes: notes.trim(),
      line_items: items
        .filter((i) => i.description.trim())
        .map((i) => ({
          description: i.description.trim(),
          estimated_hours: Number(i.estimated_hours) || 0,
          estimated_cost: Number(i.estimated_cost) || 0,
        })),
      materials: materials
        .filter((m) => m.name.trim())
        .map((m) => ({
          name: m.name.trim(),
          quantity: Number(m.quantity) || 0,
          estimated_cost: Number(m.estimated_cost) || 0,
        })),
      total_estimate_low: Number(total) || 0,
      total_estimate_high: Number(total) || 0,
      timestamp: base.timestamp || new Date().toISOString(),
    };
    setMsg(null);
    start(async () => {
      const { error } = await saveOfficialQuote(jobId, quote);
      if (error) setMsg({ ok: false, text: error });
      else {
        setMsg({ ok: true, text: "Official quote saved." });
        router.refresh();
      }
    });
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-[18px] py-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5"
      >
        <Pencil className="h-4 w-4" /> {seed?.line_items?.length ? "Edit official quote" : "Build official quote"}
      </button>
    );
  }

  return (
    <section className="rounded-[18px] border border-line bg-paper p-5">
      <h2 className="text-[13px] font-semibold text-ink">Official quote</h2>

      <label className="mt-3 block">
        <span className="text-[12px] text-faint">Summary</span>
        <textarea className={`${FIELD} mt-1`} rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} />
      </label>

      {/* Labour */}
      <p className="mt-4 text-[12px] text-faint">Labour</p>
      <div className="mt-1.5 space-y-2">
        {items.map((it, i) => (
          <div key={i} className="flex items-center gap-2">
            <input className={FIELD} placeholder="Description" value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} />
            <AmountInput className="w-16 shrink-0 rounded-lg border border-line bg-canvas px-2 py-2 text-right text-[13px] text-ink outline-none focus:border-ink/40" placeholder="hrs" value={it.estimated_hours} onChange={(n) => setItem(i, { estimated_hours: n })} />
            <AmountInput className="w-24 shrink-0 rounded-lg border border-line bg-canvas px-2 py-2 text-right text-[13px] text-ink outline-none focus:border-ink/40" placeholder="£" value={it.estimated_cost} onChange={(n) => setItem(i, { estimated_cost: n })} />
            <button onClick={() => setItems((arr) => arr.filter((_, x) => x !== i))} className="shrink-0 rounded-full p-2 text-faint hover:bg-ink/5 hover:text-red-600 transition-colors active:bg-ink/10" aria-label="Remove line">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      <button onClick={() => setItems((arr) => [...arr, { description: "", estimated_hours: 0, estimated_cost: 0 }])} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
        <Plus className="h-3.5 w-3.5" /> Add labour line
      </button>

      {/* Materials */}
      <p className="mt-4 text-[12px] text-faint">Materials</p>
      <div className="mt-1.5 space-y-2">
        {materials.map((m, i) => (
          <div key={i} className="flex items-center gap-2">
            <input className={FIELD} placeholder="Material" value={m.name} onChange={(e) => setMat(i, { name: e.target.value })} />
            <AmountInput className="w-16 shrink-0 rounded-lg border border-line bg-canvas px-2 py-2 text-right text-[13px] text-ink outline-none focus:border-ink/40" placeholder="qty" value={m.quantity} onChange={(n) => setMat(i, { quantity: n })} />
            <AmountInput className="w-24 shrink-0 rounded-lg border border-line bg-canvas px-2 py-2 text-right text-[13px] text-ink outline-none focus:border-ink/40" placeholder="£" value={m.estimated_cost} onChange={(n) => setMat(i, { estimated_cost: n })} />
            <button onClick={() => setMaterials((arr) => arr.filter((_, x) => x !== i))} className="shrink-0 rounded-full p-2 text-faint hover:bg-ink/5 hover:text-red-600 transition-colors active:bg-ink/10" aria-label="Remove material">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      <button onClick={() => setMaterials((arr) => [...arr, { name: "", quantity: 1, estimated_cost: 0 }])} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
        <Plus className="h-3.5 w-3.5" /> Add material
      </button>

      {/* WEB-299 — say the parts, AI adds them as priced lines (est_cost = unit × qty). */}
      <div className="mt-2.5">
        <VoiceMaterials
          onAdd={(items: ParsedPart[]) =>
            setMaterials((arr) => [
              ...arr,
              ...items.map((p) => ({
                name: p.name,
                quantity: p.quantity,
                estimated_cost: Math.round(p.unitPrice * p.quantity * 100) / 100,
              })),
            ])
          }
        />
      </div>

      <label className="mt-4 block">
        <span className="text-[12px] text-faint">Notes</span>
        <textarea className={`${FIELD} mt-1`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>

      {/* Total */}
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
        <div>
          <span className="text-[12px] text-faint">Quote total</span>
          {computed > 0 && computed !== total ? (
            <button onClick={() => setTotal(computed)} className="ml-2 text-[12px] text-muted hover:text-ink">
              use line total {gbp(computed)}
            </button>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          <span className="text-[13px] text-ink">£</span>
          <AmountInput className="w-28 rounded-lg border border-line bg-canvas px-2.5 py-2 text-right text-[13px] font-medium text-ink outline-none focus:border-ink/40" value={total} onChange={(n) => setTotal(n)} />
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button onClick={save} disabled={pending} className="flex h-[44px] items-center gap-2 rounded-full bg-primary px-5 text-[13px] font-medium text-white hover:bg-primary-hover disabled:opacity-60">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save official quote
        </button>
        <button onClick={() => setOpen(false)} className="text-[13px] text-muted hover:text-ink">Cancel</button>
        {msg ? <span className={`text-[13px] ${msg.ok ? "text-green-600" : "text-red-600"}`}>{msg.text}</span> : null}
      </div>
    </section>
  );
}
