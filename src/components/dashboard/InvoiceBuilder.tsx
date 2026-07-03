"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Trash2, Loader2, ChevronDown, Send } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { createInvoice, sendInvoice, updateInvoiceDraft } from "@/app/dashboard/invoices/actions";
import { type ParsedPart } from "@/app/dashboard/quotes/actions";
import AmountInput from "./AmountInput";
import VoiceMaterials from "./VoiceMaterials";

/**
 * Full invoice builder (WEB-136). Form on the left, a live WYSIWYG branded-invoice
 * preview on the right (in .force-light so it stays light like the printed doc, #14).
 * Business branding auto-fills from Settings; recipient is pickable from a customer
 * or typed; all fields editable; totals derived live. Create → invoice; Create & send
 * → the app's send-invoice pipeline (PDF + Stripe pay link, blue money action #13).
 */
type Business = { name: string; logo: string | null; address: string; email: string; phone: string; brandColor: string };
type Customer = { id: string; name: string; email: string; phone: string; address: string };
type Line = { description: string; quantity: number; unitPrice: number };
// WEB-281 — edit-before-send: pre-fill the builder from an existing job, then "Save & send"
// updates that job instead of creating a new one.
type InitialJob = {
  jobId: string;
  recip: { name: string; phone: string; email: string; address: string };
  lines: Line[];
  taxRate: number;
  invoiceNumber: string;
  issuedDate: string;
  dueDate: string;
  sectionHeading: string;
  footerNote: string;
};

