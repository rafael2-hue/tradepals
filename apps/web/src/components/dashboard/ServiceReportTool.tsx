"use client";

import { useMemo, useState, useTransition } from "react";
import { Loader2, Download } from "@/lib/icons";
import { createClient } from "@/lib/supabase/client";
import { addDocument } from "@/app/dashboard/documents/actions";
import { generateServiceReport } from "@/app/dashboard/tools/service-report/actions";
import Page from "./Page";
import { ToolAssistButtons, useRegisterToolAssist, type ToolAssistInput, type ToolAssistResult } from "./ToolAssist";
import { toast } from "@/lib/toast";
import type { LinkTargets, DocLinkType } from "@/lib/documents";

// Header action pills (rule #16 · #13) — sit in the PageHeader cluster next to the
// voice/AI buttons. Primary (non-money) = onyx; utility = white pill + faint shadow.
const HBTN_PRIMARY =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-[12px] font-medium text-white hover:bg-primary-hover disabled:opacity-50";
const HBTN_UTIL =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50";

/**
 * Service / Callout / Maintenance report tool (WEB-357 · header WEB-372 · canvas
 * WEB-380) — fill a reactive-visit report (manually or by voice/AI/photo), then export
 * a PDF or save it into the Document Folder. The Record voice / Autofill with AI /
 * Scan-photo cluster lives in the shared PageHeader (WEB-369 ToolAssist); content sits
 * directly on the canvas (no inner cards, #17). PDF via pdf-lib.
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
  const [busy, startBusy] = useTransition();

  const allTargets = useMemo(
    () => [...targets.jobs, ...targets.projects, ...targets.customers],
    [targets],
  );

  const filename = useMemo(
    () => `Service report${date ? ` ${date}` : ""}${site ? ` - ${site}` : ""}.pdf`.replace(/[\\/:*?"<>|]/g, "-"),
    [date, site],
  );

  function setField(k: FieldKey, v: string) {
    setFields((prev) => ({ ...prev, [k]: v }));
  }

  function onLinkChange(value: string) {
    setLinkValue(value);
    if (!value) return;
    const [, id] = value.split(":");
    const match = allTargets.find((t) => t.id === id);
    if (match && !site.trim()) setSite(match.name);
  }

  // WEB-372 — the header's Record voice / Autofill with AI / Scan-photo cluster fills
  // the report from the typed notes, a spoken note, or a photo of the fault.
  const autofill = async (input: ToolAssistInput): Promise<ToolAssistResult> => {
    const res = await generateServiceReport({
      description,
      audioBase64: input.audioBase64,
      audioMime: input.audioMime,
      imageBase64: input.imageBase64,
      imageMime: input.imageMime,
    });
    if (res.ok) {
      // Only overwrite a field the AI actually filled — never blank existing edits.
      setFields((prev) => {
        const next = { ...prev };
        (Object.keys(res.fields) as FieldKey[]).forEach((k) => {
          if (res.fields[k]?.trim()) next[k] = res.fields[k];
        });
        return next;
      });
    }
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  };
  useRegisterToolAssist(autofill, { camera: true });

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
        toast.error(e instanceof Error ? e.message : "Export failed.");
      }
    });
  }

  function saveToDocuments() {
    startBusy(async () => {
      try {
        const blob = await buildPdfBlob();
        const supabase = createClient();
        const path = `${userId}/service-reports/${Date.now()}.pdf`;
        const { error: upErr } = await supabase.storage.from("documents").upload(path, blob, { upsert: true });
        if (upErr) {
          toast.error("Couldn't save to Documents.");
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
          toast.error(res.error);
          return;
        }
        toast.success("Saved to Documents");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Save failed.");
      }
    });
  }

  const headerActions = (
    <div className="flex items-center gap-2">
      <ToolAssistButtons />
      <button onClick={downloadPdf} disabled={busy} title="Download PDF" className={HBTN_PRIMARY}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Download PDF
      </button>
      <button onClick={saveToDocuments} disabled={busy} title="Save to Documents" className={HBTN_UTIL}>
        Save
      </button>
    </div>
  );

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "More tools", href: "/dashboard/tools" }, { label: "Service report" }]}
      title="Service report"
      actions={headerActions}
    >
      <div className="space-y-6">
      <section>
        <h2 className="text-[13px] font-semibold text-ink">Visit details</h2>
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

      <section>
        <h2 className="text-[13px] font-semibold text-ink">Describe the visit</h2>
        <p className="mt-0.5 text-[13px] text-faint">
          Type it here, or use <span className="text-ink">Record voice</span> / <span className="text-ink">Scan / Photo</span> at the
          top-right — then <span className="text-ink">Autofill with AI</span> splits it into the report fields below to edit.
        </p>
        <textarea
          className={`${AREA} mt-3`}
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder='e.g. "Customer reported tripping RCD in the kitchen. Found a faulty dishwasher element. Isolated the circuit, advised replacement, fitted a new 20A RCBO. Recommend replacing the dishwasher."'
        />
      </section>

      <section>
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

      </div>
    </Page>
  );
}
