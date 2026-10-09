"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { Rnd } from "react-rnd";
import SignatureCanvas from "react-signature-canvas";
import {
  PDFDocument,
  StandardFonts,
  rgb,
  degrees,
  PDFTextField,
  type PDFFont,
  type RGB,
} from "pdf-lib";
import {
  Upload,
  Download,
  Plus,
  Minus,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Calendar,
  Folder,
  Check,
  Copy,
  Trash2,
  Pencil,
  Image as ImageIcon,
  Link as LinkIcon,
  Square,
  Circle,
  Minus as LineIcon,
  ArrowRight,
  Eraser,
  TextT,
  ListChecks,
  ArrowCounterClockwise,
} from "@/lib/icons";
import { createClient } from "@/lib/supabase/client";
import { addDocument } from "@/app/dashboard/documents/actions";
import { Menu, MenuButton, MenuItems } from "./Menu";
import type { DocItem } from "@/lib/documents";

/**
 * PDF editor (WEB-131) — Sejda-parity toolset on the OSS stack (react-pdf render,
 * react-rnd overlay, pdf-lib export). Element geometry is stored in PDF POINTS so
 * zoom and export stay correct. Tools: text · link · forms · image · sign · whiteout
 * · freehand · shapes (rect/ellipse/line/arrow) · undo, plus page ops (rotate · move
 * · insert · merge · delete) and zoom. Text uses a Sejda-style floating toolbar
 * (B/I · size stepper+presets · font · colour · link · duplicate · delete); size is
 * set by the control, not by resizing the box. UI is onyx/neutral.
 */
pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

const MIME = "application/pdf";
const BASE_W = 720;
const INK = "#0D0D0D";
const COLORS = [INK, "#6B7280", "#DC2626", "#16A34A", "#2563EB", "#F59E0B", "#FFFFFF"];
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 60, 72];
const FONTS = ["Helvetica", "Times", "Courier"] as const;
type FontName = (typeof FONTS)[number];

type ElType = "text" | "image" | "sign" | "whiteout" | "rect" | "ellipse" | "line" | "arrow" | "freehand" | "link";
type Pt = { x: number; y: number };
type El = {
  id: string;
  type: ElType;
  page: number;
  x: number; // points, top-left origin
  y: number;
  w: number;
  h: number;
  text?: string;
  fontSize?: number; // points
  font?: FontName;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  url?: string;
  dataUrl?: string;
  strokeW?: number;
  points?: Pt[]; // freehand, relative to box, in points
};

let counter = 0;
const uid = () => `e${++counter}`;
const todayUK = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

