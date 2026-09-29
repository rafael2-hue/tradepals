"use client";

/**
 * WEB-436 — INTERACTIVE MOCK (no-auth route: /mock/cert-modal)
 *
 * Purpose: let the founder click through the certificate tool opening as a
 * blurred-background MODAL over a job record, and pick between two header
 * button-style options — BEFORE any real build. Nothing here is wired to real
 * data; it mirrors the real primitives (PreviewOverlay backdrop/panel,
 * CertHeaderActions button classes, design tokens) so the look is faithful.
 *
 * This route is deliberately self-contained (one file) and touches nothing in
 * the real app. Delete `src/app/mock/` once the direction is approved and the
 * real build lands (PreviewOverlay launched from JobCertificates.tsx).
 */

import { useEffect, useState } from "react";
import {
  X,
  Mic,
  Image as ImageIcon,
  Download,
  Eye,
  Paperclip,
  Plus,
  FileText,
  Check,
} from "@/lib/icons";

type BtnStyle = "A" | "B";

/* ------------------------------------------------------------------ */
/* shared bits                                                         */
/* ------------------------------------------------------------------ */

const INPUT =
  "w-full rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[13px] text-ink placeholder:text-faint focus:outline-none focus:ring-1 focus:ring-ink/20";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="px-5 py-4">
      <h3 className="mb-3 text-[13px] font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

