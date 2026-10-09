"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2, ChevronDown } from "@/lib/icons";
import { generateQuoteDraft, createQuote } from "@/app/dashboard/quotes/actions";
import { toast } from "@/lib/toast";
import Page from "./Page";
import { ToolAssistButtons, useRegisterToolAssist, type ToolAssistInput, type ToolAssistResult } from "./ToolAssist";
import AmountInput from "./AmountInput";
import { netOf, PLATFORM_FEE_PCT } from "@/lib/fees";

const FIELD =
  "h-[40px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const LABEL = "text-[12px] text-faint";
// "+ Phone and address", "+ Discount", "+ VAT", "+ Labour": the small links that reveal
// what most quotes don't need (same as the invoice builder).
const ADD_LINK =
  "-ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink";
const QTY =
  "h-[40px] w-14 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-ink/40";
const PRICE =
  "h-[40px] w-24 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-ink/40";

const gbp = (n: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(Number.isFinite(n) ? n : 0);
const round2 = (n: number) => Math.round(n * 100) / 100;

/** The quote's title when none was typed: the description's first sentence, cut to fit. */
function titleFrom(text: string): string {
  let first = (text.trim().split("\n")[0] ?? "").trim();
  const stop = first.search(/[.!?]\s/);
  if (stop > 0) first = first.slice(0, stop);
  first = first.replace(/[.!?]+$/, "");
  return first.length > 80 ? `${first.slice(0, 77).trimEnd()}…` : first;
}

// WEB-468 — the builder edits line rows as { qty × unit price }, mirroring the invoice
// builder's data model. On save each row is persisted as the canonical quote shape
// (labour → LineItem, material → Material) where `estimated_cost` is the LINE TOTAL, so
// the saved quote reads back identically in QuoteEditor / the quote detail / PDF.
type LabourRow = { description: string; qty: number; unitPrice: number };
type MaterialRow = { name: string; qty: number; unitPrice: number };
const rowAmount = (r: { qty: number; unitPrice: number }) => (Number(r.qty) || 0) * (Number(r.unitPrice) || 0);

// Header action pill (rule #16 · #13) — primary = blue; thumb-sized on phones.
const HBTN_PRIMARY =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 text-[12px] font-medium text-white hover:bg-primary-hover disabled:opacity-50 max-sm:h-9 max-sm:px-4 max-sm:text-[14px]";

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
  const [items, setItems] = useState<LabourRow[]>([{ description: "", qty: 1, unitPrice: 0 }]);
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [taxRate, setTaxRate] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [urgency, setUrgency] = useState("routine");
  const [saving, startSave] = useTransition();
  // What stays tucked away until it's wanted (or already has a value).
  const [showContact, setShowContact] = useState(Boolean(initial?.phone || initial?.address));
  const [showDiscount, setShowDiscount] = useState(false);
  const [showVat, setShowVat] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // Derived totals (WEB-468). Discount comes off the subtotal, VAT applies to the
  // discounted amount, then the PAYG 3.9% fee + net are previewed off the total.
  const subtotal =
    items.reduce((s, r) => s + rowAmount(r), 0) + materials.reduce((s, r) => s + rowAmount(r), 0);
  const discounted = Math.max(0, subtotal - (Number(discount) || 0));
  const tax = (discounted * (Number(taxRate) || 0)) / 100;
  const total = round2(discounted + tax);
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

  function save() {
    if (!c.name.trim()) {
      toast.error("Add the customer's name.");
      return;
    }
    if (total <= 0) {
      toast.error("Add an item with a price.");
      return;
    }
    startSave(async () => {
      const res = await createQuote({
        name: c.name,
        phone: c.phone,
        email: c.email,
        quote: {
          customer_name: c.name.trim() || "Customer",
          customer_address: c.address.trim() || undefined,
          job_summary: summary.trim() || titleFrom(description) || titleFrom(items[0]?.description ?? ""),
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
      <div className="hidden sm:contents">
        <ToolAssistButtons />
      </div>
      <button onClick={save} disabled={saving} title="Create quote" className={HBTN_PRIMARY}>
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        <span>
          Create<span className="max-sm:hidden"> quote</span>
        </span>
      </button>
    </div>
  );

  // One row of the items list. Computers: one line. Phones: the description gets the full
  // width, with quantity × price, the line total and remove underneath (as on invoices).
  const row = (
    key: string,
    r: { text: string; qty: number; unitPrice: number },
    placeholder: string,
    qtyTitle: string,
    on: { text: (v: string) => void; qty: (n: number) => void; price: (n: number) => void; remove: () => void },
  ) => (
    <div key={key} className="py-3 first:pt-0 sm:flex sm:items-center sm:gap-2 sm:py-0">
      <input className={FIELD} placeholder={placeholder} value={r.text} onChange={(e) => on.text(e.target.value)} />
      <div className="mt-2 flex items-center gap-2 sm:contents">
        <AmountInput className={QTY} title={qtyTitle} value={r.qty} onChange={on.qty} />
        <span className="text-[13px] text-faint sm:hidden" aria-hidden>
          ×
        </span>
        <AmountInput className={PRICE} title="Unit price (£)" placeholder="£ unit" value={r.unitPrice} onChange={on.price} />
        <span className="ml-auto shrink-0 text-right text-[14px] font-medium text-ink sm:ml-0 sm:w-20 sm:text-[13px] sm:font-normal sm:text-muted">
          {gbp(rowAmount(r))}
        </span>
        <button
          onClick={on.remove}
          className="shrink-0 rounded-full p-2 text-faint transition-colors hover:bg-ink/5 hover:text-red-600 active:bg-ink/10"
          aria-label="Remove line"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "More tools", href: "/dashboard/tools" }, { label: "New quote" }]}
      title="New quote"
      actions={headerActions}
    >
      {/* Simplicity first (founder, 9 Oct 2026): the job, the customer, the items and the
          total — the rest behind small links and More options, as on the invoice. */}
      <div className="max-w-[760px] space-y-7">
        <section>
          <h2 className="text-[13px] font-semibold text-ink">Describe the job</h2>
          <textarea
            className={`${FIELD} mt-2 h-auto py-2.5`}
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Replace consumer unit + add two double sockets in the kitchen"
          />
          <div className="mt-2 sm:hidden">
            <ToolAssistButtons showLabels />
          </div>
          <p className="mt-1.5 hidden text-[12px] text-faint sm:block">
            Then <span className="text-ink">Autofill with AI</span>, top right, drafts the items.
          </p>
        </section>

        <section>
          <h2 className="text-[13px] font-semibold text-ink">Customer</h2>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <input aria-label="Name" placeholder="Name" className={FIELD} value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
            <input aria-label="Email" placeholder="Email" type="email" className={FIELD} value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} />
            {showContact ? (
              <>
                <input aria-label="Phone" placeholder="Phone" type="tel" className={FIELD} value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} />
                <input aria-label="Address" placeholder="Address" className={FIELD} value={c.address} onChange={(e) => setC({ ...c, address: e.target.value })} />
              </>
            ) : null}
          </div>
          {!showContact ? (
            <button type="button" onClick={() => setShowContact(true)} className={`mt-2 ${ADD_LINK}`}>
              <Plus className="h-3.5 w-3.5" /> Phone and address
            </button>
          ) : null}
        </section>

        <section>
          <h2 className="text-[13px] font-semibold text-ink">Items</h2>
          {/* Labour (hours × rate) and materials (qty × price) — WEB-468. */}
          {items.length ? (
            <>
              <p className="mt-3 text-[12px] text-faint">Labour</p>
              <div className="mt-1.5 divide-y divide-line sm:space-y-2 sm:divide-y-0">
                {items.map((it, i) =>
                  row(`l${i}`, { text: it.description, qty: it.qty, unitPrice: it.unitPrice }, "Description", "Hours", {
                    text: (v) => setItem(i, { description: v }),
                    qty: (n) => setItem(i, { qty: n }),
                    price: (n) => setItem(i, { unitPrice: n }),
                    remove: () => setItems((arr) => arr.filter((_, x) => x !== i)),
                  }),
                )}
              </div>
            </>
          ) : null}
          {materials.length ? (
            <>
              <p className="mt-3 text-[12px] text-faint">Materials</p>
              <div className="mt-1.5 divide-y divide-line sm:space-y-2 sm:divide-y-0">
                {materials.map((m, i) =>
                  row(`m${i}`, { text: m.name, qty: m.qty, unitPrice: m.unitPrice }, "Material", "Qty", {
                    text: (v) => setMat(i, { name: v }),
                    qty: (n) => setMat(i, { qty: n }),
                    price: (n) => setMat(i, { unitPrice: n }),
                    remove: () => setMaterials((arr) => arr.filter((_, x) => x !== i)),
                  }),
                )}
              </div>
            </>
          ) : null}
          <div className="mt-2 flex flex-wrap gap-x-4">
            <button onClick={() => setItems((a) => [...a, { description: "", qty: 1, unitPrice: 0 }])} className={ADD_LINK}>
              <Plus className="h-3.5 w-3.5" /> Labour
            </button>
            <button onClick={() => setMaterials((a) => [...a, { name: "", qty: 1, unitPrice: 0 }])} className={ADD_LINK}>
              <Plus className="h-3.5 w-3.5" /> Material
            </button>
          </div>

          {/* Totals — discount and VAT only once asked for; the PAYG fee in one line
              (WEB-468). Neutral, never blue. */}
          <div className="mt-4 space-y-1.5 border-t border-line pt-3 text-[13px]">
            {showDiscount || showVat ? (
              <div className="flex items-center justify-between">
                <span className="text-muted">Subtotal</span>
                <span className="text-ink">{gbp(subtotal)}</span>
              </div>
            ) : null}
            {showDiscount ? (
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-muted">
                  Discount £
                  <AmountInput className="h-7 w-20 rounded-md border border-line bg-canvas px-1.5 text-right text-[12px] text-ink outline-none focus:border-ink/40" value={discount} min={0} onChange={(n) => setDiscount(n)} />
                </span>
                <span className="text-ink">−{gbp(Math.min(subtotal, Number(discount) || 0))}</span>
              </div>
            ) : null}
            {showVat ? (
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-muted">
                  VAT
                  <AmountInput className="h-7 w-12 rounded-md border border-line bg-canvas px-1.5 text-right text-[12px] text-ink outline-none focus:border-ink/40" value={taxRate} min={0} onChange={(n) => setTaxRate(n)} />
                  %
                </span>
                <span className="text-ink">{gbp(tax)}</span>
              </div>
            ) : null}
            {!showDiscount || !showVat ? (
              <div className="flex flex-wrap gap-x-4">
                {!showDiscount ? (
                  <button type="button" onClick={() => setShowDiscount(true)} className={ADD_LINK}>
                    <Plus className="h-3.5 w-3.5" /> Discount
                  </button>
                ) : null}
                {!showVat ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowVat(true);
                      if (!taxRate) setTaxRate(20);
                    }}
                    className={ADD_LINK}
                  >
                    <Plus className="h-3.5 w-3.5" /> VAT
                  </button>
                ) : null}
              </div>
            ) : null}
            <div className="flex items-center justify-between pt-1 text-[15px] font-semibold">
              <span className="text-ink">Total</span>
              <span className="text-ink">{gbp(total)}</span>
            </div>
            <p className="text-[12px] text-faint">
              You receive {gbp(net)} when they pay by card ({PLATFORM_FEE_PCT}% fee).
            </p>
          </div>
        </section>

        {/* The title (made from the description when left empty) and the note wait here. */}
        <section>
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <span className="text-[13px] font-semibold text-ink">More options</span>
            <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-faint">
              <span className="truncate">{summary.trim() || "Title and note"}</span>
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${moreOpen ? "rotate-180" : ""}`} />
            </span>
          </button>
          {moreOpen ? (
            <div className="mt-3 space-y-3">
              <label className="flex flex-col gap-1">
                <span className={LABEL}>Title</span>
                <input
                  className={FIELD}
                  value={summary}
                  placeholder={titleFrom(description) || "e.g. Consumer unit replacement"}
                  onChange={(e) => setSummary(e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className={LABEL}>Note on the quote</span>
                <textarea className={`${FIELD} h-auto py-2`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
            </div>
          ) : null}
        </section>
      </div>
    </Page>
  );
}