const FIELD =
  "h-[40px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const LABEL = "text-[12px] text-faint";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const gbp = (n: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(Number.isFinite(n) ? n : 0);

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}
function fmtDate(iso: string): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1] ?? ""} ${y}`;
}

export default function InvoiceBuilder({
  business,
  customers,
  nextNumber,
  today,
  initialJob,
}: {
  business: Business;
  customers: Customer[];
  nextNumber: string;
  today: string;
  initialJob?: InitialJob;
}) {
  const router = useRouter();
  const [recip, setRecip] = useState(initialJob?.recip ?? { name: "", phone: "", email: "", address: "" });
  const [lines, setLines] = useState<Line[]>(
    initialJob?.lines?.length ? initialJob.lines : [{ description: "", quantity: 1, unitPrice: 0 }],
  );
  const [taxRate, setTaxRate] = useState(initialJob?.taxRate ?? 0);
  const [invoiceNumber, setInvoiceNumber] = useState(initialJob?.invoiceNumber || nextNumber);
  const [issuedDate, setIssuedDate] = useState(initialJob?.issuedDate || today);
  const [dueDate, setDueDate] = useState(initialJob?.dueDate || addDays(today, 14));
  const [sectionHeading, setSectionHeading] = useState(initialJob?.sectionHeading || "For services rendered");
  const [footerNote, setFooterNote] = useState(initialJob?.footerNote || "Thanks for your business!");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // WEB-324 — send blocked because the bank isn't connected → link to Settings → Payments.
  const [needsPayouts, setNeedsPayouts] = useState(false);

  const accent = business.brandColor || "#0d0d0d";
  const lineTotal = (l: Line) => (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0);
  const subtotal = useMemo(() => lines.reduce((s, l) => s + lineTotal(l), 0), [lines]);
  const tax = (subtotal * (Number(taxRate) || 0)) / 100;
  const total = subtotal + tax;

  function setLine(i: number, patch: Partial<Line>) {
    setLines((arr) => arr.map((l, x) => (x === i ? { ...l, ...patch } : l)));
  }

  function save(send: boolean) {
    if (!recip.name.trim()) {
      setError("Add a recipient name.");
      return;
    }
    if (send && !recip.email.trim()) {
      setError("Add a customer email so they receive the invoice.");
      return;
    }
    setError(null);
    setNeedsPayouts(false);
    start(async () => {
      const payload = {
        name: recip.name,
        phone: recip.phone,
        email: recip.email,
        address: recip.address,
        lineItems: lines,
        taxRate,
        invoiceNumber,
        issuedDate,
        dueDate,
        footerNote,
        sectionHeading,
      };
      // WEB-281 — editing an existing job updates it in place; otherwise create a new one.
      let jobId = initialJob?.jobId;
      if (jobId) {
        const res = await updateInvoiceDraft(jobId, payload);
        if (res.error) {
          setError(res.error);
          return;
        }
      } else {
        const res = await createInvoice(payload);
        if (res.error || !res.jobId) {
          setError(res.error || "Couldn't create the invoice.");
          return;
        }
        jobId = res.jobId;
      }
      if (send) {
        const r = await sendInvoice(jobId, { message: message.trim() || undefined });
        if (r.error) {
          setError(r.error);
          setNeedsPayouts(r.code === "payouts_not_ready");
          return;
        }
      }
      router.push(`/dashboard/invoices/${jobId}`);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* ── Form ───────────────────────────────────────────────────────────── */}
      <div className="space-y-5">
        <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-medium text-ink-700">Bill to</h2>
            {customers.length > 0 ? (
              <Menu>
                <MenuButton className="flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium text-muted hover:bg-canvas hover:text-ink">
                  Pick customer <ChevronDown className="h-3.5 w-3.5" />
                </MenuButton>
                <MenuItems align="end" width={240} className="max-h-64 overflow-y-auto">
                  {customers.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setRecip({ name: c.name, phone: c.phone, email: c.email, address: c.address })}
                      className="flex w-full flex-col items-start px-4 py-2 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"
                    >
                      <span className="text-ink">{c.name}</span>
                      {c.email ? <span className="text-[12px] text-faint">{c.email}</span> : null}
                    </button>
                  ))}
                </MenuItems>
              </Menu>
            ) : null}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Name</span>
              <input className={FIELD} value={recip.name} onChange={(e) => setRecip({ ...recip, name: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Email</span>
              <input className={FIELD} type="email" value={recip.email} onChange={(e) => setRecip({ ...recip, email: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Phone</span>
              <input className={FIELD} value={recip.phone} onChange={(e) => setRecip({ ...recip, phone: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Address</span>
              <input className={FIELD} value={recip.address} onChange={(e) => setRecip({ ...recip, address: e.target.value })} />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
          <h2 className="text-[13px] font-medium text-ink-700">Invoice details</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Invoice no.</span>
              <input className={FIELD} value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Issued</span>
              <input className={FIELD} type="date" value={issuedDate} onChange={(e) => setIssuedDate(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Due</span>
              <input className={FIELD} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </label>
          </div>
          <label className="mt-3 flex flex-col gap-1">
            <span className={LABEL}>Heading</span>
            <input className={FIELD} value={sectionHeading} onChange={(e) => setSectionHeading(e.target.value)} />
          </label>
        </section>

        <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
          <h2 className="text-[13px] font-medium text-ink-700">Line items</h2>
          <div className="mt-3 space-y-2">
            {lines.map((l, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  className={FIELD}
                  placeholder="Description"
                  value={l.description}
                  onChange={(e) => setLine(i, { description: e.target.value })}
                />
                <AmountInput
                  className="h-[40px] w-14 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-ink/40"
                  title="Qty"
                  value={l.quantity}
                  onChange={(n) => setLine(i, { quantity: n })}
                />
                <AmountInput
                  className="h-[40px] w-24 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-ink/40"
                  title="Unit price (£)"
                  placeholder="£ unit"
                  value={l.unitPrice}
                  onChange={(n) => setLine(i, { unitPrice: n })}
                />
                <span className="w-20 shrink-0 text-right text-[13px] text-muted">{gbp(lineTotal(l))}</span>
                <button
                  onClick={() => setLines((arr) => (arr.length > 1 ? arr.filter((_, x) => x !== i) : arr))}
                  className="shrink-0 rounded-lg p-2 text-faint hover:bg-canvas hover:text-red-600"
                  aria-label="Remove line"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <button
            onClick={() => setLines((a) => [...a, { description: "", quantity: 1, unitPrice: 0 }])}
            className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
          >
            <Plus className="h-3.5 w-3.5" /> Add line
          </button>

          {/* WEB-299 — say the parts, AI adds them as priced invoice lines. */}
          <div className="mt-2.5">
            <VoiceMaterials
              onAdd={(items: ParsedPart[]) =>
                setLines((a) => [
                  ...a,
                  ...items.map((p) => ({ description: p.name, quantity: p.quantity, unitPrice: p.unitPrice })),
                ])
              }
            />
          </div>

          <div className="mt-4 space-y-1.5 border-t border-line pt-3 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-muted">Subtotal</span>
              <span className="text-ink">{gbp(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-muted">
                Tax
                <AmountInput
                  className="h-7 w-12 rounded-md border border-line bg-canvas px-1.5 text-right text-[12px] text-ink outline-none focus:border-ink/40"
                  value={taxRate}
                  min={0}
                  onChange={(n) => setTaxRate(n)}
                />
                %
              </span>
              <span className="text-ink">{gbp(tax)}</span>
            </div>
            <div className="flex items-center justify-between pt-1 text-[15px] font-semibold">
              <span className="text-ink">Total</span>
              <span className="text-ink">{gbp(total)}</span>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
          <label className="flex flex-col gap-1">
            <span className={LABEL}>Footer note</span>
            <textarea
              className={`${FIELD} h-auto py-2`}
              rows={2}
              value={footerNote}
              onChange={(e) => setFooterNote(e.target.value)}
            />
          </label>
        </section>

        {/* WEB-281 — the email copy (distinct from the invoice footer note above). */}
        <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
          <label className="flex flex-col gap-1">
            <span className={LABEL}>Message to customer (in the email)</span>
            <textarea
              className={`${FIELD} h-auto py-2`}
              rows={3}
              placeholder="Optional personal note — shown in the email above the Pay button. Leave blank for the standard message."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </label>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => save(false)}
            disabled={pending}
            className="flex h-[44px] items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-50"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save invoice
          </button>
          <button
            onClick={() => save(true)}
            disabled={pending}
            className="flex h-[44px] items-center gap-2 rounded-full bg-brand-500 px-5 text-[13px] font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> {initialJob ? "Save & send" : "Create & send"}
          </button>
          {error ? (
            <span className="flex flex-wrap items-center gap-2 text-[13px] text-red-600">
              {error}
              {needsPayouts ? (
                <Link
                  href="/dashboard/settings/billing"
                  className="font-medium text-brand-600 hover:underline"
                >
                  Connect your bank account in Settings →
                </Link>
              ) : null}
            </span>
          ) : null}
        </div>
      </div>

      {/* ── Live preview (always light — print artifact, #14) ───────────────── */}
      <div className="lg:sticky lg:top-0 lg:self-start">
        <div className="force-light overflow-hidden rounded-2xl border border-line bg-paper p-6 text-[#0d0d0d] shadow-soft sm:p-8">
          <div className="flex items-start justify-between gap-4 border-b-2 pb-4" style={{ borderColor: accent }}>
            <div className="min-w-0">
              {business.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={business.logo} alt="" className="mb-2 h-10 object-contain" />
              ) : null}
              <p className="text-[15px] font-semibold">{business.name || "Your business"}</p>
              <p className="text-[12px] text-gray-600">{[business.address, business.phone, business.email].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[20px] font-bold" style={{ color: accent }}>INVOICE</p>
              <p className="text-[12px] text-gray-600">{invoiceNumber}</p>
              <p className="mt-1 text-[12px] text-gray-600">Issued {fmtDate(issuedDate)}</p>
              <p className="text-[12px] text-gray-600">Due {fmtDate(dueDate)}</p>
            </div>
          </div>

          <div className="mt-4">
            <p className="text-[11px] uppercase tracking-wide text-gray-500">Bill to</p>
            <p className="text-[13px] font-medium">{recip.name || "Customer name"}</p>
            {recip.address ? <p className="text-[12px] text-gray-700">{recip.address}</p> : null}
            {recip.email ? <p className="text-[12px] text-gray-700">{recip.email}</p> : null}
          </div>

          {sectionHeading ? <p className="mt-5 text-[13px] font-medium">{sectionHeading}</p> : null}

          <table className="mt-2 w-full text-left text-[12px]">
            <thead>
              <tr className="border-b text-[11px] text-gray-500">
                <th className="py-1.5 font-medium">Description</th>
                <th className="py-1.5 text-right font-medium">Qty</th>
                <th className="py-1.5 text-right font-medium">Unit</th>
                <th className="py-1.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {lines.filter((l) => l.description.trim() || l.unitPrice).map((l, i) => (
                <tr key={i} className="border-b border-gray-100">
                  <td className="py-1.5">{l.description || "—"}</td>
                  <td className="py-1.5 text-right text-gray-600">{l.quantity || ""}</td>
                  <td className="py-1.5 text-right text-gray-600">{l.unitPrice ? gbp(l.unitPrice) : ""}</td>
                  <td className="py-1.5 text-right">{gbp(lineTotal(l))}</td>
                </tr>
              ))}
              {lines.every((l) => !l.description.trim() && !l.unitPrice) ? (
                <tr className="border-b border-gray-100">
                  <td className="py-1.5 text-gray-400" colSpan={4}>Add line items…</td>
                </tr>
              ) : null}
            </tbody>
          </table>

          <div className="mt-3 flex justify-end">
            <div className="w-48 space-y-1 text-[12px]">
              <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{gbp(subtotal)}</span></div>
              {taxRate ? <div className="flex justify-between text-gray-600"><span>Tax ({taxRate}%)</span><span>{gbp(tax)}</span></div> : null}
              <div className="flex justify-between border-t pt-1.5 text-[14px] font-bold" style={{ borderColor: accent }}>
                <span>Total</span>
                <span>{gbp(total)}</span>
              </div>
            </div>
          </div>

          {footerNote ? <p className="mt-6 border-t pt-3 text-[12px] text-gray-600">{footerNote}</p> : null}
        </div>
      </div>
    </div>
  );
}
