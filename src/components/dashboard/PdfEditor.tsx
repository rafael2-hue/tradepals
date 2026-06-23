"use client";

import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { Rnd } from "react-rnd";
import SignatureCanvas from "react-signature-canvas";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { Upload, Download, Trash2, Plus, X, Loader2, ChevronLeft, ChevronRight } from "@/lib/icons";

/**
 * PDF editor spike (WEB-132, foundation for WEB-131). Validates the OSS stack —
 * react-pdf (render) + react-rnd (movable/resizable overlay) + react-signature-canvas
 * (sign) + pdf-lib (flatten + export). Import a PDF → drop text boxes / a signature →
 * export a flattened PDF, all client-side (file never leaves the browser until saved).
 * Headless + skinned to our canvas.
 */
// pdf.js worker — CDN for the spike (self-host under /public for prod).
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

type Ann = {
  id: string;
  type: "text" | "sig";
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  dataUrl?: string;
};

const PAGE_W = 720; // rendered page width (px)
let counter = 0;
const uid = () => `a${++counter}`;

export default function PdfEditor() {
  const [mounted, setMounted] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [anns, setAnns] = useState<Ann[]>([]);
  const [origin, setOrigin] = useState<{ w: number; h: number } | null>(null); // page pts at scale 1
  const [renderW, setRenderW] = useState(PAGE_W);
  const [signing, setSigning] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sigRef = useRef<SignatureCanvas | null>(null);

  useEffect(() => setMounted(true), []);

  function reset(f: File | null) {
    setFile(f);
    setAnns([]);
    setPage(1);
    setNumPages(0);
    setError(null);
  }

  function addText() {
    setAnns((a) => [...a, { id: uid(), type: "text", page, x: 40, y: 40, w: 220, h: 36, text: "Text" }]);
  }
  function addSig(dataUrl: string) {
    setAnns((a) => [...a, { id: uid(), type: "sig", page, x: 60, y: 80, w: 200, h: 90, dataUrl }]);
    setSigning(false);
  }
  function patch(id: string, p: Partial<Ann>) {
    setAnns((a) => a.map((x) => (x.id === id ? { ...x, ...p } : x)));
  }
  function remove(id: string) {
    setAnns((a) => a.filter((x) => x.id !== id));
  }

  async function exportPdf() {
    if (!file || !origin) return;
    setExporting(true);
    setError(null);
    try {
      const bytes = await file.arrayBuffer();
      const doc = await PDFDocument.load(bytes);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      const scale = renderW / origin.w; // px per pt

      for (const ann of anns) {
        const p = pages[ann.page - 1];
        if (!p) continue;
        const ph = p.getSize().height;
        const xpt = ann.x / scale;
        if (ann.type === "text" && ann.text) {
          const sizePt = 16; // overlay font ~ 16px box text
          const yTopPt = ph - ann.y / scale;
          p.drawText(ann.text, { x: xpt, y: yTopPt - sizePt, size: sizePt, font, color: rgb(0.05, 0.05, 0.05) });
        } else if (ann.type === "sig" && ann.dataUrl) {
          const png = await doc.embedPng(ann.dataUrl);
          const wpt = ann.w / scale;
          const hpt = ann.h / scale;
          const ybotPt = ph - ann.y / scale - hpt;
          p.drawImage(png, { x: xpt, y: ybotPt, width: wpt, height: hpt });
        }
      }

      const out = await doc.save();
      const blob = new Blob([out as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = (file.name.replace(/\.pdf$/i, "") || "document") + "-edited.pdf";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  }

  if (!mounted) {
    return (
      <div className="flex min-h-[300px] items-center justify-center text-faint">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (!file) {
    return (
      <label className="flex min-h-[320px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line bg-canvas text-center">
        <Upload className="h-8 w-8 text-faint" />
        <span className="text-[14px] font-medium text-ink">Import a PDF to edit</span>
        <span className="text-[13px] text-faint">Add text + a signature, then export a flattened PDF.</span>
        <input
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => reset(e.target.files?.[0] ?? null)}
        />
      </label>
    );
  }

  const pageAnns = anns.filter((a) => a.page === page);

  return (
    <div>
      {/* Toolbar */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button onClick={addText} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper px-3 text-[13px] font-medium text-ink shadow-button hover:bg-canvas">
          <Plus className="h-4 w-4" /> Text
        </button>
        <button onClick={() => setSigning(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper px-3 text-[13px] font-medium text-ink shadow-button hover:bg-canvas">
          <Plus className="h-4 w-4" /> Signature
        </button>
        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-paper px-3 text-[13px] font-medium text-ink shadow-button hover:bg-canvas">
          <Upload className="h-4 w-4" /> Replace
          <input type="file" accept="application/pdf" className="hidden" onChange={(e) => reset(e.target.files?.[0] ?? null)} />
        </label>

        {numPages > 1 ? (
          <div className="ml-2 flex items-center gap-1 text-[13px] text-muted">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-canvas disabled:opacity-40">
              <ChevronLeft className="h-4 w-4" />
            </button>
            {page} / {numPages}
            <button onClick={() => setPage((p) => Math.min(numPages, p + 1))} disabled={page >= numPages} className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-canvas disabled:opacity-40">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        <button
          onClick={exportPdf}
          disabled={exporting}
          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-medium text-white hover:bg-ink-700 disabled:opacity-50"
        >
          {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Export PDF
        </button>
      </div>
      {error ? <p className="mb-2 text-[13px] text-red-600">{error}</p> : null}

      {/* Page + overlay */}
      <div className="overflow-auto rounded-2xl border border-line bg-canvas p-4">
        <Document file={file} onLoadSuccess={({ numPages: n }) => setNumPages(n)} loading={<div className="p-10 text-center text-faint"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></div>}>
          <div className="relative mx-auto w-fit shadow-soft">
            <Page
              pageNumber={page}
              width={renderW}
              renderTextLayer={false}
              renderAnnotationLayer={false}
              onLoadSuccess={(p) => {
                setOrigin({ w: p.originalWidth, h: p.originalHeight });
                setRenderW(PAGE_W);
              }}
            />
            {pageAnns.map((ann) => (
              <Rnd
                key={ann.id}
                size={{ width: ann.w, height: ann.h }}
                position={{ x: ann.x, y: ann.y }}
                bounds="parent"
                onDragStop={(_e, d) => patch(ann.id, { x: d.x, y: d.y })}
                onResizeStop={(_e, _dir, ref, _delta, pos) =>
                  patch(ann.id, { w: ref.offsetWidth, h: ref.offsetHeight, x: pos.x, y: pos.y })
                }
                className="group/ann rounded border border-dashed border-brand-400/60 hover:border-brand-500"
              >
                {ann.type === "text" ? (
                  <input
                    value={ann.text ?? ""}
                    onChange={(e) => patch(ann.id, { text: e.target.value })}
                    className="h-full w-full bg-transparent px-1 text-[16px] text-ink outline-none"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={ann.dataUrl} alt="signature" className="h-full w-full object-contain" />
                )}
                <button
                  onClick={() => remove(ann.id)}
                  className="absolute -right-2 -top-2 hidden h-5 w-5 items-center justify-center rounded-full bg-ink text-white group-hover/ann:flex"
                  aria-label="Remove"
                >
                  <X className="h-3 w-3" />
                </button>
              </Rnd>
            ))}
          </div>
        </Document>
      </div>

      {/* Signature pad modal */}
      {signing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setSigning(false)}>
          <div className="w-full max-w-md rounded-2xl border border-line bg-paper p-5 shadow-lift" onClick={(e) => e.stopPropagation()}>
            <p className="text-[13px] font-medium text-ink">Draw your signature</p>
            <div className="mt-3 overflow-hidden rounded-xl border border-line bg-canvas">
              <SignatureCanvas ref={sigRef} penColor="#0d0d0d" canvasProps={{ width: 420, height: 180, className: "w-full" }} />
            </div>
            <div className="mt-3 flex items-center justify-end gap-2">
              <button onClick={() => sigRef.current?.clear()} className="rounded-full px-3 py-1.5 text-[13px] text-muted hover:text-ink">Clear</button>
              <button onClick={() => setSigning(false)} className="rounded-full px-3 py-1.5 text-[13px] text-muted hover:text-ink">Cancel</button>
              <button
                onClick={() => {
                  const c = sigRef.current;
                  if (!c || c.isEmpty()) return;
                  addSig(c.getCanvas().toDataURL("image/png"));
                }}
                className="rounded-full bg-ink px-4 py-1.5 text-[13px] font-medium text-white hover:bg-ink-700"
              >
                Add signature
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
