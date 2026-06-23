"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { Rnd } from "react-rnd";
import SignatureCanvas from "react-signature-canvas";
import { PDFDocument, StandardFonts, rgb, degrees, PDFTextField } from "pdf-lib";
import {
  Upload,
  Download,
  Plus,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Calendar,
  Folder,
  Check,
} from "@/lib/icons";
import { createClient } from "@/lib/supabase/client";
import { addDocument } from "@/app/dashboard/documents/actions";
import { Menu, MenuButton, MenuItems } from "./Menu";
import type { DocItem } from "@/lib/documents";

const PAGE_ITEM =
  "flex w-full items-center px-4 py-2 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink disabled:opacity-40";

/**
 * PDF editor (WEB-131). Import a PDF (device or the Document Folder) → place text,
 * a date stamp, and a drawn signature → flatten & export, or save a flattened copy
 * back to the Document Folder (the original is kept). react-pdf renders, react-rnd
 * is the overlay, pdf-lib bakes the edits. Self-hosted pdf.js worker.
 * Stage B (next): page ops (merge/split/reorder/rotate) + AcroForm fill.
 */
pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

const XLSX = "application/pdf";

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

const PAGE_W = 720;
let counter = 0;
const uid = () => `a${++counter}`;

function todayUK(): string {
  return new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export default function PdfEditor({ userId, docs }: { userId: string; docs: DocItem[] }) {
  const [mounted, setMounted] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [anns, setAnns] = useState<Ann[]>([]);
  const [origin, setOrigin] = useState<{ w: number; h: number } | null>(null);
  const [signing, setSigning] = useState(false);
  const [busy, startBusy] = useTransition();
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [pickOpen, setPickOpen] = useState(false);
  const [formFields, setFormFields] = useState<{ name: string; value: string }[]>([]);
  const sigRef = useRef<SignatureCanvas | null>(null);

  useEffect(() => setMounted(true), []);

  // Detect existing AcroForm text fields whenever the document changes (WEB-131 form-fill).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!file) {
        setFormFields([]);
        return;
      }
      try {
        const buf = await file.arrayBuffer();
        const doc = await PDFDocument.load(buf);
        const text = doc
          .getForm()
          .getFields()
          .filter((f): f is PDFTextField => f instanceof PDFTextField)
          .map((f) => ({ name: f.getName(), value: f.getText() ?? "" }));
        if (!cancelled) setFormFields(text);
      } catch {
        if (!cancelled) setFormFields([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file]);

  const pdfDocs = useMemo(
    () => docs.filter((d) => d.mime === "application/pdf" || /\.pdf$/i.test(d.name)),
    [docs],
  );

  function loadFile(f: File | null) {
    setFile(f);
    setAnns([]);
    setPage(1);
    setNumPages(0);
    setError(null);
    setSavedMsg(null);
  }

  async function openFromDocuments(doc: DocItem) {
    setPickOpen(false);
    setLoadingDoc(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: sErr } = await supabase.storage.from("documents").createSignedUrl(doc.path, 600);
      if (sErr || !data?.signedUrl) throw new Error("Couldn't open that document.");
      const res = await fetch(data.signedUrl);
      const buf = await res.arrayBuffer();
      loadFile(new File([buf], doc.name, { type: XLSX }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open that document.");
    } finally {
      setLoadingDoc(false);
    }
  }

  function addText() {
    setAnns((a) => [...a, { id: uid(), type: "text", page, x: 40, y: 40, w: 220, h: 36, text: "Text" }]);
  }
  function addDate() {
    setAnns((a) => [...a, { id: uid(), type: "text", page, x: 40, y: 40, w: 200, h: 32, text: todayUK() }]);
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

  /** Flatten the overlay into the PDF bytes via pdf-lib. */
  async function bakeBytes(): Promise<Uint8Array | null> {
    if (!file) return null;
    const bytes = await file.arrayBuffer();
    const doc = await PDFDocument.load(bytes);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const form = formFields.length ? doc.getForm() : null;
    if (form) {
      for (const f of formFields) {
        try {
          form.getTextField(f.name).setText(f.value);
        } catch {
          /* field vanished or isn't a text field */
        }
      }
    }
    const pages = doc.getPages();
    const scale = origin ? PAGE_W / origin.w : 1;
    for (const ann of anns) {
      const p = pages[ann.page - 1];
      if (!p) continue;
      const ph = p.getSize().height;
      const xpt = ann.x / scale;
      if (ann.type === "text" && ann.text) {
        const sizePt = 16;
        p.drawText(ann.text, { x: xpt, y: ph - ann.y / scale - sizePt, size: sizePt, font, color: rgb(0.05, 0.05, 0.05) });
      } else if (ann.type === "sig" && ann.dataUrl) {
        const png = await doc.embedPng(ann.dataUrl);
        p.drawImage(png, { x: xpt, y: ph - ann.y / scale - ann.h / scale, width: ann.w / scale, height: ann.h / scale });
      }
    }
    if (form) {
      try {
        form.flatten();
      } catch {
        /* leave the form interactive if flatten fails */
      }
    }
    return new Uint8Array(await doc.save());
  }

  /** Bake current edits, apply a pdf-lib page transform, reload as the new doc. */
  function applyPageOp(op: (src: PDFDocument) => Promise<PDFDocument | void>) {
    if (!file) return;
    setError(null);
    startBusy(async () => {
      try {
        const baked = await bakeBytes();
        if (!baked) return;
        const src = await PDFDocument.load(baked);
        const result = (await op(src)) || src;
        const out = await result.save();
        loadFile(new File([out as BlobPart], file.name, { type: XLSX }));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Page operation failed.");
      }
    });
  }

  const rotatePage = () =>
    applyPageOp(async (src) => {
      const p = src.getPage(page - 1);
      p.setRotation(degrees((p.getRotation().angle + 90) % 360));
    });
  const deletePage = () =>
    applyPageOp(async (src) => {
      if (src.getPageCount() > 1) src.removePage(page - 1);
    });
  const insertBlank = () => applyPageOp(async (src) => void src.insertPage(page));
  const movePage = (dir: -1 | 1) =>
    applyPageOp(async (src) => {
      const n = src.getPageCount();
      const i = page - 1;
      const j = i + dir;
      if (j < 0 || j >= n) return src;
      const out = await PDFDocument.create();
      const order = [...Array(n).keys()];
      [order[i], order[j]] = [order[j], order[i]];
      const copied = await out.copyPages(src, order);
      copied.forEach((p) => out.addPage(p));
      return out;
    });
  const mergePdf = (other: File) =>
    applyPageOp(async (src) => {
      const ob = await other.arrayBuffer();
      const odoc = await PDFDocument.load(ob);
      const copied = await src.copyPages(odoc, odoc.getPageIndices());
      copied.forEach((p) => src.addPage(p));
    });

  function baseName(): string {
    return (file?.name || "document").replace(/\.pdf$/i, "");
  }

  function exportPdf() {
    setError(null);
    startBusy(async () => {
      try {
        const out = await bakeBytes();
        if (!out) return;
        const url = URL.createObjectURL(new Blob([out as BlobPart], { type: XLSX }));
        const a = document.createElement("a");
        a.href = url;
        a.download = `${baseName()}-edited.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Export failed.");
      }
    });
  }

  function saveToDocuments() {
    setError(null);
    setSavedMsg(null);
    startBusy(async () => {
      try {
        const out = await bakeBytes();
        if (!out) return;
        const blob = new Blob([out as BlobPart], { type: XLSX });
        const name = `${baseName()} (edited).pdf`;
        const supabase = createClient();
        const path = `${userId}/edited/${baseName()}-${Date.now()}.pdf`;
        const { error: upErr } = await supabase.storage.from("documents").upload(path, blob, { upsert: true });
        if (upErr) {
          setError("Couldn't save to Documents.");
          return;
        }
        const res = await addDocument({ name, path, size: blob.size, mime: XLSX });
        if (res.error) {
          setError(res.error);
          return;
        }
        setSavedMsg("Saved a flattened copy to the Document Folder (original kept).");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Save failed.");
      }
    });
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
      <>
        <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line bg-canvas text-center">
          {loadingDoc ? (
            <Loader2 className="h-6 w-6 animate-spin text-faint" />
          ) : (
            <>
              <Upload className="h-8 w-8 text-faint" />
              <span className="text-[14px] font-medium text-ink">Import a PDF to edit</span>
              <span className="text-[13px] text-faint">Add text, a date and a signature, then export or save.</span>
              <div className="mt-1 flex items-center gap-2.5">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-medium text-white hover:bg-ink-700">
                  <Upload className="h-4 w-4" /> Upload
                  <input type="file" accept="application/pdf" className="hidden" onChange={(e) => loadFile(e.target.files?.[0] ?? null)} />
                </label>
                <button
                  onClick={() => setPickOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper px-4 text-[13px] font-medium text-ink shadow-button hover:bg-canvas"
                >
                  <Folder className="h-4 w-4" /> Open from Documents
                </button>
              </div>
              {error ? <p className="mt-1 text-[13px] text-red-600">{error}</p> : null}
            </>
          )}
        </div>
        {pickOpen ? <DocPicker docs={pdfDocs} onPick={openFromDocuments} onClose={() => setPickOpen(false)} /> : null}
      </>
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
        <button onClick={addDate} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper px-3 text-[13px] font-medium text-ink shadow-button hover:bg-canvas">
          <Calendar className="h-4 w-4" /> Date
        </button>
        <button onClick={() => setSigning(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper px-3 text-[13px] font-medium text-ink shadow-button hover:bg-canvas">
          <Plus className="h-4 w-4" /> Signature
        </button>
        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-paper px-3 text-[13px] font-medium text-ink shadow-button hover:bg-canvas">
          <Upload className="h-4 w-4" /> Replace
          <input type="file" accept="application/pdf" className="hidden" onChange={(e) => loadFile(e.target.files?.[0] ?? null)} />
        </label>

        <Menu>
          <MenuButton className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper px-3 text-[13px] font-medium text-ink shadow-button hover:bg-canvas data-[open]:bg-canvas">
            Pages <ChevronDown className="h-3.5 w-3.5" />
          </MenuButton>
          <MenuItems align="start" width={210}>
            <button onClick={rotatePage} className={PAGE_ITEM}>Rotate page 90°</button>
            <button onClick={() => movePage(-1)} disabled={page <= 1} className={PAGE_ITEM}>Move page up</button>
            <button onClick={() => movePage(1)} disabled={page >= numPages} className={PAGE_ITEM}>Move page down</button>
            <button onClick={insertBlank} className={PAGE_ITEM}>Insert blank page after</button>
            <button onClick={deletePage} disabled={numPages <= 1} className={PAGE_ITEM}>Delete this page</button>
            <label className={`${PAGE_ITEM} cursor-pointer`}>
              Merge a PDF…
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) mergePdf(f);
                }}
              />
            </label>
          </MenuItems>
        </Menu>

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

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={saveToDocuments}
            disabled={busy}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper px-4 text-[13px] font-medium text-ink shadow-button hover:bg-canvas disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Folder className="h-4 w-4" />} Save to Documents
          </button>
          <button
            onClick={exportPdf}
            disabled={busy}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-medium text-white hover:bg-ink-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Export
          </button>
        </div>
      </div>
      {error ? <p className="mb-2 text-[13px] text-red-600">{error}</p> : null}
      {savedMsg ? (
        <p className="mb-2 inline-flex items-center gap-1 text-[13px] text-green-600">
          <Check className="h-4 w-4" /> {savedMsg}
        </p>
      ) : null}

      {/* AcroForm fields detected in the PDF (WEB-131 form-fill) */}
      {formFields.length > 0 ? (
        <section className="mb-3 rounded-2xl border border-line bg-paper p-4">
          <p className="text-[13px] font-medium text-ink-700">
            Form fields <span className="font-normal text-faint">{formFields.length}</span>
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {formFields.map((f, i) => (
              <label key={`${f.name}-${i}`} className="flex flex-col gap-1">
                <span className="truncate text-[12px] text-faint">{f.name}</span>
                <input
                  value={f.value}
                  onChange={(e) =>
                    setFormFields((prev) => prev.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))
                  }
                  className="h-[36px] rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper"
                />
              </label>
            ))}
          </div>
          <p className="mt-2 text-[12px] text-faint">Filled values are baked into the PDF on export / save.</p>
        </section>
      ) : null}

      {/* Page + overlay */}
      <div className="overflow-auto rounded-2xl border border-line bg-canvas p-4">
        <Document file={file} onLoadSuccess={({ numPages: n }) => setNumPages(n)} loading={<div className="p-10 text-center text-faint"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></div>}>
          <div className="relative mx-auto w-fit shadow-soft">
            <Page
              pageNumber={page}
              width={PAGE_W}
              renderTextLayer={false}
              renderAnnotationLayer={false}
              onLoadSuccess={(p) => setOrigin({ w: p.originalWidth, h: p.originalHeight })}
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

      {pickOpen ? <DocPicker docs={pdfDocs} onPick={openFromDocuments} onClose={() => setPickOpen(false)} /> : null}
    </div>
  );
}

function DocPicker({ docs, onPick, onClose }: { docs: DocItem[]; onPick: (d: DocItem) => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl border border-line bg-paper p-5 shadow-lift" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="text-[14px] font-medium text-ink">Open from Documents</p>
          <button onClick={onClose} className="rounded-md p-1 text-faint hover:text-ink"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-3 max-h-80 overflow-y-auto">
          {docs.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-faint">No PDFs in the Document Folder yet.</p>
          ) : (
            <ul className="space-y-1">
              {docs.map((d) => (
                <li key={d.id}>
                  <button
                    onClick={() => onPick(d)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[13px] text-ink hover:bg-canvas"
                  >
                    <Folder className="h-4 w-4 shrink-0 text-faint" />
                    <span className="min-w-0 flex-1 truncate">{d.name}</span>
                    <span className="shrink-0 text-[12px] text-faint">{d.createdAtLabel}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
