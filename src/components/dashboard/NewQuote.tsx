"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Mic, Square, Sparkles, Plus, Trash2, Loader2 } from "@/lib/icons";
import { useMicRecorder, type AudioCapture } from "@/lib/useMicRecorder";
import { generateQuoteDraft, createQuote } from "@/app/dashboard/quotes/actions";
import type { LineItem, Material } from "@/lib/types";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);
}

const FIELD =
  "h-[42px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper";
const LABEL = "text-[12px] text-faint";

/** Originate a quote on the web (WEB-71): customer + AI/voice generate + manual
 *  line-item editor → create_guest_job. */
export default function NewQuote({
  initial,
}: {
  // Pre-fill from an inbound email (WEB-190) — sender → customer, subject/body → description.
  initial?: { name?: string; email?: string; phone?: string; address?: string; description?: string };
} = {}) {
  const router = useRouter();
  const mic = useMicRecorder();
  const [c, setC] = useState({
    name: initial?.name ?? "",
    phone: initial?.phone ?? "",
    email: initial?.email ?? "",
    address: initial?.address ?? "",
  });
  const [description, setDescription] = useState(initial?.description ?? "");
  const [summary, setSummary] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<LineItem[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [total, setTotal] = useState(0);
  const [urgency, setUrgency] = useState("routine");
  const [generating, setGenerating] = useState(false);
  const [saving, startSave] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function generate(audio?: AudioCapture) {
    setError(null);
    setGenerating(true);
    const res = await generateQuoteDraft({
      ...c,
      description,
      audioBase64: audio?.base64,
      audioMime: audio?.mime,
    });
    setGenerating(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    const q = res.quote;
    setSummary(q.job_summary || "");
    setNotes(q.notes || "");
    setItems(q.line_items || []);
    setMaterials(q.materials || []);
    setTotal(q.total_estimate_high || q.total_estimate_low || 0);
    setUrgency(q.urgency || "routine");
  }

  async function micToggle() {
    if (mic.recording) {
      const audio = await mic.stop();
      if (audio) await generate(audio);
      else setError("No audio captured — try again or type the description.");
    } else {
      setError(null);
      mic.start();
    }
  }

  function setItem(i: number, patch: Partial<LineItem>) {
    setItems((arr) => arr.map((it, x) => (x === i ? { ...it, ...patch } : it)));
  }
  function setMat(i: number, patch: Partial<Material>) {
    setMaterials((arr) => arr.map((m, x) => (x === i ? { ...m, ...patch } : m)));
  }

  const canSave = c.name.trim().length > 0 && (items.length > 0 || total > 0);

  function save() {
    setError(null);
    startSave(async () => {
      const res = await createQuote({
        name: c.name,
        phone: c.phone,
        email: c.email,
        quote: {
          customer_name: c.name.trim() || "Customer",
          customer_address: c.address.trim() || undefined,
          job_summary: summary.trim(),
          line_items: items
            .filter((i) => i.description.trim())
            .map((i) => ({
              description: i.description.trim(),
              estimated_hours: Number(i.estimated_hours) || 0,
              estimated_cost: Number(i.estimated_cost) || 0,
            })),
          materials: materials
            .filter((m) => m.name.trim())
            .map((m) => ({ name: m.name.trim(), quantity: Number(m.quantity) || 0, estimated_cost: Number(m.estimated_cost) || 0 })),
          total_estimate_low: Number(total) || 0,
          total_estimate_high: Number(total) || 0,
          notes: notes.trim(),
          urgency,
          timestamp: new Date().toISOString(),
          customer_description: description.trim(),
        },
      });
      if (res.error) setError(res.error);
      else if (res.jobId) router.push(`/dashboard/quotes/${res.jobId}`);
    });
  }

  return (
    <div className="space-y-5">
      {/* Customer */}
      <section className="rounded-[18px] border border-line bg-paper p-5">
        <h2 className="text-[13px] font-semibold text-ink">Customer</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1"><span className={LABEL}>Name</span><input className={FIELD} value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className={LABEL}>Phone</span><input className={FIELD} value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className={LABEL}>Email</span><input className={FIELD} type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className={LABEL}>Address</span><input className={FIELD} value={c.address} onChange={(e) => setC({ ...c, address: e.target.value })} /></label>
        </div>
      </section>

      {/* Describe + AI/voice */}
      <section className="rounded-[18px] border border-line bg-paper p-5">
        <h2 className="text-[13px] font-semibold text-ink">Describe the job</h2>
        <p className="mt-0.5 text-[13px] text-faint">Type it or record a voice note — AI drafts the line items, then edit below.</p>
        <textarea
          className={`${FIELD} mt-3 h-auto py-2.5`}
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Replace consumer unit + add two double sockets in the kitchen"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => generate()}
            disabled={generating || mic.recording}
            className="inline-flex h-[42px] items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-white hover:bg-ink-700 disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Generate with AI
          </button>
          {mic.supported ? (
            <button
              onClick={micToggle}
              disabled={generating}
              className={`inline-flex h-[42px] items-center gap-2 rounded-full border px-4 text-[13px] font-medium disabled:opacity-60 ${
                mic.recording ? "border-red-300 bg-red-50 text-red-700" : "border-line bg-paper text-ink hover:bg-canvas"
              }`}
            >
              {mic.recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {mic.recording ? "Stop & generate" : "Record voice"}
            </button>
          ) : null}
          {generating ? <span className="text-[13px] text-faint">Thinking…</span> : null}
        </div>
        {mic.error ? <p className="mt-2 text-[13px] text-red-600">{mic.error}</p> : null}
      </section>

      {/* Line-item editor */}
      <section className="rounded-[18px] border border-line bg-paper p-5">
        <h2 className="text-[13px] font-semibold text-ink">Quote</h2>
        <label className="mt-3 block">
          <span className={LABEL}>Summary</span>
          <textarea className={`${FIELD} mt-1 h-auto py-2`} rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} />
        </label>

        <p className="mt-4 text-[12px] text-faint">Labour</p>
        <div className="mt-1.5 space-y-2">
          {items.map((it, i) => (
            <div key={i} className="flex items-center gap-2">
              <input className={FIELD} placeholder="Description" value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} />
              <input className="h-[42px] w-16 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-brand-400" placeholder="hrs" inputMode="decimal" value={it.estimated_hours || ""} onChange={(e) => setItem(i, { estimated_hours: Number(e.target.value) })} />
              <input className="h-[42px] w-24 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-brand-400" placeholder="£" inputMode="decimal" value={it.estimated_cost || ""} onChange={(e) => setItem(i, { estimated_cost: Number(e.target.value) })} />
              <button onClick={() => setItems((arr) => arr.filter((_, x) => x !== i))} className="shrink-0 rounded-lg p-2 text-faint hover:bg-canvas hover:text-red-600" aria-label="Remove line"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <button onClick={() => setItems((a) => [...a, { description: "", estimated_hours: 0, estimated_cost: 0 }])} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-600 hover:underline"><Plus className="h-3.5 w-3.5" /> Add labour line</button>

        <p className="mt-4 text-[12px] text-faint">Materials</p>
        <div className="mt-1.5 space-y-2">
          {materials.map((m, i) => (
            <div key={i} className="flex items-center gap-2">
              <input className={FIELD} placeholder="Material" value={m.name} onChange={(e) => setMat(i, { name: e.target.value })} />
              <input className="h-[42px] w-16 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-brand-400" placeholder="qty" inputMode="numeric" value={m.quantity || ""} onChange={(e) => setMat(i, { quantity: Number(e.target.value) })} />
              <input className="h-[42px] w-24 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-brand-400" placeholder="£" inputMode="decimal" value={m.estimated_cost || ""} onChange={(e) => setMat(i, { estimated_cost: Number(e.target.value) })} />
              <button onClick={() => setMaterials((arr) => arr.filter((_, x) => x !== i))} className="shrink-0 rounded-lg p-2 text-faint hover:bg-canvas hover:text-red-600" aria-label="Remove material"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <button onClick={() => setMaterials((a) => [...a, { name: "", quantity: 1, estimated_cost: 0 }])} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-600 hover:underline"><Plus className="h-3.5 w-3.5" /> Add material</button>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <span className={LABEL}>Quote total</span>
          <span className="flex items-center gap-1">
            <span className="text-[13px] text-ink">£</span>
            <input className="h-[42px] w-28 rounded-lg border border-line bg-canvas px-2.5 text-right text-[13px] font-medium text-ink outline-none focus:border-brand-400" inputMode="decimal" value={total || ""} onChange={(e) => setTotal(Number(e.target.value))} />
          </span>
        </div>
      </section>

      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={saving || !canSave}
          className="flex h-[46px] items-center gap-2 rounded-full bg-ink px-6 text-[13px] font-medium text-white hover:bg-ink-700 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Create quote
        </button>
        <span className="text-[13px] text-faint">Total {gbp(Number(total) || 0)}</span>
        {error ? <span className="text-[13px] text-red-600">{error}</span> : null}
      </div>
    </div>
  );
}
