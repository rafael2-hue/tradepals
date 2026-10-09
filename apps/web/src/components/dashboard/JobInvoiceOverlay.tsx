"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2 } from "@/lib/icons";
import PreviewOverlay from "./PreviewOverlay";
import { buttonClass } from "./Button";
import { FIELD, FIELD_LABEL, ADD_LINE, VoiceFillMic, OverlayFooter, gbp } from "./JobDocOverlayKit";
import { updateInvoiceDraft, sendInvoice, generateInvoiceDraft } from "@/app/dashboard/invoices/actions";
import { toast } from "@/lib/toast";
import type { InvoiceDraftSeed } from "@/lib/invoice-draft";
import type { AudioCapture } from "@/lib/useMicRecorder";

/**
 * Create / edit-and-send the job's invoice, in place (WEB-446). Launched from the Job
 * record's Invoice tab. Seeded by @/lib/invoice-draft — the same seed the full-page
 * <InvoiceBuilder> uses — and sent through the same pair of real actions it calls:
 * `updateInvoiceDraft` (the job already exists, so it's always the update path, never
 * `createInvoice`) then `sendInvoice` (Stripe + the send-invoice edge function).
 *
 * Line items are add/edit/remove-able here as well as in the quote overlay — the
 * founder asked for them explicitly. Quantity stays 1 per line (amount IS the line
 * total); the full-page builder remains the place for per-unit pricing and tax.
 * Send invoice moves money → blue (#2/#13). It is the only blue in the overlay.
 */
type Line = { description: string; amount: string };

const BLANK: Line = { description: "", amount: "" };

