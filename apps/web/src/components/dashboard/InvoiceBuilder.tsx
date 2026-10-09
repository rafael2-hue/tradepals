"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Trash2, Loader2, ChevronDown, Send, FileText } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { createInvoice, previewInvoicePdf, sendInvoice, updateInvoiceDraft, generateInvoiceDraft } from "@/app/dashboard/invoices/actions";
import Page from "./Page";
import { ToolAssistButtons, useRegisterToolAssist, type ToolAssistInput, type ToolAssistResult } from "./ToolAssist";
import { toast } from "@/lib/toast";
import AmountInput from "./AmountInput";
import { netOf, PLATFORM_FEE_PCT } from "@/lib/fees";

// Header action pills (rule #16 · #13) — Save = utility (white); Create & send = onyx
// primary (a "send", NOT a payment, so never blue — blue is the customer Pay only).
// Phones: a thumb-sized Save and Send (max-sm), the voice / AI pair moves into the form.
const HBTN_PRIMARY =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 text-[12px] font-medium text-white hover:bg-primary-hover disabled:opacity-50 max-sm:h-9 max-sm:px-4 max-sm:text-[14px]";
const HBTN_UTIL =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50 max-sm:h-9 max-sm:px-4 max-sm:text-[14px] max-sm:text-ink active:bg-ink/10"

