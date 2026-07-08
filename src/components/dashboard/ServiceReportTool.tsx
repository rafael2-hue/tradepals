"use client";

import { useMemo, useState, useTransition } from "react";
import { Mic, Square, Sparkles, Loader2, Download, Check } from "@/lib/icons";
import { useMicRecorder, type AudioCapture } from "@/lib/useMicRecorder";
import { createClient } from "@/lib/supabase/client";
import { addDocument } from "@/app/dashboard/documents/actions";
import { generateServiceReport } from "@/app/dashboard/tools/service-report/actions";
import type { LinkTargets, DocLinkType } from "@/lib/documents";

/**
 * Service / Callout / Maintenance report tool (WEB-357) — fill a reactive-visit
 * report (manually or by voice/AI), then export a PDF or save it into the Document
 * Folder. Mirrors the Tests tool's voice-fill + save-to-documents pattern; the PDF
 * is generated client-side with pdf-lib and uploaded to the `documents` bucket.
 */
const FIELD =
  "h-[40px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const AREA =
  "w-full rounded-lg border border-line bg-canvas px-3 py-2 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper resize-y";
const LABEL = "text-[12px] text-faint";
const PDF_MIME = "application/pdf";

type FieldKey = "reportedFault" | "findings" | "workCarriedOut" | "partsUsed" | "recommendations";
const SECTIONS: { key: FieldKey; label: string; placeholder: string }[] = [
  { key: "reportedFault", label: "Reported fault", placeholder: "What the customer reported." },
  { key: "findings", label: "Findings", placeholder: "What you found on inspection." },
  { key: "workCarriedOut", label: "Work carried out", placeholder: "The work done on this visit." },
  { key: "partsUsed", label: "Parts used", placeholder: "Materials / parts fitted (one per line)." },
  { key: "recommendations", label: "Recommendations / further works", placeholder: "Any further works recommended." },
];