function Field({
  label,
  value,
  placeholder,
  as = "input",
  options,
}: {
  label: string;
  value?: string;
  placeholder?: string;
  as?: "input" | "select" | "textarea";
  options?: string[];
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11.5px] font-medium text-muted">{label}</span>
      {as === "select" ? (
        <select className={INPUT} defaultValue={value}>
          {(options ?? []).map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : as === "textarea" ? (
        <textarea rows={3} className={INPUT} defaultValue={value} placeholder={placeholder} />
      ) : (
        <input className={INPUT} defaultValue={value} placeholder={placeholder} />
      )}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* header actions — the TWO options the founder is choosing between    */
/* ------------------------------------------------------------------ */

const FILLED =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium shadow-button transition-colors";
const SAVE = `${FILLED} bg-ink text-paper hover:bg-ink-700`;
const DOWNLOAD = `${FILLED} bg-brand-500 text-white hover:bg-brand-600`;
// Style A — the current look: AI actions are neutral TEXT (no border, no fill).
const AI_TEXT =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-[12px] font-medium text-muted transition-colors hover:bg-canvas hover:text-ink";
// Style B — compact: AI actions collapse to icon-only UTILITY buttons (white + border).
const AI_ICON =
  "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-paper text-ink shadow-button transition-colors hover:bg-canvas";

function HeaderActions({ style, onFlash }: { style: BtnStyle; onFlash: (m: string) => void }) {
  if (style === "A") {
    return (
      <div className="flex items-center gap-2">
        <button className={AI_TEXT} onClick={() => onFlash("🎙️ Recording… (mock)")}>
          <Mic className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Autofill with AI</span>
        </button>
        <button className={AI_TEXT} onClick={() => onFlash("📷 Reading photos… (mock)")}>
          <ImageIcon className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Photo Capture with AI</span>
        </button>
        <button className={SAVE} onClick={() => onFlash("Saved (mock)")}>
          Save certificate
        </button>
        <button className={DOWNLOAD} onClick={() => onFlash("Opening PDF… (real: WEB-434)")}>
          <Download className="h-3.5 w-3.5" /> Download
        </button>
      </div>
    );
  }
  // Style B — compact toolbar
  return (
    <div className="flex items-center gap-2">
      <button
        className={AI_ICON}
        title="Autofill with AI"
        aria-label="Autofill with AI"
        onClick={() => onFlash("🎙️ Recording… (mock)")}
      >
        <Mic className="h-3.5 w-3.5" />
      </button>
      <button
        className={AI_ICON}
        title="Photo Capture with AI"
        aria-label="Photo Capture with AI"
        onClick={() => onFlash("📷 Reading photos… (mock)")}
      >
        <ImageIcon className="h-3.5 w-3.5" />
      </button>
      <button className={SAVE} onClick={() => onFlash("Saved (mock)")}>
        Save
      </button>
      <button className={DOWNLOAD} onClick={() => onFlash("Opening PDF… (real: WEB-434)")}>
        <Download className="h-3.5 w-3.5" /> Download
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* the certificate MODAL (mirrors PreviewOverlay backdrop + panel)     */
/* ------------------------------------------------------------------ */

function CertModal({
  open,
  onClose,
  style,
  onFlash,
}: {
  open: boolean;
  onClose: () => void;
  style: BtnStyle;
  onFlash: (m: string) => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Electrical Installation Condition Report"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-lift"
        onClick={(e) => e.stopPropagation()}
      >
        {/* header — title + the four cert actions (the piece being reviewed) */}
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold text-ink">
              EICR — Electrical Installation Condition Report
            </div>
            <div className="mt-0.5 truncate text-[11.5px] text-faint">
              Job #1042 · 14 Oakfield Road, Bristol · draft
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <HeaderActions style={style} onFlash={onFlash} />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-faint transition-colors hover:bg-canvas hover:text-ink"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* body — representative cert fields, content sits directly on canvas (#17) */}
        <div className="min-h-0 flex-1 divide-y divide-line overflow-y-auto bg-canvas">
          <Section title="Certificate">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Certificate number" value="EICR-2026-0142" />
              <Field label="Certification body" value="NICEIC" />
              <Field
                label="Overall condition"
                as="select"
                value="Satisfactory"
                options={["Satisfactory", "Unsatisfactory"]}
              />
              <Field
                label="Status"
                as="select"
                value="In progress"
                options={["In progress", "Completed"]}
              />
            </div>
          </Section>

          <Section title="Client & installation">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Client name" value="Sarah Whitfield" />
              <Field label="Client phone" value="07700 900142" />
              <Field label="Installation address" value="14 Oakfield Road, Bristol BS8 2AT" />
              <Field label="Installation description" value="3-bed domestic, consumer unit upgrade" />
            </div>
          </Section>

          <Section title="Supply, earthing & dates">
            <div className="grid grid-cols-3 gap-3">
              <Field label="Supply type" value="TN-C-S" />
              <Field label="Earthing" value="PME" />
              <Field label="Nominal voltage" value="230 V" />
              <Field label="Date of inspection" value="2026-07-16" />
              <Field label="Next inspection" value="2031-07-16" />
              <Field label="Zdb (Ω)" value="0.28" />
            </div>
          </Section>

          <Section title="Circuits (Schedule of test results)">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="text-[11px] text-muted">
                    <th className="py-1.5 pr-3 font-medium">No.</th>
                    <th className="py-1.5 pr-3 font-medium">Designation</th>
                    <th className="py-1.5 pr-3 font-medium">OCPD</th>
                    <th className="py-1.5 pr-3 font-medium">Rating</th>
                    <th className="py-1.5 pr-3 font-medium">R1+R2</th>
                    <th className="py-1.5 pr-3 font-medium">Zs</th>
                    <th className="py-1.5 pr-3 font-medium">RCD</th>
                  </tr>
                </thead>
                <tbody className="text-ink">
                  {[
                    ["1", "Ring — sockets ground", "Type B", "32 A", "0.41", "0.68", "30 mA"],
                    ["2", "Lighting — ground", "Type B", "6 A", "0.52", "0.79", "—"],
                    ["3", "Cooker", "Type B", "32 A", "0.38", "0.61", "30 mA"],
                  ].map((r) => (
                    <tr key={r[0]} className="border-t border-line/60">
                      {r.map((c, i) => (
                        <td key={i} className="py-1.5 pr-3">
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              className="mt-3 inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-paper px-3 text-[12px] font-medium text-ink shadow-button hover:bg-canvas"
              onClick={() => onFlash("Add circuit (mock)")}
            >
              <Plus className="h-3.5 w-3.5" /> Add circuit
            </button>
          </Section>

          <Section title="Observations">
            <div className="rounded-md border border-line bg-paper px-3 py-2 text-[12px] text-ink">
              <span className="mr-2 rounded-md bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-muted">
                C3
              </span>
              No RCD protection on the lighting circuit — improvement recommended.
            </div>
            <button
              className="mt-3 inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-paper px-3 text-[12px] font-medium text-ink shadow-button hover:bg-canvas"
              onClick={() => onFlash("Add observation (mock)")}
            >
              <Plus className="h-3.5 w-3.5" /> Add observation
            </button>
          </Section>

          <Section title="Overall comments">
            <Field
              label=""
              as="textarea"
              value="Installation in satisfactory condition. One C3 improvement noted above."
            />
          </Section>
        </div>

        {/* footer — completion actions: attach to job + view (Save/Download live in the header) */}
        <div className="flex items-center justify-between gap-3 border-t border-line bg-paper px-4 py-3">
          <span className="text-[11.5px] text-faint">
            On completion the electrician saves, downloads the PDF, and attaches it to the job.
          </span>
          <div className="flex items-center gap-2">
            <button
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-paper px-3 text-[12px] font-medium text-ink shadow-button hover:bg-canvas"
              onClick={() => onFlash("Opening PDF preview… (real: WEB-434)")}
            >
              <Eye className="h-3.5 w-3.5" /> View
            </button>
            <button
              className="inline-flex h-7 items-center gap-1.5 rounded-md bg-ink px-3 text-[12px] font-medium text-paper shadow-button hover:bg-ink-700"
              onClick={() => onFlash("Attached to job #1042 ✓ (mock)")}
            >
              <Paperclip className="h-3.5 w-3.5" /> Attach to job
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* the page — a faux job record behind the modal                       */
/* ------------------------------------------------------------------ */

const JOB_TABS = ["Overview", "Quote", "Invoice", "Certificate", "Photos", "Notes", "Activity"];

export default function CertModalMockPage() {
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<BtnStyle>("A");
  const [flash, setFlash] = useState<string | null>(null);

  function onFlash(m: string) {
    setFlash(m);
    window.clearTimeout((onFlash as unknown as { _t?: number })._t);
    (onFlash as unknown as { _t?: number })._t = window.setTimeout(() => setFlash(null), 2200);
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* mock banner */}
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-paper px-5 py-3">
        <span className="rounded-md bg-ink px-2 py-0.5 text-[11px] font-semibold text-paper">MOCK</span>
        <span className="text-[12.5px] text-muted">
          WEB-436 · certificate tool as a blurred-bg modal over the job record. Not wired to real data.
        </span>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[11.5px] font-medium text-muted">Header button style:</span>
          <div className="flex overflow-hidden rounded-md border border-line">
            <button
              onClick={() => setStyle("A")}
              className={`px-3 py-1 text-[12px] font-medium ${
                style === "A" ? "bg-ink text-paper" : "bg-paper text-muted hover:bg-canvas"
              }`}
            >
              A · Labeled
            </button>
            <button
              onClick={() => setStyle("B")}
              className={`px-3 py-1 text-[12px] font-medium ${
                style === "B" ? "bg-ink text-paper" : "bg-paper text-muted hover:bg-canvas"
              }`}
            >
              B · Compact
            </button>
          </div>
        </div>
      </div>

      {/* faux control-center canvas */}
      <div className="mx-auto max-w-5xl px-5 py-6">
        <div className="rounded-2xl border border-line bg-paper shadow-button">
          {/* breadcrumb header */}
          <div className="px-5 pt-4">
            <div className="text-[12px] text-faint">
              Workspace <span className="text-line">›</span> Jobs{" "}
              <span className="text-line">›</span>{" "}
              <span className="text-ink">#1042 — 14 Oakfield Road</span>
            </div>
          </div>
          {/* job tabs — scroll-contained on mobile so the strip never overflows the card (WEB-473) */}
          <div className="mt-3 flex gap-4 overflow-x-auto border-b border-line px-5">
            {JOB_TABS.map((t) => {
              const active = t === "Certificate";
              return (
                <span
                  key={t}
                  className={`-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2 text-[13px] ${
                    active
                      ? "border-ink font-medium text-ink"
                      : "border-transparent text-muted"
                  }`}
                >
                  {t}
                </span>
              );
            })}
          </div>

          {/* Certificate tab content */}
          <div className="px-5 py-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-ink">Certificates</h2>
              <button
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-paper px-3 text-[12px] font-medium text-ink shadow-button hover:bg-canvas"
                onClick={() => onFlash("Add certificate menu (mock)")}
              >
                <Plus className="h-3.5 w-3.5" /> Add certificate
              </button>
            </div>

            {/* one linked cert row */}
            <div className="flex items-center justify-between rounded-md border border-line bg-paper px-3.5 py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-canvas text-muted">
                  <FileText className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-[13px] font-medium text-ink">
                    EICR — Electrical Installation Condition Report
                  </div>
                  <div className="text-[11.5px] text-faint">
                    EICR-2026-0142 · In progress ·{" "}
                    <span className="inline-flex items-center gap-1 text-muted">
                      <Check className="h-3 w-3" /> Satisfactory
                    </span>
                  </div>
                </div>
              </div>
              <button
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-paper px-3 text-[12px] font-medium text-ink shadow-button hover:bg-canvas"
                onClick={() => setOpen(true)}
              >
                Open certificate
              </button>
            </div>

            <p className="mt-4 text-[12px] text-faint">
              Click <span className="font-medium text-muted">Open certificate</span> to see it open
              as a modal over this record. Toggle the button style (top-right) to compare A vs B.
            </p>
          </div>
        </div>
      </div>

      <CertModal open={open} onClose={() => setOpen(false)} style={style} onFlash={onFlash} />

      {/* tiny self-contained toast (no <Toaster> on this no-auth route) */}
      {flash ? (
        <div className="fixed bottom-5 right-5 z-[60] rounded-md border border-line bg-paper px-3.5 py-2 text-[12.5px] text-ink shadow-lift">
          {flash}
        </div>
      ) : null}
    </div>
  );
}