/**
 * Full invoice builder (WEB-136). Form on the left; on the right a live preview of the
 * REAL generated invoice PDF (WEB-329) — the same artifact that gets sent/downloaded,
 * rendered by the shared `renderInvoicePdf` generator via the `previewInvoicePdf`
 * server action and shown in an iframe (kept light like the printed doc, #14).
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
// "+ Phone and address", "+ VAT", "+ Add item": the small links that reveal what most
// invoices don't need.
const ADD_LINK =
  "-ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink";

const gbp = (n: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(Number.isFinite(n) ? n : 0);

/** "23 Oct" for the More options summary. */
function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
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
  // What stays tucked away until it's wanted (or already has a value).
  const [showContact, setShowContact] = useState(Boolean(initialJob?.recip.phone || initialJob?.recip.address));
  const [showVat, setShowVat] = useState((initialJob?.taxRate ?? 0) > 0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // WEB-324 — send blocked because the bank isn't connected → link to Settings → Payments.
  const [needsPayouts, setNeedsPayouts] = useState(false);

  const lineTotal = (l: Line) => (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0);
  const subtotal = useMemo(() => lines.reduce((s, l) => s + lineTotal(l), 0), [lines]);
  const tax = (subtotal * (Number(taxRate) || 0)) / 100;
  const total = subtotal + tax;
  // WEB-468 — surface the PAYG 3.9% platform fee + the net the electrician actually
  // receives. Display only (the fee is taken by Stripe when the customer pays through
  // the app); the rate comes from the shared source of truth, never hardcoded.
  const net = netOf(total);

  function setLine(i: number, patch: Partial<Line>) {
    setLines((arr) => arr.map((l, x) => (x === i ? { ...l, ...patch } : l)));
  }

  // WEB-376 — the header's Record voice / Autofill with AI cluster drafts the WHOLE
  // invoice (labour + materials line items, plus any bill-to details mentioned) from a
  // spoken or typed description. No Scan/Photo — an invoice has no artifact to shoot.
  const [description, setDescription] = useState("");
  const assistAutofill = async (input: ToolAssistInput): Promise<ToolAssistResult> => {
    const res = await generateInvoiceDraft({
      description,
      audioBase64: input.audioBase64,
      audioMime: input.audioMime,
    });
    if (res.ok) {
      if (res.lines.length) {
        // Drop the empty placeholder line, keep any real ones, then append the draft.
        setLines((prev) => {
          const existing = prev.filter((l) => l.description.trim() || l.unitPrice);
          return [...existing, ...res.lines];
        });
      }
      if (Object.keys(res.billTo).length) {
        if (res.billTo.phone || res.billTo.address) setShowContact(true);
        setRecip((r) => ({
          name: res.billTo.name ?? r.name,
          email: res.billTo.email ?? r.email,
          phone: res.billTo.phone ?? r.phone,
          address: res.billTo.address ?? r.address,
        }));
      }
    }
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  };
  useRegisterToolAssist(assistAutofill, { camera: false });

  // ── Real PDF preview (WEB-329) ──────────────────────────────────────────────
  // Render the current builder state through the same generator that produces the
  // emailed/downloaded PDF, debounced, and show it in an iframe. Only the fields
  // that affect the PDF drive re-renders; stale responses are dropped by req id.
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const pdfUrlRef = useRef<string | null>(null);
  const reqIdRef = useRef(0);

  const previewKey = JSON.stringify({
    business,
    name: recip.name,
    address: recip.address,
    lines,
    taxRate,
    invoiceNumber,
    issuedDate,
    dueDate,
    sectionHeading,
    footerNote,
  });

  useEffect(() => {
    const handle = setTimeout(() => {
      const myId = ++reqIdRef.current;
      setPreviewLoading(true);
      previewInvoicePdf({
        business,
        name: recip.name,
        address: recip.address,
        lineItems: lines,
        taxRate,
        invoiceNumber,
        issuedDate,
        dueDate,
        sectionHeading,
        footerNote,
      })
        .then((res) => {
          if (myId !== reqIdRef.current) return; // a newer edit already superseded this
          if (res.error || !res.pdf) {
            setPreviewError(res.error || "Couldn't build the preview.");
            setPreviewLoading(false);
            return;
          }
          const bytes = Uint8Array.from(atob(res.pdf), (c) => c.charCodeAt(0));
          const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
          if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
          pdfUrlRef.current = url;
          setPdfUrl(url);
          setPreviewError(null);
          setPreviewLoading(false);
        })
        .catch(() => {
          if (myId !== reqIdRef.current) return;
          setPreviewError("Couldn't build the preview.");
          setPreviewLoading(false);
        });
    }, 500);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey]);

  // Release the last object URL on unmount.
  useEffect(() => () => { if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current); }, []);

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
      toast.success(send ? "Invoice sent" : initialJob ? "Invoice saved" : "Invoice created");
      router.push(`/dashboard/invoices/${jobId}`);
    });
  }

  const headerActions = (
    <div className="flex items-center gap-2">
      <div className="hidden sm:contents">
        <ToolAssistButtons />
      </div>
      <button onClick={() => save(false)} disabled={pending} title="Save invoice" className={HBTN_UTIL}>
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        <span className="sm:hidden">Save</span>
        <span className="hidden sm:inline">Save invoice</span>
      </button>
      <button onClick={() => save(true)} disabled={pending} title={initialJob ? "Save & send" : "Create & send"} className={HBTN_PRIMARY}>
        <Send className="h-3.5 w-3.5" />
        <span className="sm:hidden">Send</span>
        <span className="hidden sm:inline">{initialJob ? "Save & send" : "Create & send"}</span>
      </button>
    </div>
  );

  const pageLabel = initialJob ? "Edit invoice" : "New invoice";
  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "More tools", href: "/dashboard/tools" }, { label: pageLabel }]}
      title={pageLabel}
      actions={headerActions}
    >
      {error ? (
        <p className="mb-4 flex flex-wrap items-center gap-2 text-[13px] text-red-600">
          {error}
          {needsPayouts ? (
            <Link href="/dashboard/settings/billing" className="font-medium text-brand-600 hover:underline">
              Connect your bank account in Settings →
            </Link>
          ) : null}
        </p>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-2">
      {/* ── Form ───────────────────────────────────────────────────────────── */}
      {/* Simplicity first (founder, 9 Oct 2026): on show is only what sending an invoice
          needs — the job, the customer, the items and the total. Phone and address, VAT
          and the invoice's own details wait behind small links and "More options". */}
      <div className="space-y-7">
        <section>
          <h2 className="text-[13px] font-semibold text-ink">Describe the job</h2>
          <textarea
            className={`${FIELD} mt-2 h-auto py-2.5`}
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='e.g. "2 hours labour, new 32A RCBO and two double sockets for Jane Doe, 14 Elm Road"'
          />
          <div className="mt-2 sm:hidden">
            <ToolAssistButtons showLabels />
          </div>
          <p className="mt-1.5 hidden text-[12px] text-faint sm:block">
            Then <span className="text-ink">Autofill with AI</span>, top right, fills in the customer and the items.
          </p>
        </section>

        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-ink">Customer</h2>
            {customers.length > 0 ? (
              <Menu>
                <MenuButton className="flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink data-[open]:bg-ink/5">
                  Pick customer <ChevronDown className="h-3.5 w-3.5" />
                </MenuButton>
                <MenuItems align="end" width={240} className="max-h-64 overflow-y-auto">
                  {customers.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setRecip({ name: c.name, phone: c.phone, email: c.email, address: c.address });
                        if (c.phone || c.address) setShowContact(true);
                      }}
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
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <input aria-label="Name" placeholder="Name" className={FIELD} value={recip.name} onChange={(e) => setRecip({ ...recip, name: e.target.value })} />
            <input aria-label="Email" placeholder="Email" type="email" className={FIELD} value={recip.email} onChange={(e) => setRecip({ ...recip, email: e.target.value })} />
            {showContact ? (
              <>
                <input aria-label="Phone" placeholder="Phone" type="tel" className={FIELD} value={recip.phone} onChange={(e) => setRecip({ ...recip, phone: e.target.value })} />
                <input aria-label="Address" placeholder="Address" className={FIELD} value={recip.address} onChange={(e) => setRecip({ ...recip, address: e.target.value })} />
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
          {/* Computers: one row per line. Phones: the description gets the full width, with
              quantity × price, the line total and remove on a row underneath. */}
          <div className="mt-3 divide-y divide-line sm:space-y-2 sm:divide-y-0">
            {lines.map((l, i) => (
              <div key={i} className="py-3 first:pt-0 sm:flex sm:items-center sm:gap-2 sm:py-0">
                <input
                  className={FIELD}
                  placeholder="Description"
                  value={l.description}
                  onChange={(e) => setLine(i, { description: e.target.value })}
                />
                <div className="mt-2 flex items-center gap-2 sm:contents">
                  <AmountInput
                    className="h-[40px] w-14 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-ink/40"
                    title="Qty"
                    value={l.quantity}
                    onChange={(n) => setLine(i, { quantity: n })}
                  />
                  <span className="text-[13px] text-faint sm:hidden" aria-hidden>
                    ×
                  </span>
                  <AmountInput
                    className="h-[40px] w-24 shrink-0 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-ink/40"
                    title="Unit price (£)"
                    placeholder="£ unit"
                    value={l.unitPrice}
                    onChange={(n) => setLine(i, { unitPrice: n })}
                  />
                  <span className="ml-auto shrink-0 text-right text-[14px] font-medium text-ink sm:ml-0 sm:w-20 sm:text-[13px] sm:font-normal sm:text-muted">
                    {gbp(lineTotal(l))}
                  </span>
                  <button
                    onClick={() => setLines((arr) => (arr.length > 1 ? arr.filter((_, x) => x !== i) : arr))}
                    className="shrink-0 rounded-full p-2 text-faint hover:bg-ink/5 hover:text-red-600 transition-colors active:bg-ink/10"
                    aria-label="Remove line"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button
            onClick={() => setLines((a) => [...a, { description: "", quantity: 1, unitPrice: 0 }])}
            className={`mt-2 ${ADD_LINK}`}
          >
            <Plus className="h-3.5 w-3.5" /> Add item
          </button>

          <div className="mt-4 space-y-1.5 border-t border-line pt-3 text-[13px]">
            {showVat ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-muted">Subtotal</span>
                  <span className="text-ink">{gbp(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-muted">
                    VAT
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
              </>
            ) : (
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
            )}
            <div className="flex items-center justify-between pt-1 text-[15px] font-semibold">
              <span className="text-ink">Total</span>
              <span className="text-ink">{gbp(total)}</span>
            </div>
            {/* WEB-468 — the PAYG card fee, in one line (neutral, never blue). */}
            <p className="text-[12px] text-faint">
              You receive {gbp(net)} when they pay by card ({PLATFORM_FEE_PCT}% fee).
            </p>
          </div>
        </section>

        {/* The invoice's own details have good defaults, so they wait here. */}
        <section>
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <span className="text-[13px] font-semibold text-ink">More options</span>
            <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-faint">
              <span className="truncate">
                {invoiceNumber} · due {shortDate(dueDate)}
              </span>
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${moreOpen ? "rotate-180" : ""}`} />
            </span>
          </button>
          {moreOpen ? (
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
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
              <label className="flex flex-col gap-1">
                <span className={LABEL}>Heading</span>
                <input className={FIELD} value={sectionHeading} onChange={(e) => setSectionHeading(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={LABEL}>Note on the invoice</span>
                <textarea className={`${FIELD} h-auto py-2`} rows={2} value={footerNote} onChange={(e) => setFooterNote(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={LABEL}>Message in the email</span>
                <textarea
                  className={`${FIELD} h-auto py-2`}
                  rows={2}
                  placeholder="Optional, shown above the Pay button"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </label>
            </div>
          ) : null}
        </section>
      </div>

      {/* Phones: phones don't show a PDF inside a page well, so the same generated PDF
          opens in its own tab instead. */}
      <div className="sm:hidden">
        {pdfUrl ? (
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-medium text-ink transition-colors active:bg-ink/10"
          >
            <FileText className="h-4 w-4" /> Preview the PDF
          </a>
        ) : (
          <p className="flex h-11 items-center justify-center gap-2 text-[13px] text-faint">
            {previewError ?? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Preparing the PDF…
              </>
            )}
          </p>
        )}
      </div>

      {/* ── Live preview — the REAL generated invoice PDF (WEB-329), the same
          artifact that gets sent/downloaded. Always light — print artifact (#14). */}
      <div className="hidden sm:block lg:sticky lg:top-0 lg:self-start">
        <div className="force-light relative overflow-hidden rounded-2xl border border-line bg-paper shadow-soft">
          {pdfUrl ? (
            <iframe
              src={`${pdfUrl}#toolbar=0&navpanes=0&view=FitH`}
              title="Invoice PDF preview"
              className="aspect-[210/297] w-full bg-white"
            />
          ) : (
            <div className="flex aspect-[210/297] w-full items-center justify-center bg-white text-[13px] text-gray-500">
              {previewError ? (
                <span className="px-6 text-center">{previewError}</span>
              ) : (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Preparing preview…
                </span>
              )}
            </div>
          )}
          {/* Subtle "updating" chip while a fresh PDF renders — the last page stays visible. */}
          {previewLoading && pdfUrl ? (
            <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[12px] text-gray-600 shadow-soft">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Updating…
            </div>
          ) : null}
        </div>
      </div>
      </div>
    </Page>
  );
}
