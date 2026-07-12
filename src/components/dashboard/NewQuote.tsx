"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2 } from "@/lib/icons";
import { generateQuoteDraft, createQuote } from "@/app/dashboard/quotes/actions";
import { toast } from "@/lib/toast";
import Page from "./Page";
import { ToolAssistButtons, useRegisterToolAssist, type ToolAssistInput, type ToolAssistResult } from "./ToolAssist";
import AmountInput from "./AmountInput";
import type { LineItem, Material } from "@/lib/types";

const FIELD =
  "h-[42px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper";
const LABEL = "text-[12px] text-faint";

// Header action pill (rule #16 · #13) — primary (non-money) = onyx.
const HBTN_PRIMARY =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-ink px-3 text-[12px] font-medium text-paper hover:bg-ink-700 disabled:opacity-50";

/** Originate a quote on the web (WEB-71): customer + AI/voice generate + manual
 *  line-item editor → create_guest_job. */
export default function NewQuote({
  initial,
}: {
  // Pre-fill from an inbound email (WEB-190) — sender → customer, subject/body → description.
  initial?: { name?: string; email?: string; phone?: string; address?: string; description?: string };
} = {}) {
  const router = useRouter();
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
  const [saving, startSave] = useTransition();

  // WEB-369 — the header's Record voice / Autofill with AI cluster drafts the quote from
  // the spoken/typed description. WEB-375: no Scan/Photo (a quote has no artifact to shoot).
  const autofill = async (input: ToolAssistInput): Promise<ToolAssistResult> => {
    const res = await generateQuoteDraft({
      ...c,
      description,
      audioBase64: input.audioBase64,
      audioMime: input.audioMime,
    });
    if (res.ok) {
      const q = res.quote;
      setSummary(q.job_summary || "");
      setNotes(q.notes || "");
      setItems(q.line_items || []);
      setMaterials(q.materials || []);
      setTotal(q.total_estimate_high || q.total_estimate_low || 0);
      setUrgency(q.urgency || "routine");
    }
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  };
  // WEB-375 — Quote has no physical artifact to photograph: voice + AI only, no Scan.
  useRegisterToolAssist(autofill, { camera: false });

  function setItem(i: number, patch: Partial<LineItem>) {
    setItems((arr) => arr.map((it, x) => (x === i ? { ...it, ...patch } : it)));
  }
  function setMat(i: number, patch: Partial<Material>) {
    setMaterials((arr) => arr.map((m, x) => (x === i ? { ...m, ...patch } : m)));
  }

  const canSave = c.name.trim().length > 0 && (items.length > 0 || total > 0);

  function save() {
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
      if (res.error) toast.error(res.error);
      else if (res.jobId) {
        toast.success("Quote created");
        router.push(`/dashboard/quotes/${res.jobId}`);
      }
    });
  }

  const headerActions = (
    <div className="flex items-center gap-2">
      <ToolAssistButtons />
      <button onClick={save} disabled={saving || !canSave} title="Create quote" className={HBTN_PRIMARY}>
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Create quote
      </button>
    </div>
  );

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label: "New quote" }]}
      title="New quote"
      actions={headerActions}
    >
      <div className="space-y-5">
      {/* Customer */}
      <section>
        <h2 className="text-[13px] font-semibold text-ink">Customer</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1"><span className={LABEL}>Name</span><input className={FIELD} value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className={LABEL}>Phone</span><input className={FIELD} value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className={LABEL}>Email</span><input className={FIELD} type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className={LABEL}>Address</span><input className={FIELD} value={c.address} onChange={(e) => setC({ ...c, address: e.target.value })} /></label>
        </div>
      </section>

      {/* Describe the job — drafted from the header's Record voice / Autofill */}
      <section>
        <h2 className="text-[13px] font-semibold text-ink">Describe the job</h2>
        <p className="mt-0.5 text-[13px] text-faint">
          Type it here, or use <span className="text-ink">Record voice</span> at the top-right — then{" "}
          <span className="text-ink">Autofill with AI</span> drafts the line items to edit below.
        </p>
        <textarea
          className={`${FIELD} mt-3 h-auto py-2.5`}
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Replace consumer unit + add two double sockets in the kitchen"
        />
      </section>

      {/* Line-item editor */}
      <section>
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
              <AmountInput className="h-[42px] w-16 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-brand-400" placeholder="hrs" value={it.estimated_hours} onChange={(n) => setItem(i, { estimated_hours: n })} />
              <AmountInput className="h-[42px] w-24 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-brand-400" placeholder="£" value={it.estimated_cost} onChange={(n) => setItem(i, { estimated_cost: n })} />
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
              <AmountInput className="h-[42px] w-16 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-brand-400" placeholder="qty" value={m.quantity} onChange={(n) => setMat(i, { quantity: n })} />
              <AmountInput className="h-[42px] w-24 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-brand-400" placeholder="£" value={m.estimated_cost} onChange={(n) => setMat(i, { estimated_cost: n })} />
              <button onClick={() => setMaterials((arr) => arr.filter((_, x) => x !== i))} className="shrink-0 rounded-lg p-2 text-faint hover:bg-canvas hover:text-red-600" aria-label="Remove material"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <button onClick={() => setMaterials((a) => [...a, { name: "", quantity: 1, estimated_cost: 0 }])} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-600 hover:underline"><Plus className="h-3.5 w-3.5" /> Add material</button>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <span className={LABEL}>Quote total</span>
          <span className="flex items-center gap-1">
            <span className="text-[13px] text-ink">£</span>
            <AmountInput className="h-[42px] w-28 rounded-lg border border-line bg-canvas px-2.5 text-right text-[13px] font-medium text-ink outline-none focus:border-brand-400" value={total} onChange={(n) => setTotal(n)} />
          </span>
        </div>
      </section>

      </div>
    </Page>
  );
}
