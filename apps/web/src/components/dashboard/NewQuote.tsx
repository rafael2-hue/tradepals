"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2 } from "@/lib/icons";
import { generateQuoteDraft, createQuote } from "@/app/dashboard/quotes/actions";
import { toast } from "@/lib/toast";
import Page from "./Page";
import { ToolAssistButtons, useRegisterToolAssist, type ToolAssistInput, type ToolAssistResult } from "./ToolAssist";
import AmountInput from "./AmountInput";
import { commissionOf, netOf, PLATFORM_FEE_PCT } from "@/lib/fees";

const FIELD =
  "h-[42px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const LABEL = "text-[12px] text-faint";

const gbp = (n: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(Number.isFinite(n) ? n : 0);
const round2 = (n: number) => Math.round(n * 100) / 100;

// WEB-468 — the builder edits line rows as { qty × unit price }, mirroring the invoice
// builder's data model. On save each row is persisted as the canonical quote shape
// (labour → LineItem, material → Material) where `estimated_cost` is the LINE TOTAL, so
// the saved quote reads back identically in QuoteEditor / the quote detail / PDF.
type LabourRow = { description: string; qty: number; unitPrice: number };
type MaterialRow = { name: string; qty: number; unitPrice: number };
const rowAmount = (r: { qty: number; unitPrice: number }) => (Number(r.qty) || 0) * (Number(r.unitPrice) || 0);

// Header action pill (rule #16 · #13) — primary (non-money) = onyx.
const HBTN_PRIMARY =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 text-[12px] font-medium text-white hover:bg-primary-hover disabled:opacity-50";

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
  const [items, setItems] = useState<LabourRow[]>([]);
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [taxRate, setTaxRate] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [urgency, setUrgency] = useState("routine");
  const [saving, startSave] = useTransition();

  // Derived totals (WEB-468). Discount comes off the subtotal, VAT applies to the
  // discounted amount, then the PAYG 3.9% fee + net are previewed off the total.
  const subtotal =
    items.reduce((s, r) => s + rowAmount(r), 0) + materials.reduce((s, r) => s + rowAmount(r), 0);
  const discounted = Math.max(0, subtotal - (Number(discount) || 0));
  const tax = (discounted * (Number(taxRate) || 0)) / 100;
  const total = round2(discounted + tax);
  const fee = commissionOf(total);
  const net = netOf(total);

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
      // The AI returns line totals (estimated_cost); split back into qty × unit for the
      // editable rows so the amount column reconciles.
      const labour: LabourRow[] = (q.line_items || []).map((i) => {
        const qty = Number(i.estimated_hours) || 1;
        const cost = Number(i.estimated_cost) || 0;
        return { description: i.description || "", qty, unitPrice: round2(qty ? cost / qty : cost) };
      });
      const mats: MaterialRow[] = (q.materials || []).map((m) => {
        const qty = Number(m.quantity) || 1;
        const cost = Number(m.estimated_cost) || 0;
        return { name: m.name || "", qty, unitPrice: round2(qty ? cost / qty : cost) };
      });
      // Fallback: a lump-sum estimate with no itemised lines → seed one labour line so the
      // derived total isn't zero.
      const est = Number(q.total_estimate_high) || Number(q.total_estimate_low) || 0;
      if (labour.length === 0 && mats.length === 0 && est > 0) {
        labour.push({ description: q.job_summary || "Quoted work", qty: 1, unitPrice: est });
      }
      setItems(labour);
      setMaterials(mats);
      setUrgency(q.urgency || "routine");
    }
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  };
  // WEB-375 — Quote has no physical artifact to photograph: voice + AI only, no Scan.
  useRegisterToolAssist(autofill, { camera: false });

  function setItem(i: number, patch: Partial<LabourRow>) {
    setItems((arr) => arr.map((it, x) => (x === i ? { ...it, ...patch } : it)));
  }
  function setMat(i: number, patch: Partial<MaterialRow>) {
    setMaterials((arr) => arr.map((m, x) => (x === i ? { ...m, ...patch } : m)));
  }

  const canSave = c.name.trim().length > 0 && total > 0;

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
              estimated_hours: Number(i.qty) || 0,
              estimated_cost: round2(rowAmount(i)), // canonical shape: estimated_cost = line total
            })),
          materials: materials
            .filter((m) => m.name.trim())
            .map((m) => ({ name: m.name.trim(), quantity: Number(m.qty) || 0, estimated_cost: round2(rowAmount(m)) })),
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
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Create<span className="max-sm:hidden"> quote</span>
      </button>
    </div>
  );

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "More tools", href: "/dashboard/tools" }, { label: "New quote" }]}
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
        <p className="mt-0.5 text-[13px] text-faint max-sm:hidden">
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

        {/* Labour — description · qty · unit £ · amount (WEB-468) */}
        <div className="mt-4 flex items-center justify-between">
          <p className="text-[12px] text-faint">Labour</p>
          <div className="hidden shrink-0 items-center gap-2 pr-9 text-[11px] text-faint sm:flex">
            <span className="w-14 text-right">Qty</span>
            <span className="w-24 text-right">Unit £</span>
            <span className="w-20 text-right">Amount</span>
          </div>
        </div>
        <div className="mt-1.5 space-y-2">
          {items.map((it, i) => (
            <div key={i} className="flex items-center gap-2">
              <input className={FIELD} placeholder="Description" value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} />
              <AmountInput className="h-[42px] w-14 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-ink/40" title="Quantity (hours)" placeholder="qty" value={it.qty} onChange={(n) => setItem(i, { qty: n })} />
              <AmountInput className="h-[42px] w-24 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-ink/40" title="Unit price (£)" placeholder="£ unit" value={it.unitPrice} onChange={(n) => setItem(i, { unitPrice: n })} />
              <span className="w-20 shrink-0 text-right text-[13px] text-muted">{gbp(rowAmount(it))}</span>
              <button onClick={() => setItems((arr) => arr.filter((_, x) => x !== i))} className="shrink-0 rounded-full p-2 text-faint hover:bg-ink/5 hover:text-red-600 transition-colors active:bg-ink/10" aria-label="Remove line"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <button onClick={() => setItems((a) => [...a, { description: "", qty: 1, unitPrice: 0 }])} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"><Plus className="h-3.5 w-3.5" /> Add labour line</button>

        {/* Materials — description · qty · unit £ · amount (WEB-468) */}
        <p className="mt-4 text-[12px] text-faint">Materials</p>
        <div className="mt-1.5 space-y-2">
          {materials.map((m, i) => (
            <div key={i} className="flex items-center gap-2">
              <input className={FIELD} placeholder="Material" value={m.name} onChange={(e) => setMat(i, { name: e.target.value })} />
              <AmountInput className="h-[42px] w-14 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-ink/40" title="Quantity" placeholder="qty" value={m.qty} onChange={(n) => setMat(i, { qty: n })} />
              <AmountInput className="h-[42px] w-24 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-ink/40" title="Unit price (£)" placeholder="£ unit" value={m.unitPrice} onChange={(n) => setMat(i, { unitPrice: n })} />
              <span className="w-20 shrink-0 text-right text-[13px] text-muted">{gbp(rowAmount(m))}</span>
              <button onClick={() => setMaterials((arr) => arr.filter((_, x) => x !== i))} className="shrink-0 rounded-full p-2 text-faint hover:bg-ink/5 hover:text-red-600 transition-colors active:bg-ink/10" aria-label="Remove material"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <button onClick={() => setMaterials((a) => [...a, { name: "", qty: 1, unitPrice: 0 }])} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"><Plus className="h-3.5 w-3.5" /> Add material</button>

        {/* Totals — subtotal · discount · VAT · total · PAYG fee · net payout (WEB-468).
            Styled neutral — blue stays the customer Pay action only (rule #2/#13). */}
        <div className="mt-4 space-y-1.5 border-t border-line pt-3 text-[13px]">
          <div className="flex items-center justify-between">
            <span className="text-muted">Subtotal</span>
            <span className="text-ink">{gbp(subtotal)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-muted">
              Discount £
              <AmountInput className="h-7 w-20 rounded-md border border-line bg-canvas px-1.5 text-right text-[12px] text-ink outline-none focus:border-ink/40" value={discount} min={0} onChange={(n) => setDiscount(n)} />
            </span>
            <span className="text-ink">−{gbp(Math.min(subtotal, Number(discount) || 0))}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-muted">
              VAT
              <AmountInput className="h-7 w-12 rounded-md border border-line bg-canvas px-1.5 text-right text-[12px] text-ink outline-none focus:border-ink/40" value={taxRate} min={0} onChange={(n) => setTaxRate(n)} />
              %
            </span>
            <span className="text-ink">{gbp(tax)}</span>
          </div>
          <div className="flex items-center justify-between pt-1 text-[15px] font-semibold">
            <span className="text-ink">Total</span>
            <span className="text-ink">{gbp(total)}</span>
          </div>
          <div className="mt-2 space-y-1 border-t border-line pt-2.5">
            <div className="flex items-center justify-between text-faint">
              <span>TradePals fee ({PLATFORM_FEE_PCT}%)</span>
              <span>−{gbp(fee)}</span>
            </div>
            <div className="flex items-center justify-between font-medium">
              <span className="text-muted">You receive</span>
              <span className="text-ink">{gbp(net)}</span>
            </div>
            <p className="pt-0.5 text-[11px] text-faint">The 3.9% fee is only taken when the customer pays through TradePals.</p>
          </div>
        </div>
      </section>

      </div>
    </Page>
  );
}
