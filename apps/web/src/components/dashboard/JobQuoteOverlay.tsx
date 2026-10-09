"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2 } from "@/lib/icons";
import PreviewOverlay from "./PreviewOverlay";
import { buttonClass } from "./Button";
import { FIELD, FIELD_LABEL, TEXTAREA, ADD_LINE, VoiceFillMic, OverlayFooter, gbp } from "./JobDocOverlayKit";
import { saveOfficialQuote, sendQuote, generateQuoteDraft } from "@/app/dashboard/quotes/actions";
import { toast } from "@/lib/toast";
import type { Quote } from "@/lib/types";
import type { AudioCapture } from "@/lib/useMicRecorder";

/**
 * Create / edit-and-send the job's quote, in place (WEB-446). Launched from the Job
 * record's Quote tab — the old right-rail "Linked" chips that used to open a preview
 * are deleted, so the tab itself is the entry point.
 *
 * Real backend, no parallel path: `saveOfficialQuote` (the same action the full-page
 * <QuoteEditor> saves through) then `sendQuote` (the send-quote edge function). The
 * footer's one action does both — the founder's spec is a single Send quote button, so
 * "save" is implicit in sending. Sending a quote moves no money → onyx, never blue (#2).
 */
type Line = { description: string; hours: string; cost: string };

const BLANK: Line = { description: "", hours: "", cost: "" };

function toLines(q: Quote | null): Line[] {
  const items = q?.line_items ?? [];
  if (!items.length) return [{ ...BLANK }];
  return items.map((li) => ({
    description: li.description ?? "",
    hours: li.estimated_hours ? String(li.estimated_hours) : "",
    cost: li.estimated_cost ? String(li.estimated_cost) : "",
  }));
}

export default function JobQuoteOverlay({
  jobId,
  seed,
  customer,
  phone,
  email,
  address,
  hasQuote,
}: {
  jobId: string;
  seed: Quote | null;
  customer: string;
  phone: string | null;
  email: string | null;
  address: string;
  hasQuote: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const [customerName, setCustomerName] = useState(seed?.customer_name || customer);
  const [summary, setSummary] = useState(seed?.job_summary ?? "");
  const [notes, setNotes] = useState(seed?.notes ?? "");
  const [lines, setLines] = useState<Line[]>(() => toLines(seed));

  const total = lines.reduce((sum, l) => sum + (Number(l.cost) || 0), 0);

  function setLine(i: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l, x) => (x === i ? { ...l, ...patch } : l)));
  }

  /** Voice-fill — speak the job, Gemini drafts the whole quote (WEB-71's action). */
  async function voiceFill(audio: AudioCapture) {
    const res = await generateQuoteDraft({
      name: customerName,
      phone: phone ?? "",
      email: email ?? "",
      address,
      description: summary,
      audioBase64: audio.base64,
      audioMime: audio.mime,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    const q = res.quote;
    if (q.job_summary) setSummary(q.job_summary);
    if (q.notes) setNotes(q.notes);
    if (q.customer_name) setCustomerName(q.customer_name);
    if (q.line_items?.length) setLines(toLines(q));
    toast.success("Quote filled from your voice — review it before sending.");
  }

  async function send() {
    const line_items = lines
      .filter((l) => l.description.trim())
      .map((l) => ({
        description: l.description.trim(),
        estimated_hours: Number(l.hours) || 0,
        estimated_cost: Number(l.cost) || 0,
      }));
    if (!line_items.length) {
      toast.error("Add at least one line item.");
      return;
    }
    if (!email?.trim()) {
      toast.error("Add a customer email on this job so they can receive the quote.");
      return;
    }

    setPending(true);
    try {
      // Preserve everything the overlay doesn't edit (materials, urgency, service
      // category) so sending from here never silently drops quote content.
      const quote: Quote = {
        ...(seed ?? {}),
        customer_name: customerName.trim() || customer,
        customer_address: seed?.customer_address ?? address,
        job_summary: summary.trim(),
        line_items,
        materials: seed?.materials ?? [],
        total_estimate_low: total,
        total_estimate_high: total,
        notes: notes.trim(),
        urgency: seed?.urgency ?? "routine",
        timestamp: new Date().toISOString(),
        customer_description: seed?.customer_description ?? "",
      };

      const saved = await saveOfficialQuote(jobId, quote);
      if (saved.error) {
        toast.error(saved.error);
        return;
      }
      const sent = await sendQuote(jobId);
      if (!sent.ok) {
        toast.error(sent.error || "Couldn't send the quote.");
        return;
      }
      toast.success("Quote sent");
      setOpen(false);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass("utility")}>
        {hasQuote ? "Edit quote" : "New quote"}
      </button>

      <PreviewOverlay
        open={open}
        onClose={() => setOpen(false)}
        title={hasQuote ? "Edit quote" : "New quote"}
        subtitle={[summary || "This job", customerName].filter(Boolean).join(" · ")}
      >
        <div className="bg-paper">
          <div className="space-y-5 p-5">
            <div>
              <label className={FIELD_LABEL}>Customer</label>
              <input
                className={FIELD}
                value={customerName}
                disabled={pending}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>

            <div>
              <label className={FIELD_LABEL}>Job summary</label>
              <input
                className={FIELD}
                value={summary}
                disabled={pending}
                placeholder="What's the work?"
                onChange={(e) => setSummary(e.target.value)}
              />
            </div>

            <div>
              <p className="mb-2 text-[13px] font-semibold text-ink">Line items</p>
              <div className="space-y-2">
                {lines.map((l, i) => (
                  <div key={i} className="grid grid-cols-[1fr_64px_96px_28px] gap-2">
                    <input
                      className={FIELD}
                      value={l.description}
                      disabled={pending}
                      placeholder="Description"
                      onChange={(e) => setLine(i, { description: e.target.value })}
                    />
                    <input
                      className={FIELD}
                      value={l.hours}
                      disabled={pending}
                      inputMode="decimal"
                      placeholder="hrs"
                      onChange={(e) => setLine(i, { hours: e.target.value })}
                    />
                    <input
                      className={`${FIELD} text-right tabular-nums`}
                      value={l.cost}
                      disabled={pending}
                      inputMode="decimal"
                      placeholder="0.00"
                      onChange={(e) => setLine(i, { cost: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => setLines((prev) => (prev.length > 1 ? prev.filter((_, x) => x !== i) : [{ ...BLANK }]))}
                      disabled={pending}
                      aria-label="Remove line item"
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
              <label className={FIELD_LABEL}>Notes for the customer</label>
              <textarea
                rows={2}
                className={TEXTAREA}
                value={notes}
                disabled={pending}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between border-t border-line pt-3 text-[13px]">
              <span className="text-faint">Total estimate</span>
              <span className="text-[16px] font-semibold tabular-nums text-ink">{gbp(total)}</span>
            </div>
          </div>

          <OverlayFooter>
            <VoiceFillMic label="Fill this quote by voice" onAudio={voiceFill} disabled={pending} />
            <button type="button" onClick={send} disabled={pending} className={buttonClass("primary")}>
              {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Send quote
            </button>
          </OverlayFooter>
        </div>
      </PreviewOverlay>
    </>
  );
}
