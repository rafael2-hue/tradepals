"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Mic, Square, Sparkles, Plus, Trash2, Loader2 } from "lucide-react";
import { useMicRecorder, type AudioCapture } from "@/lib/useMicRecorder";
import { generateInvoiceDraft, createInvoice } from "@/app/dashboard/invoices/actions";

type Line = { description: string; estimated_cost: number };

const FIELD =
  "h-[42px] w-full rounded-lg border border-line bg-canvas px-3 text-[14px] text-ink outline-none focus:border-brand-400 focus:bg-paper";
const LABEL = "text-[12px] text-faint";

/** Originate an invoice on the web (WEB-72): customer + voice/AI autofill +
 *  manual line items → create_guest_job + invoice_amount; send via WEB-51. */
export default function NewInvoice() {
  const router = useRouter();
  const mic = useMicRecorder();
  const [c, setC] = useState({ name: "", phone: "", email: "" });
  const [description, setDescription] = useState("");
  const [summary, setSummary] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [amount, setAmount] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [saving, startSave] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function generate(audio?: AudioCapture) {
    setError(null);
    setGenerating(true);
    const res = await generateInvoiceDraft({
      name: c.name,
      description,
      audioBase64: audio?.base64,
      audioMime: audio?.mime,
    });
    setGenerating(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSummary(res.draft.summary || "");
    setLines(res.draft.lineItems || []);
    if (res.draft.amount) setAmount(res.draft.amount);
  }

  async function micToggle() {
    if (mic.recording) {
      const audio = await mic.stop();
      if (audio) await generate(audio);
      else setError("No audio captured — try again or type it.");
    } else {
      setError(null);
      mic.start();
    }
  }

  function setLine(i: number, patch: Partial<Line>) {
    setLines((arr) => arr.map((l, x) => (x === i ? { ...l, ...patch } : l)));
  }

  const canSave = c.name.trim().length > 0 && amount > 0;

  function save() {
    setError(null);
    startSave(async () => {
      const res = await createInvoice({
        name: c.name,
        phone: c.phone,
        email: c.email,
        amount: Number(amount) || 0,
        summary: summary.trim(),
        lineItems: lines.filter((l) => l.description.trim()),
      });
      if (res.error) setError(res.error);
      else if (res.jobId) router.push(`/dashboard/invoices/${res.jobId}`);
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
        <h2 className="text-[15px] font-semibold text-ink">Customer</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1"><span className={LABEL}>Name</span><input className={FIELD} value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className={LABEL}>Phone</span><input className={FIELD} value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className={LABEL}>Email</span><input className={FIELD} type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} /></label>
        </div>
      </section>

      <section className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
        <h2 className="text-[15px] font-semibold text-ink">What's the invoice for?</h2>
        <p className="mt-0.5 text-[13px] text-faint">Type it or record a voice note — AI fills the amount + line items, then edit.</p>
        <textarea
          className={`${FIELD} mt-3 h-auto py-2.5`}
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Supplied and fitted a new consumer unit, half a day's labour — £480"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <button onClick={() => generate()} disabled={generating || mic.recording} className="inline-flex h-[42px] items-center gap-2 rounded-full bg-brand-500 px-4 text-[14px] font-medium text-white hover:bg-brand-600 disabled:opacity-60">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Autofill with AI
          </button>
          {mic.supported ? (
            <button onClick={micToggle} disabled={generating} className={`inline-flex h-[42px] items-center gap-2 rounded-full border px-4 text-[14px] font-medium disabled:opacity-60 ${mic.recording ? "border-red-300 bg-red-50 text-red-700" : "border-line bg-paper text-ink hover:bg-canvas"}`}>
              {mic.recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {mic.recording ? "Stop & autofill" : "Record voice"}
            </button>
          ) : null}
          {generating ? <span className="text-[13px] text-faint">Thinking…</span> : null}
        </div>
        {mic.error ? <p className="mt-2 text-[13px] text-red-600">{mic.error}</p> : null}
      </section>

      <section className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
        <h2 className="text-[15px] font-semibold text-ink">Invoice</h2>
        <label className="mt-3 block">
          <span className={LABEL}>Summary</span>
          <textarea className={`${FIELD} mt-1 h-auto py-2`} rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} />
        </label>

        <p className="mt-4 text-[12px] uppercase tracking-wide text-faint">Line items</p>
        <div className="mt-1.5 space-y-2">
          {lines.map((l, i) => (
            <div key={i} className="flex items-center gap-2">
              <input className={FIELD} placeholder="Description" value={l.description} onChange={(e) => setLine(i, { description: e.target.value })} />
              <input className="h-[42px] w-28 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[14px] text-ink outline-none focus:border-brand-400" placeholder="£" inputMode="decimal" value={l.estimated_cost || ""} onChange={(e) => setLine(i, { estimated_cost: Number(e.target.value) })} />
              <button onClick={() => setLines((arr) => arr.filter((_, x) => x !== i))} className="shrink-0 rounded-lg p-2 text-faint hover:bg-canvas hover:text-red-600" aria-label="Remove line"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <button onClick={() => setLines((a) => [...a, { description: "", estimated_cost: 0 }])} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-600 hover:underline"><Plus className="h-3.5 w-3.5" /> Add line</button>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <span className={LABEL}>Invoice total</span>
          <span className="flex items-center gap-1">
            <span className="text-[15px] text-ink">£</span>
            <input className="h-[42px] w-32 rounded-lg border border-line bg-canvas px-2.5 text-right text-[16px] font-semibold text-ink outline-none focus:border-brand-400" inputMode="decimal" value={amount || ""} onChange={(e) => setAmount(Number(e.target.value))} />
          </span>
        </div>
      </section>

      <div className="flex items-center gap-3">
        <button onClick={save} disabled={saving || !canSave} className="flex h-[46px] items-center gap-2 rounded-full bg-brand-500 px-6 text-[15px] font-medium text-white hover:bg-brand-600 disabled:opacity-50">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Create invoice
        </button>
        <span className="text-[13px] text-faint">Then send or mark paid from the invoice.</span>
        {error ? <span className="text-[13px] text-red-600">{error}</span> : null}
      </div>
    </div>
  );
}