function fontCss(f?: FontName): string {
  if (f === "Times") return "'Times New Roman', Times, serif";
  if (f === "Courier") return "'Courier New', Courier, monospace";
  return "Helvetica, Arial, sans-serif";
}
function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export default function PdfEditor({ userId, docs }: { userId: string; docs: DocItem[] }) {
  const [mounted, setMounted] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [origin, setOrigin] = useState<{ w: number; h: number } | null>(null); // current page size, points
  const [zoom, setZoom] = useState(1);
  const [els, setEls] = useState<El[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tool, setTool] = useState<"select" | "freehand">("select");
  const [signing, setSigning] = useState(false);
  const [showForms, setShowForms] = useState(false);
  const [formFields, setFormFields] = useState<{ name: string; value: string }[]>([]);
  const [busy, startBusy] = useTransition();
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [pickOpen, setPickOpen] = useState(false);
  const sigRef = useRef<SignatureCanvas | null>(null);
  const history = useRef<El[][]>([]);
  const drawing = useRef<{ pts: Pt[] } | null>(null);
  const [, force] = useState(0);

  useEffect(() => setMounted(true), []);

  const scale = origin ? (BASE_W * zoom) / origin.w : zoom;
  const pdfDocs = useMemo(() => docs.filter((d) => d.mime === MIME || /\.pdf$/i.test(d.name)), [docs]);

  // Detect AcroForm text fields on document change.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!file) return setFormFields([]);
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

  // Delete the selected element with the keyboard (when not editing text).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId && !editingId) {
        e.preventDefault();
        del(selectedId);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, editingId]);

  function loadFile(f: File | null) {
    setFile(f);
    setEls([]);
    setSelectedId(null);
    setEditingId(null);
    setPage(1);
    setNumPages(0);
    setError(null);
    setSavedMsg(null);
    history.current = [];
  }

  function snapshot() {
    setEls((prev) => {
      history.current.push(prev);
      if (history.current.length > 50) history.current.shift();
      return prev;
    });
  }
  function commit(producer: (prev: El[]) => El[]) {
    setEls((prev) => {
      history.current.push(prev);
      if (history.current.length > 50) history.current.shift();
      return producer(prev);
    });
  }
  function undo() {
    setEls((prev) => {
      const h = history.current;
      if (!h.length) return prev;
      return h.pop() as El[];
    });
    setSelectedId(null);
  }

  function add(el: Omit<El, "id" | "page">) {
    const id = uid();
    commit((prev) => [...prev, { id, page, ...el }]);
    setSelectedId(id);
    setTool("select");
    setShowForms(false);
  }
  function patch(id: string, p: Partial<El>) {
    setEls((prev) => prev.map((e) => (e.id === id ? { ...e, ...p } : e)));
  }
  function del(id: string) {
    commit((prev) => prev.filter((e) => e.id !== id));
    setSelectedId(null);
  }
  function duplicate(id: string) {
    const src = els.find((e) => e.id === id);
    if (!src) return;
    const nid = uid();
    commit((prev) => [...prev, { ...src, id: nid, x: src.x + 12, y: src.y + 12 }]);
    setSelectedId(nid);
  }

  // ── Adders (default geometry in points) ──────────────────────────────────
  const addText = () =>
    add({ type: "text", x: 60, y: 60, w: 180, h: 28, text: "Text", fontSize: 14, font: "Helvetica", color: INK });
  const addLink = () =>
    add({ type: "link", x: 60, y: 60, w: 140, h: 22, text: "Link", url: "https://", fontSize: 12, font: "Helvetica", color: "#2563EB" });
  const addWhiteout = () => add({ type: "whiteout", x: 60, y: 60, w: 160, h: 28 });
  const addShape = (type: "rect" | "ellipse" | "line" | "arrow") =>
    add({ type, x: 60, y: 60, w: 140, h: type === "line" || type === "arrow" ? 2 : 90, color: INK, strokeW: 2 });
  function addImageFile(f: File) {
    const reader = new FileReader();
    reader.onload = () => add({ type: "image", x: 60, y: 60, w: 160, h: 120, dataUrl: String(reader.result) });
    reader.readAsDataURL(f);
  }
  function addSig(dataUrl: string) {
    add({ type: "sign", x: 80, y: 100, w: 200, h: 90, dataUrl });
    setSigning(false);
  }
  const addDate = () =>
    add({ type: "text", x: 60, y: 60, w: 160, h: 26, text: todayUK(), fontSize: 12, font: "Helvetica", color: INK });

  // ── Freehand capture ─────────────────────────────────────────────────────
  function onDrawDown(e: React.PointerEvent) {
    if (tool !== "freehand" || !origin) return;
    const rect = e.currentTarget.getBoundingClientRect();
    drawing.current = { pts: [{ x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale }] };
    force((n) => n + 1);
  }
  function onDrawMove(e: React.PointerEvent) {
    if (!drawing.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    drawing.current.pts.push({ x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale });
    force((n) => n + 1);
  }
  function onDrawUp() {
    const d = drawing.current;
    drawing.current = null;
    if (!d || d.pts.length < 2) return;
    const xs = d.pts.map((p) => p.x);
    const ys = d.pts.map((p) => p.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    add({
      type: "freehand",
      x: minX,
      y: minY,
      w: Math.max(2, Math.max(...xs) - minX),
      h: Math.max(2, Math.max(...ys) - minY),
      color: INK,
      strokeW: 2,
      points: d.pts.map((p) => ({ x: p.x - minX, y: p.y - minY })),
    });
  }

  // ── Export / save ────────────────────────────────────────────────────────
  async function pdfFont(doc: PDFDocument, el: El): Promise<PDFFont> {
    const f = el.font ?? "Helvetica";
    const b = el.bold, i = el.italic;
    const key =
      f === "Times"
        ? b && i ? StandardFonts.TimesRomanBoldItalic : b ? StandardFonts.TimesRomanBold : i ? StandardFonts.TimesRomanItalic : StandardFonts.TimesRoman
        : f === "Courier"
        ? b && i ? StandardFonts.CourierBoldOblique : b ? StandardFonts.CourierBold : i ? StandardFonts.CourierOblique : StandardFonts.Courier
        : b && i ? StandardFonts.HelveticaBoldOblique : b ? StandardFonts.HelveticaBold : i ? StandardFonts.HelveticaOblique : StandardFonts.Helvetica;
    return doc.embedFont(key);
  }
  function wrap(text: string, font: PDFFont, size: number, maxW: number): string[] {
    const out: string[] = [];
    for (const para of text.split("\n")) {
      let line = "";
      for (const word of para.split(/(\s+)/)) {
        const test = line + word;
        if (font.widthOfTextAtSize(test, size) > maxW && line) {
          out.push(line.trimEnd());
          line = word.trimStart();
        } else line = test;
      }
      out.push(line);
    }
    return out;
  }

  async function bakeBytes(): Promise<Uint8Array | null> {
    if (!file) return null;
    const bytes = await file.arrayBuffer();
    const doc = await PDFDocument.load(bytes);
    const form = formFields.length ? doc.getForm() : null;
    if (form) for (const f of formFields) try { form.getTextField(f.name).setText(f.value); } catch {}
    const pages = doc.getPages();
    for (const el of els) {
      const pg = pages[el.page - 1];
      if (!pg) continue;
      const ph = pg.getSize().height;
      const top = ph - el.y; // pdf y of the element's top edge
      const col = hexToRgb(el.color ?? INK);
      if (el.type === "text" || el.type === "link") {
        const font = await pdfFont(doc, el);
        const size = el.fontSize ?? 14;
        const lines = wrap(el.text ?? "", font, size, el.w);
        lines.forEach((ln, i) => pg.drawText(ln, { x: el.x, y: top - size - i * size * 1.2, size, font, color: col }));
        if (el.type === "link") pg.drawLine({ start: { x: el.x, y: top - size - 2 }, end: { x: el.x + font.widthOfTextAtSize(el.text ?? "", size), y: top - size - 2 }, thickness: 0.5, color: col });
      } else if (el.type === "sign" || el.type === "image") {
        if (!el.dataUrl) continue;
        const isPng = el.dataUrl.includes("image/png");
        const img = isPng ? await doc.embedPng(el.dataUrl) : await doc.embedJpg(el.dataUrl);
        pg.drawImage(img, { x: el.x, y: top - el.h, width: el.w, height: el.h });
      } else if (el.type === "whiteout") {
        pg.drawRectangle({ x: el.x, y: top - el.h, width: el.w, height: el.h, color: rgb(1, 1, 1) });
      } else if (el.type === "rect") {
        pg.drawRectangle({ x: el.x, y: top - el.h, width: el.w, height: el.h, borderColor: col, borderWidth: el.strokeW ?? 2 });
      } else if (el.type === "ellipse") {
        pg.drawEllipse({ x: el.x + el.w / 2, y: top - el.h / 2, xScale: el.w / 2, yScale: el.h / 2, borderColor: col, borderWidth: el.strokeW ?? 2 });
      } else if (el.type === "line" || el.type === "arrow") {
        const start = { x: el.x, y: top };
        const end = { x: el.x + el.w, y: top - el.h };
        pg.drawLine({ start, end, thickness: el.strokeW ?? 2, color: col });
        if (el.type === "arrow") {
          const ang = Math.atan2(end.y - start.y, end.x - start.x);
          const a = 8;
          pg.drawLine({ start: end, end: { x: end.x - a * Math.cos(ang - Math.PI / 6), y: end.y - a * Math.sin(ang - Math.PI / 6) }, thickness: el.strokeW ?? 2, color: col });
          pg.drawLine({ start: end, end: { x: end.x - a * Math.cos(ang + Math.PI / 6), y: end.y - a * Math.sin(ang + Math.PI / 6) }, thickness: el.strokeW ?? 2, color: col });
        }
      } else if (el.type === "freehand" && el.points) {
        for (let i = 1; i < el.points.length; i++) {
          const p0 = el.points[i - 1], p1 = el.points[i];
          pg.drawLine({ start: { x: el.x + p0.x, y: top - p0.y }, end: { x: el.x + p1.x, y: top - p1.y }, thickness: el.strokeW ?? 2, color: col });
        }
      }
    }
    if (form) try { form.flatten(); } catch {}
    return new Uint8Array(await doc.save());
  }

  const baseName = () => (file?.name || "document").replace(/\.pdf$/i, "");

  function exportPdf() {
    setError(null);
    startBusy(async () => {
      try {
        const out = await bakeBytes();
        if (!out) return;
        const url = URL.createObjectURL(new Blob([out as BlobPart], { type: MIME }));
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
        const blob = new Blob([out as BlobPart], { type: MIME });
        const supabase = createClient();
        const path = `${userId}/edited/${baseName()}-${Date.now()}.pdf`;
        const { error: upErr } = await supabase.storage.from("documents").upload(path, blob, { upsert: true });
        if (upErr) return setError("Couldn't save to Documents.");
        const res = await addDocument({ name: `${baseName()} (edited).pdf`, path, size: blob.size, mime: MIME });
        if (res.error) return setError(res.error);
        setSavedMsg("Saved a flattened copy to the Document Folder (original kept).");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Save failed.");
      }
    });
  }

  // ── Page ops ─────────────────────────────────────────────────────────────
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
        loadFile(new File([out as BlobPart], file.name, { type: MIME }));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Page operation failed.");
      }
    });
  }
  const rotatePage = () => applyPageOp(async (s) => { const p = s.getPage(page - 1); p.setRotation(degrees((p.getRotation().angle + 90) % 360)); });
  const deletePage = () => applyPageOp(async (s) => { if (s.getPageCount() > 1) s.removePage(page - 1); });
  const insertBlank = () => applyPageOp(async (s) => void s.insertPage(page));
  const movePage = (dir: -1 | 1) =>
    applyPageOp(async (s) => {
      const n = s.getPageCount(), i = page - 1, j = i + dir;
      if (j < 0 || j >= n) return s;
      const out = await PDFDocument.create();
      const order = [...Array(n).keys()];
      [order[i], order[j]] = [order[j], order[i]];
      (await out.copyPages(s, order)).forEach((p) => out.addPage(p));
      return out;
    });
  const mergePdf = (other: File) =>
    applyPageOp(async (s) => {
      const odoc = await PDFDocument.load(await other.arrayBuffer());
      (await s.copyPages(odoc, odoc.getPageIndices())).forEach((p) => s.addPage(p));
    });

  if (!mounted) return <div className="flex min-h-[300px] items-center justify-center text-faint"><Loader2 className="h-5 w-5 animate-spin" /></div>;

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
              <span className="text-[13px] text-faint">Fill it in, sign it, mark it up — then export or save.</span>
              <div className="mt-1 flex items-center gap-2.5">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-medium text-white hover:bg-primary-hover">
                  <Upload className="h-4 w-4" /> Upload
                  <input type="file" accept="application/pdf" className="hidden" onChange={(e) => loadFile(e.target.files?.[0] ?? null)} />
                </label>
                <button onClick={() => setPickOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5">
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

  async function openFromDocuments(doc: DocItem) {
    setPickOpen(false);
    setLoadingDoc(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: sErr } = await supabase.storage.from("documents").createSignedUrl(doc.path, 600);
      if (sErr || !data?.signedUrl) throw new Error("Couldn't open that document.");
      const buf = await (await fetch(data.signedUrl)).arrayBuffer();
      loadFile(new File([buf], doc.name, { type: MIME }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open that document.");
    } finally {
      setLoadingDoc(false);
    }
  }

  const pageEls = els.filter((e) => e.page === page);
  const selected = els.find((e) => e.id === selectedId) ?? null;

  return (
    <div>
      {/* ── Top toolbar ──────────────────────────────────────────────────── */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <Tool icon={TextT} label="Text" onClick={addText} />
        <Tool icon={LinkIcon} label="Link" onClick={addLink} />
        <Tool icon={ListChecks} label="Forms" active={showForms} onClick={() => setShowForms((s) => !s)} />
        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-ink hover:bg-canvas">
          <ImageIcon className="h-4 w-4" /> Image
          <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) addImageFile(f); }} />
        </label>
        <Tool icon={Pencil} label="Sign" onClick={() => setSigning(true)} />
        <Tool icon={Calendar} label="Date" onClick={addDate} />
        <Tool icon={Eraser} label="Whiteout" onClick={addWhiteout} />
        <Tool icon={Pencil} label="Annotate" active={tool === "freehand"} onClick={() => setTool((t) => (t === "freehand" ? "select" : "freehand"))} />
        <Menu>
          <MenuButton className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-ink hover:bg-canvas data-[open]:bg-canvas">
            <Square className="h-4 w-4" /> Shapes <ChevronDown className="h-3.5 w-3.5" />
          </MenuButton>
          <MenuItems align="start" width={170}>
            <button onClick={() => addShape("rect")} className={MITEM}><Square className="h-4 w-4" /> Rectangle</button>
            <button onClick={() => addShape("ellipse")} className={MITEM}><Circle className="h-4 w-4" /> Ellipse</button>
            <button onClick={() => addShape("line")} className={MITEM}><LineIcon className="h-4 w-4" /> Line</button>
            <button onClick={() => addShape("arrow")} className={MITEM}><ArrowRight className="h-4 w-4" /> Arrow</button>
          </MenuItems>
        </Menu>
        <button onClick={undo} disabled={history.current.length === 0} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-ink hover:bg-canvas disabled:opacity-40">
          <ArrowCounterClockwise className="h-4 w-4" /> Undo
        </button>

        <span className="mx-1 h-5 w-px bg-line" />

        {/* Pages */}
        <Menu>
          <MenuButton className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-ink hover:bg-canvas data-[open]:bg-canvas">
            Pages <ChevronDown className="h-3.5 w-3.5" />
          </MenuButton>
          <MenuItems align="start" width={210}>
            <button onClick={rotatePage} className={MITEM}>Rotate page 90°</button>
            <button onClick={() => movePage(-1)} disabled={page <= 1} className={MITEM}>Move page up</button>
            <button onClick={() => movePage(1)} disabled={page >= numPages} className={MITEM}>Move page down</button>
            <button onClick={insertBlank} className={MITEM}>Insert page here</button>
            <button onClick={deletePage} disabled={numPages <= 1} className={MITEM}>Delete page</button>
            <label className={`${MITEM} cursor-pointer`}>Merge a PDF…<input type="file" accept="application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) mergePdf(f); }} /></label>
          </MenuItems>
        </Menu>

        {/* Zoom */}
        <div className="inline-flex items-center gap-0.5">
          <button onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(2)))} className="flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-ink/5 transition-colors active:bg-ink/10"><Minus className="h-4 w-4" /></button>
          <span className="w-10 text-center text-[12px] text-muted">{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.1).toFixed(2)))} className="flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-ink/5 transition-colors active:bg-ink/10"><Plus className="h-4 w-4" /></button>
        </div>

        {numPages > 1 ? (
          <div className="ml-1 flex items-center gap-1 text-[13px] text-muted">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-ink/5 disabled:opacity-40 transition-colors active:bg-ink/10"><ChevronLeft className="h-4 w-4" /></button>
            {page} / {numPages}
            <button onClick={() => setPage((p) => Math.min(numPages, p + 1))} disabled={page >= numPages} className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-ink/5 disabled:opacity-40 transition-colors active:bg-ink/10"><ChevronRight className="h-4 w-4" /></button>
          </div>
        ) : null}

        <div className="ml-auto flex items-center gap-2">
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5">
            <Upload className="h-4 w-4" /> Replace
            <input type="file" accept="application/pdf" className="hidden" onChange={(e) => loadFile(e.target.files?.[0] ?? null)} />
          </label>
          <button onClick={saveToDocuments} disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5 disabled:opacity-50">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Folder className="h-4 w-4" />} Save
          </button>
          <button onClick={exportPdf} disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-medium text-white hover:bg-primary-hover disabled:opacity-50">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Export
          </button>
        </div>
      </div>
      {error ? <p className="mb-2 text-[13px] text-red-600">{error}</p> : null}
      {savedMsg ? <p className="mb-2 inline-flex items-center gap-1 text-[13px] text-green-600"><Check className="h-4 w-4" /> {savedMsg}</p> : null}

      {showForms && formFields.length > 0 ? (
        <section className="mb-3 rounded-2xl border border-line bg-paper p-4">
          <p className="text-[13px] font-medium text-ink-700">Form fields <span className="font-normal text-faint">{formFields.length}</span></p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {formFields.map((f, i) => (
              <label key={`${f.name}-${i}`} className="flex flex-col gap-1">
                <span className="truncate text-[12px] text-faint">{f.name}</span>
                <input value={f.value} onChange={(e) => setFormFields((prev) => prev.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} className="h-[36px] rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper" />
              </label>
            ))}
          </div>
        </section>
      ) : null}
      {showForms && formFields.length === 0 ? <p className="mb-3 rounded-2xl border border-line bg-paper p-4 text-[13px] text-faint">No fillable form fields detected in this PDF.</p> : null}

      {/* ── Page + overlay ───────────────────────────────────────────────── */}
      <div className="overflow-auto rounded-2xl border border-line bg-canvas p-4">
        <Document file={file} onLoadSuccess={({ numPages: n }) => setNumPages(n)} loading={<div className="p-10 text-center text-faint"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></div>}>
          <div className="relative mx-auto w-fit shadow-soft" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedId(null); }}>
            <Page pageNumber={page} width={BASE_W * zoom} renderTextLayer={false} renderAnnotationLayer={false} onLoadSuccess={(p) => setOrigin({ w: p.originalWidth, h: p.originalHeight })} />

            {/* Freehand capture layer */}
            {tool === "freehand" ? (
              <div className="absolute inset-0 z-20 cursor-crosshair" onPointerDown={onDrawDown} onPointerMove={onDrawMove} onPointerUp={onDrawUp} onPointerLeave={onDrawUp}>
                {drawing.current ? (
                  <svg className="pointer-events-none absolute inset-0 h-full w-full">
                    <polyline points={drawing.current.pts.map((p) => `${p.x * scale},${p.y * scale}`).join(" ")} fill="none" stroke={INK} strokeWidth={2} />
                  </svg>
                ) : null}
              </div>
            ) : null}

            {pageEls.map((el) => (
              <Rnd
                key={el.id}
                size={{ width: el.w * scale, height: el.h * scale }}
                position={{ x: el.x * scale, y: el.y * scale }}
                bounds="parent"
                disableDragging={editingId === el.id}
                enableResizing={el.type !== "freehand"}
                onMouseDown={() => { setSelectedId(el.id); setTool("select"); }}
                onDragStop={(_e, d) => { snapshot(); patch(el.id, { x: d.x / scale, y: d.y / scale }); }}
                onResizeStop={(_e, _dir, ref, _delta, pos) => { snapshot(); patch(el.id, { w: ref.offsetWidth / scale, h: ref.offsetHeight / scale, x: pos.x / scale, y: pos.y / scale }); }}
                className={selectedId === el.id ? "z-10 outline outline-1 outline-ink/40" : "z-10"}
              >
                <ElView el={el} scale={scale} editing={editingId === el.id} onText={(t) => patch(el.id, { text: t })} onFocus={() => { snapshot(); setEditingId(el.id); }} onBlur={() => setEditingId(null)} />
                {selected?.id === el.id ? (
                  <FloatingBar
                    el={el}
                    onPatch={(p) => { snapshot(); patch(el.id, p); }}
                    onDuplicate={() => duplicate(el.id)}
                    onDelete={() => del(el.id)}
                  />
                ) : null}
              </Rnd>
            ))}
          </div>
        </Document>
      </div>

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
              <button onClick={() => { const c = sigRef.current; if (!c || c.isEmpty()) return; addSig(c.getCanvas().toDataURL("image/png")); }} className="rounded-full bg-primary px-4 py-1.5 text-[13px] font-medium text-white hover:bg-primary-hover">Add signature</button>
            </div>
          </div>
        </div>
      ) : null}

      {pickOpen ? <DocPicker docs={pdfDocs} onPick={openFromDocuments} onClose={() => setPickOpen(false)} /> : null}
    </div>
  );
}