export default function JobInvoiceOverlay({
  jobId,
  seed,
  label,
  variant = "money",
}: {
  jobId: string;
  seed: InvoiceDraftSeed;
  /** Trigger copy — "Send invoice" for a draft, "Resend invoice" once one has gone out. */
  label: string;
  variant?: "money" | "utility";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const [billTo, setBillTo] = useState(seed.recip.name);
  const [invoiceNumber, setInvoiceNumber] = useState(seed.invoiceNumber);
  const [issuedDate, setIssuedDate] = useState(seed.issuedDate);
  const [dueDate, setDueDate] = useState(seed.dueDate);
  const [terms, setTerms] = useState(seed.footerNote);
  const [lines, setLines] = useState<Line[]>(() =>
    seed.lines.length
      ? seed.lines.map((l) => ({
          description: l.description,
          // The seed carries quantity × unitPrice; the overlay edits the line total.
          amount: l.quantity * l.unitPrice ? String(l.quantity * l.unitPrice) : "",
        }))
      : [{ ...BLANK }],
  );

  const total = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0);

  function setLine(i: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l, x) => (x === i ? { ...l, ...patch } : l)));
  }

  /** Voice-fill — speak the invoice, Gemini drafts bill-to + every line (WEB-376). */
  async function voiceFill(audio: AudioCapture) {
    const res = await generateInvoiceDraft({
      description: seed.sectionHeading,
      audioBase64: audio.base64,
      audioMime: audio.mime,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    if (res.lines.length) {
      setLines(res.lines.map((l) => ({ description: l.description, amount: String(l.quantity * l.unitPrice) })));
    }
    if (res.billTo.name) setBillTo(res.billTo.name);
    toast.success("Invoice filled from your voice — review it before sending.");
  }

  async function send() {
    const lineItems = lines
      .filter((l) => l.description.trim())
      .map((l) => ({ description: l.description.trim(), quantity: 1, unitPrice: Number(l.amount) || 0 }));
    if (!lineItems.length) {
      toast.error("Add at least one line item.");
      return;
    }
    if (!billTo.trim()) {
      toast.error("Add a recipient name.");
      return;
    }
    if (!seed.recip.email.trim()) {
      toast.error("Add a customer email on this job so they receive the invoice.");
      return;
    }

    setPending(true);
    try {
      const saved = await updateInvoiceDraft(jobId, {
        name: billTo.trim(),
        phone: seed.recip.phone,
        email: seed.recip.email,
        address: seed.recip.address,
        lineItems,
        taxRate: seed.taxRate,
        invoiceNumber,
        issuedDate,
        dueDate,
        sectionHeading: seed.sectionHeading,
        footerNote: terms,
      });
      if (saved.error) {
        toast.error(saved.error);
        return;
      }
      const sent = await sendInvoice(jobId);
      if (sent.error) {
        toast.error(
          sent.code === "payouts_not_ready"
            ? "Connect your bank details in Settings → Money before invoicing."
            : sent.error,
        );
        return;
      }
      toast.success(sent.emailSent ? `Invoice sent to ${sent.customerEmail ?? "the customer"}` : "Invoice sent");
      setOpen(false);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass(variant)}>
        {label}
      </button>

      <PreviewOverlay
        open={open}
        onClose={() => setOpen(false)}
        title="New invoice"
        subtitle={[seed.sectionHeading, billTo].filter(Boolean).join(" · ")}
      >
        <div className="bg-paper">
          <div className="space-y-5 p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={FIELD_LABEL}>Bill to</label>
                <input className={FIELD} value={billTo} disabled={pending} onChange={(e) => setBillTo(e.target.value)} />
              </div>
              <div>
                <label className={FIELD_LABEL}>Invoice number</label>
                <input
                  className={FIELD}
                  value={invoiceNumber}
                  disabled={pending}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                />
              </div>
              <div>
                <label className={FIELD_LABEL}>Issue date</label>
                <input
                  className={FIELD}
                  type="date"
                  value={issuedDate}
                  disabled={pending}
                  onChange={(e) => setIssuedDate(e.target.value)}
                />
              </div>
              <div>
                <label className={FIELD_LABEL}>Due date</label>
                <input
                  className={FIELD}
                  type="date"
                  value={dueDate}
                  disabled={pending}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-[13px] font-semibold text-ink">Items</p>
              <div className="space-y-2">
                {lines.map((l, i) => (
                  <div key={i} className="grid grid-cols-[1fr_120px_28px] gap-2">
                    <input
                      className={FIELD}
                      value={l.description}
                      disabled={pending}
                      placeholder="Description"
                      onChange={(e) => setLine(i, { description: e.target.value })}
                    />
                    <input
                      className={`${FIELD} text-right tabular-nums`}
                      value={l.amount}
                      disabled={pending}
                      inputMode="decimal"
                      placeholder="0.00"
                      onChange={(e) => setLine(i, { amount: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => setLines((prev) => (prev.length > 1 ? prev.filter((_, x) => x !== i) : [{ ...BLANK }]))}
                      disabled={pending}
                      aria-label="Remove item"
                      className="flex h-[38px] w-[38px] items-center justify-center rounded-full text-faint transition-colors hover:bg-ink/5 hover:text-red-600 disabled:opacity-50 active:bg-ink/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setLines((prev) => [...prev, { ...BLANK }])}
                disabled={pending}
                className={ADD_LINE}
              >
                <Plus className="h-3.5 w-3.5" /> Add line item
              </button>
            </div>

            <div>
              <label className={FIELD_LABEL}>Payment terms</label>
              <input className={FIELD} value={terms} disabled={pending} onChange={(e) => setTerms(e.target.value)} />
            </div>

            {/* Amount due — the money figure, in the blue money accent (rule #2). */}
            <div className="flex items-baseline justify-between border-t border-line pt-3">
              <span className="text-[13px] text-faint">Amount due</span>
              <span className="text-[22px] font-semibold tracking-[-0.02em] tabular-nums text-brand-600">{gbp(total)}</span>
            </div>
          </div>

          <OverlayFooter>
            <VoiceFillMic label="Fill this invoice by voice" onAudio={voiceFill} disabled={pending} />
            <button type="button" onClick={send} disabled={pending} className={buttonClass("money")}>
              {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Send invoice
            </button>
          </OverlayFooter>
        </div>
      </PreviewOverlay>
    </>
  );
}