/** WinAnsi-safe text for pdf-lib's standard fonts (strip glyphs Helvetica can't encode). */
function toWinAnsi(s: string): string {
  const mapped = (s || "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/Ω/g, " ohm");
  // Keep tab/newlines, printable ASCII, and Latin-1 supplement (all WinAnsi-encodable).
  let out = "";
  for (const ch of mapped) {
    const c = ch.codePointAt(0) ?? 0;
    if (c === 9 || c === 10 || c === 13 || (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff)) out += ch;
  }
  return out;
}

export default function ServiceReportTool({
  userId,
  business,
  engineer,
  today,
  targets,
}: {
  userId: string;
  business: string;
  engineer: string;
  today: string;
  targets: LinkTargets;
}) {
  const mic = useMicRecorder();
  const [date, setDate] = useState(today);
  const [site, setSite] = useState("");
  const [reference, setReference] = useState("");
  const [linkValue, setLinkValue] = useState(""); // "" | "job:ID" | "project:ID" | "customer:ID"
  const [engineerName, setEngineerName] = useState(engineer || business);
  const [customerSig, setCustomerSig] = useState("");
  const [fields, setFields] = useState<Record<FieldKey, string>>({
    reportedFault: "",
    findings: "",
    workCarriedOut: "",
    partsUsed: "",
    recommendations: "",
  });

  const [description, setDescription] = useState("");
  const [generating, setGenerating] = useState(false);
  const [busy, startBusy] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const allTargets = useMemo(
    () => [...targets.jobs, ...targets.projects, ...targets.customers],
    [targets],
  );

  const filename = useMemo(
    () => `Service report${date ? ` ${date}` : ""}${site ? ` - ${site}` : ""}.pdf`.replace(/[\\/:*?"<>|]/g, "-"),
    [date, site],
  );

  function setField(k: FieldKey, v: string) {
    setSaved(false);
    setFields((prev) => ({ ...prev, [k]: v }));
  }

  function onLinkChange(value: string) {
    setLinkValue(value);
    if (!value) return;
    const [, id] = value.split(":");
    const match = allTargets.find((t) => t.id === id);
    if (match && !site.trim()) setSite(match.name);
  }

  async function generate(audio?: AudioCapture) {
    setError(null);
    setGenerating(true);
    const res = await generateServiceReport({ description, audioBase64: audio?.base64, audioMime: audio?.mime });
    setGenerating(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    // Only overwrite a field the AI actually filled — never blank existing edits.
    setFields((prev) => {
      const next = { ...prev };
      (Object.keys(res.fields) as FieldKey[]).forEach((k) => {
        if (res.fields[k]?.trim()) next[k] = res.fields[k];
      });
      return next;
    });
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

  async function buildPdfBlob(): Promise<Blob> {
    const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const pageW = 595.28;
    const pageH = 841.89;
    const margin = 50;
    const maxW = pageW - margin * 2;
    const ink = rgb(0.06, 0.06, 0.06);
    const grey = rgb(0.4, 0.4, 0.4);

    let page = doc.addPage([pageW, pageH]);
    let y = pageH - margin;

    function ensure(space: number) {
      if (y - space < margin) {
        page = doc.addPage([pageW, pageH]);
        y = pageH - margin;
      }
    }
    function wrap(text: string, f: typeof font, size: number, width = maxW): string[] {
      const out: string[] = [];
      for (const raw of toWinAnsi(text).split("\n")) {
        if (!raw.trim()) {
          out.push("");
          continue;
        }
        let line = "";
        for (const word of raw.split(/\s+/)) {
          const test = line ? `${line} ${word}` : word;
          if (f.widthOfTextAtSize(test, size) > width && line) {
            out.push(line);
            line = word;
          } else {
            line = test;
          }
        }
        if (line) out.push(line);
      }
      return out;
    }
    function drawBody(text: string, size = 10, f: typeof font = font, color = ink) {
      for (const ln of wrap(text || "-", f, size)) {
        ensure(size + 4);
        if (ln) page.drawText(ln, { x: margin, y: y - size, size, font: f, color });
        y -= size + 4;
      }
    }
    function heading(t: string) {
      y -= 10;
      ensure(13);
      page.drawText(toWinAnsi(t), { x: margin, y: y - 11, size: 11, font: bold, color: ink });
      y -= 11 + 5;
    }
    function metaRow(label: string, value: string) {
      const size = 10;
      const lines = wrap(value || "-", font, size, maxW - 120);
      lines.forEach((ln, i) => {
        ensure(size + 3);
        if (i === 0) page.drawText(label, { x: margin, y: y - size, size, font: bold, color: grey });
        if (ln) page.drawText(ln, { x: margin + 120, y: y - size, size, font, color: ink });
        y -= size + 3;
      });
      y -= 2;
    }

    // Header
    page.drawText(toWinAnsi(business || "Service report"), { x: margin, y: y - 16, size: 16, font: bold, color: ink });
    y -= 20;
    page.drawText("Service / Callout Report", { x: margin, y: y - 11, size: 11, font: bold, color: grey });
    y -= 16;
    page.drawLine({ start: { x: margin, y }, end: { x: pageW - margin, y }, thickness: 0.75, color: grey });
    y -= 14;

    // Meta
    metaRow("Attendance date", date);
    metaRow("Site / customer", site);
    if (reference.trim()) metaRow("Reference", reference);
    metaRow("Engineer", engineerName);

    // Report sections
    for (const s of SECTIONS) {
      heading(s.label);
      drawBody(fields[s.key]);
    }

    // Sign-off
    heading("Sign-off");
    drawBody("Engineer: " + (engineerName || "________________"), 10);
    drawBody("Customer: " + (customerSig || "________________"), 10);
    ensure(28);
    y -= 8;
    page.drawText("Signature: __________________________", { x: margin, y: y - 10, size: 10, font, color: ink });
    page.drawText("Date: " + toWinAnsi(date), { x: margin + 300, y: y - 10, size: 10, font, color: ink });
    y -= 20;

    const bytes = await doc.save();
    // Copy into a fresh ArrayBuffer-backed view so it satisfies BlobPart under strict lib types.
    return new Blob([new Uint8Array(bytes)], { type: PDF_MIME });
  }

  async function downloadPdf() {
    setError(null);
    startBusy(async () => {
      try {
        const blob = await buildPdfBlob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Export failed.");
      }
    });
  }

  function saveToDocuments() {
    setError(null);
    setSaved(false);
    startBusy(async () => {
      try {
        const blob = await buildPdfBlob();
        const supabase = createClient();
        const path = `${userId}/service-reports/${Date.now()}.pdf`;
        const { error: upErr } = await supabase.storage.from("documents").upload(path, blob, { upsert: true });
        if (upErr) {
          setError("Couldn't save to Documents.");
          return;
        }
        const [type, id] = linkValue ? (linkValue.split(":") as [DocLinkType, string]) : [null, null];
        const res = await addDocument({
          name: filename,
          path,
          size: blob.size,
          mime: PDF_MIME,
          kind: "document",
          jobId: type === "job" ? id : null,
          projectId: type === "project" ? id : null,
          contactId: type === "customer" ? id : null,
        });
        if (res.error) {
          setError(res.error);
          return;
        }
        setSaved(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Save failed.");
      }
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
        <h2 className="text-[14px] font-medium text-ink">Visit details</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <label className="flex flex-col gap-1">
            <span className={LABEL}>Attendance date</span>
            <input type="date" className={FIELD} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className={LABEL}>Site / customer</span>
            <input className={FIELD} value={site} onChange={(e) => setSite(e.target.value)} placeholder="Name or address" />
          </label>
          <label className="flex flex-col gap-1">
            <span className={LABEL}>Reference</span>
            <input className={FIELD} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. SR-001" />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className={LABEL}>Attach to (optional)</span>
            <select className={FIELD} value={linkValue} onChange={(e) => onLinkChange(e.target.value)}>
              <option value="">Not linked</option>
              {targets.jobs.length > 0 ? (
                <optgroup label="Jobs">
                  {targets.jobs.map((t) => <option key={`job:${t.id}`} value={`job:${t.id}`}>{t.name}</option>)}
                </optgroup>
              ) : null}
              {targets.projects.length > 0 ? (
                <optgroup label="Projects">
                  {targets.projects.map((t) => <option key={`project:${t.id}`} value={`project:${t.id}`}>{t.name}</option>)}
                </optgroup>
              ) : null}
              {targets.customers.length > 0 ? (
                <optgroup label="Customers">
                  {targets.customers.map((t) => <option key={`customer:${t.id}`} value={`customer:${t.id}`}>{t.name}</option>)}
                </optgroup>
              ) : null}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={LABEL}>Engineer</span>
            <input className={FIELD} value={engineerName} onChange={(e) => setEngineerName(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={LABEL}>Customer signature (name)</span>
            <input className={FIELD} value={customerSig} onChange={(e) => setCustomerSig(e.target.value)} placeholder="Optional" />
          </label>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
        <h3 className="text-[13px] font-medium text-ink-700">Fill by voice or AI</h3>
        <p className="mt-0.5 text-[13px] text-faint">Dictate or type what happened on the visit — AI splits it into the report fields below, then edit.</p>
        <textarea
          className={`${AREA} mt-3`}
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder='e.g. "Customer reported tripping RCD in the kitchen. Found a faulty dishwasher element. Isolated the circuit, advised replacement, fitted a new 20A RCBO. Recommend replacing the dishwasher."'
        />
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => generate()}
            disabled={generating || mic.recording}
            className="inline-flex h-[40px] items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Autofill with AI
          </button>
          {mic.supported ? (
            <button
              onClick={micToggle}
              disabled={generating}
              className={`inline-flex h-[40px] items-center gap-2 rounded-full px-4 text-[13px] font-medium disabled:opacity-60 ${
                mic.recording ? "border border-red-300 bg-red-50 text-red-700" : "bg-paper text-ink shadow-button hover:bg-canvas"
              }`}
            >
              {mic.recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {mic.recording ? "Stop & autofill" : "Record voice"}
            </button>
          ) : null}
          {generating ? <span className="text-[13px] text-faint">Thinking…</span> : null}
        </div>
        {mic.error ? <p className="mt-2 text-[13px] text-red-600">{mic.error}</p> : null}
      </section>

      <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
        <div className="space-y-4">
          {SECTIONS.map((s) => (
            <label key={s.key} className="flex flex-col gap-1">
              <span className={LABEL}>{s.label}</span>
              <textarea
                className={AREA}
                rows={s.key === "reportedFault" ? 2 : 3}
                value={fields[s.key]}
                onChange={(e) => setField(s.key, e.target.value)}
                placeholder={s.placeholder}
              />
            </label>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={downloadPdf}
          disabled={busy}
          className="flex h-[44px] items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download PDF
        </button>
        <button
          onClick={saveToDocuments}
          disabled={busy}
          className="flex h-[44px] items-center gap-2 rounded-full bg-paper px-5 text-[13px] font-medium text-ink shadow-button hover:bg-canvas disabled:opacity-50"
        >
          Save to Documents
        </button>
        {saved ? (
          <span className="inline-flex items-center gap-1 text-[13px] text-green-600">
            <Check className="h-4 w-4" /> Saved to Documents
          </span>
        ) : null}
        {error ? <span className="text-[13px] text-red-600">{error}</span> : null}
      </div>
    </div>
  );
}