const MITEM = "flex w-full items-center gap-2 px-4 py-2 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink disabled:opacity-40";

function Tool({ icon: Icon, label, active, onClick }: { icon: React.ComponentType<{ className?: string }>; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors ${active ? "bg-canvas text-ink" : "text-ink hover:bg-canvas"}`}>
      <Icon className="h-4 w-4" /> {label}
    </button>
  );
}

/** Renders an element's body inside its Rnd box. */
function ElView({ el, scale, editing, onText, onFocus, onBlur }: { el: El; scale: number; editing: boolean; onText: (t: string) => void; onFocus: () => void; onBlur: () => void }) {
  if (el.type === "text" || el.type === "link") {
    return (
      <textarea
        value={el.text ?? ""}
        onChange={(e) => onText(e.target.value)}
        onFocus={onFocus}
        onBlur={onBlur}
        readOnly={!editing}
        onDoubleClick={onFocus}
        spellCheck={false}
        className="h-full w-full resize-none overflow-hidden border-0 bg-transparent p-0 leading-tight outline-none"
        style={{
          fontSize: (el.fontSize ?? 14) * scale,
          fontFamily: fontCss(el.font),
          fontWeight: el.bold ? 700 : 400,
          fontStyle: el.italic ? "italic" : "normal",
          color: el.color ?? INK,
          textDecoration: el.type === "link" ? "underline" : undefined,
        }}
      />
    );
  }
  if (el.type === "sign" || el.type === "image")
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={el.dataUrl} alt="" className="h-full w-full object-contain" draggable={false} />;
  if (el.type === "whiteout") return <div className="h-full w-full bg-white" />;
  if (el.type === "rect") return <div className="h-full w-full" style={{ border: `${el.strokeW ?? 2}px solid ${el.color}` }} />;
  if (el.type === "ellipse") return <div className="h-full w-full rounded-[50%]" style={{ border: `${el.strokeW ?? 2}px solid ${el.color}` }} />;
  if (el.type === "line" || el.type === "arrow")
    return (
      <svg className="h-full w-full overflow-visible">
        <line x1={0} y1={0} x2={el.w * scale} y2={el.h * scale} stroke={el.color} strokeWidth={el.strokeW ?? 2} markerEnd={el.type === "arrow" ? "url(#ah)" : undefined} />
        {el.type === "arrow" ? <defs><marker id="ah" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill={el.color} /></marker></defs> : null}
      </svg>
    );
  if (el.type === "freehand" && el.points)
    return (
      <svg className="h-full w-full overflow-visible">
        <polyline points={el.points.map((p) => `${p.x * scale},${p.y * scale}`).join(" ")} fill="none" stroke={el.color} strokeWidth={el.strokeW ?? 2} />
      </svg>
    );
  return null;
}

/** Sejda-style floating toolbar above the selected element. */
function FloatingBar({ el, onPatch, onDuplicate, onDelete }: { el: El; onPatch: (p: Partial<El>) => void; onDuplicate: () => void; onDelete: () => void }) {
  const isText = el.type === "text" || el.type === "link";
  const hasColor = isText || el.type === "rect" || el.type === "ellipse" || el.type === "line" || el.type === "arrow" || el.type === "freehand" || el.type === "link";
  return (
    <div
      className="absolute -top-11 left-0 z-30 flex items-center gap-1 rounded-lg border border-line bg-paper px-1.5 py-1 shadow-lift"
      onMouseDown={(e) => e.stopPropagation()}
    >
      {isText ? (
        <>
          <BarBtn active={el.bold} onClick={() => onPatch({ bold: !el.bold })} label="Bold"><span className="text-[13px] font-bold">B</span></BarBtn>
          <BarBtn active={el.italic} onClick={() => onPatch({ italic: !el.italic })} label="Italic"><span className="text-[13px] italic">I</span></BarBtn>
          <span className="mx-0.5 inline-flex items-center rounded-md">
            <button onClick={() => onPatch({ fontSize: Math.max(6, (el.fontSize ?? 14) - 1) })} className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-ink/5 transition-colors active:bg-ink/10"><Minus className="h-3.5 w-3.5" /></button>
            <Menu>
              <MenuButton className="h-6 min-w-[34px] rounded-md px-1 text-[12px] text-ink hover:bg-canvas data-[open]:bg-canvas">{el.fontSize ?? 14}</MenuButton>
              <MenuItems align="start" width={70} className="max-h-56 overflow-y-auto">
                {SIZES.map((s) => <button key={s} onClick={() => onPatch({ fontSize: s })} className="flex w-full px-3 py-1.5 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink">{s}</button>)}
              </MenuItems>
            </Menu>
            <button onClick={() => onPatch({ fontSize: Math.min(96, (el.fontSize ?? 14) + 1) })} className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-ink/5 transition-colors active:bg-ink/10"><Plus className="h-3.5 w-3.5" /></button>
          </span>
          <Menu>
            <MenuButton className="h-6 rounded-md px-1.5 text-[12px] text-ink hover:bg-canvas data-[open]:bg-canvas">{el.font ?? "Helvetica"}</MenuButton>
            <MenuItems align="start" width={130}>
              {FONTS.map((f) => <button key={f} onClick={() => onPatch({ font: f })} className="flex w-full px-3 py-1.5 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink" style={{ fontFamily: fontCss(f) }}>{f}</button>)}
            </MenuItems>
          </Menu>
        </>
      ) : null}

      {hasColor ? (
        <Menu>
          <MenuButton className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-canvas data-[open]:bg-canvas" title="Colour">
            <span className="h-3.5 w-3.5 rounded-full border border-line" style={{ backgroundColor: el.color ?? INK }} />
          </MenuButton>
          <MenuItems align="start" width={132}>
            <div className="flex flex-wrap gap-1.5 p-2">
              {COLORS.map((c) => <button key={c} onClick={() => onPatch({ color: c })} className="h-5 w-5 rounded-full border border-line" style={{ backgroundColor: c }} aria-label={c} />)}
            </div>
          </MenuItems>
        </Menu>
      ) : null}

      {el.type === "link" ? (
        <input
          value={el.url ?? ""}
          onChange={(e) => onPatch({ url: e.target.value })}
          placeholder="https://"
          className="h-6 w-28 rounded-md border border-line bg-canvas px-1.5 text-[12px] text-ink outline-none focus:border-ink/40"
        />
      ) : null}

      <span className="mx-0.5 h-4 w-px bg-line" />
      <BarBtn onClick={onDuplicate} label="Duplicate"><Copy className="h-3.5 w-3.5" /></BarBtn>
      <BarBtn onClick={onDelete} label="Delete"><Trash2 className="h-3.5 w-3.5" /></BarBtn>
    </div>
  );
}

function BarBtn({ children, active, onClick, label }: { children: React.ReactNode; active?: boolean; onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} title={label} aria-label={label} className={`flex h-6 w-6 items-center justify-center rounded-md transition-colors ${active ? "bg-canvas text-ink" : "text-muted hover:bg-canvas hover:text-ink"}`}>
      {children}
    </button>
  );
}

function DocPicker({ docs, onPick, onClose }: { docs: DocItem[]; onPick: (d: DocItem) => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl border border-line bg-paper p-5 shadow-lift" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="text-[14px] font-medium text-ink">Open from Documents</p>
          <button onClick={onClose} className="rounded-full p-1 text-faint hover:text-ink transition-colors hover:bg-ink/5 active:bg-ink/10"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-3 max-h-80 overflow-y-auto">
          {docs.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-faint">No PDFs in the Document Folder yet.</p>
          ) : (
            <ul className="space-y-1">
              {docs.map((d) => (
                <li key={d.id}>
                  <button onClick={() => onPick(d)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[13px] text-ink hover:bg-canvas">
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
