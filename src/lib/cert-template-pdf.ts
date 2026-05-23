// SPT-323 — cert PDF generation via pdf-lib (replaces the old
// expo-print HTML pipeline).
//
// Two public functions:
//   imageToPdf({ imageUri | imageUris, title })
//     Wraps one or more images into a one-page-per-image PDF.
//     Used by ScanCertScreen after the user picks / scans the source.
//
//   exportFilledCertPdf({ ... })
//     Renders the user's typed values directly onto the source image
//     at the editor-assigned positions. Each value is real PDF text
//     (selectable, copy-pasteable, accessible) — no longer a flat
//     image-of-text from HTML printing.
//
// pdf-lib is pure JS so this works in Expo Go. Output files land in
// FileSystem.cacheDirectory; callers share via expo-sharing.

// @cantoo/pdf-lib — fork of pdf-lib that fixes the Hermes
// "Cannot read property '__extends' of undefined" crash by inlining
// tslib helpers instead of relying on the runtime import resolution
// Metro can't satisfy in production bundles. Drop-in API match.
import { PDFDocument, PDFFont, PDFImage, PDFPage, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { CertField, CertFillValues, CertTable } from '../types/cert-template';

let Sharing: any = null;
let FileSystem: any = null;
try {
  Sharing = require('expo-sharing');
} catch {
  console.log('[cert-template-pdf] expo-sharing not available');
}
try {
  FileSystem = require('expo-file-system/legacy');
} catch {
  console.log('[cert-template-pdf] expo-file-system not available');
}

// A4 portrait in points (1pt = 1/72 inch).
const PAGE_W = 595.28;
const PAGE_H = 841.89;

// ── base64 helpers ───────────────────────────────────────────────────
// pdf-lib gives us a Uint8Array; FileSystem.writeAsStringAsync wants
// base64. React Native's globalThis.atob/btoa work on binary strings.

function uint8ToBase64(bytes: Uint8Array): string {
  // Chunk to avoid blowing the call stack on big buffers (apply spreads
  // the array as args).
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
  }
  return (globalThis as any).btoa(bin);
}

function base64ToUint8(b64: string): Uint8Array {
  const bin = (globalThis as any).atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function readFileAsBytes(uri: string): Promise<Uint8Array> {
  if (!FileSystem) throw new Error('expo-file-system unavailable');
  const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  return base64ToUint8(b64);
}

async function writePdfToCache(bytes: Uint8Array, name: string): Promise<string> {
  if (!FileSystem) throw new Error('expo-file-system unavailable');
  const uri = `${FileSystem.cacheDirectory}${name}`;
  await FileSystem.writeAsStringAsync(uri, uint8ToBase64(bytes), { encoding: 'base64' });
  return uri;
}

async function embedImage(pdf: PDFDocument, uri: string): Promise<PDFImage> {
  const bytes = await readFileAsBytes(uri);
  // JPEG headers start with FF D8 FF; PNG starts with 89 50 4E 47.
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  return isPng ? pdf.embedPng(bytes) : pdf.embedJpg(bytes);
}

// Fit an image into a containing rect, preserving aspect (centered).
function fitContain(
  imgW: number,
  imgH: number,
  boxW: number,
  boxH: number,
): { w: number; h: number; offsetX: number; offsetY: number } {
  const ar = imgW / imgH;
  let w = boxW;
  let h = boxW / ar;
  if (h > boxH) {
    h = boxH;
    w = boxH * ar;
  }
  return {
    w,
    h,
    offsetX: (boxW - w) / 2,
    offsetY: (boxH - h) / 2,
  };
}

// ── imageToPdf ───────────────────────────────────────────────────────

export async function imageToPdf(opts: {
  imageUri?: string;
  imageUris?: string[];
  title?: string;
}): Promise<string> {
  const uris = opts.imageUris ?? (opts.imageUri ? [opts.imageUri] : []);
  if (uris.length === 0) throw new Error('imageToPdf needs at least one image');

  const pdf = await PDFDocument.create();
  if (opts.title) pdf.setTitle(opts.title);
  pdf.setProducer('TradePals');
  pdf.setCreator('TradePals (pdf-lib)');
  pdf.setCreationDate(new Date());

  for (const uri of uris) {
    const img = await embedImage(pdf, uri);
    const page = pdf.addPage([PAGE_W, PAGE_H]);
    const margin = 18;
    const fit = fitContain(img.width, img.height, PAGE_W - 2 * margin, PAGE_H - 2 * margin);
    page.drawImage(img, {
      x: margin + fit.offsetX,
      y: margin + fit.offsetY,
      width: fit.w,
      height: fit.h,
    });
  }

  const bytes = await pdf.save();
  return writePdfToCache(bytes, `cert_${Date.now()}.pdf`);
}

// ── exportFilledCertPdf ──────────────────────────────────────────────

export async function exportFilledCertPdf(opts: {
  templateName: string;
  // Either a single sourceUri (legacy) or N pages.
  sourceUri?: string;
  sourceUris?: string[];
  fields: CertField[];
  tables: CertTable[];
  values: CertFillValues;
}): Promise<void> {
  const pages = opts.sourceUris ?? (opts.sourceUri ? [opts.sourceUri] : []);
  if (pages.length === 0) throw new Error('exportFilledCertPdf needs at least one page');

  const pdf = await PDFDocument.create();
  pdf.setTitle(opts.templateName);
  pdf.setProducer('TradePals');
  pdf.setCreator('TradePals (pdf-lib)');
  pdf.setCreationDate(new Date());

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // SPT-338 — one PDF page per scanned source page. Fields and table
  // rows route to their respective page by pageIndex.
  for (let p = 0; p < pages.length; p++) {
    const img = await embedImage(pdf, pages[p]);
    const page = pdf.addPage([PAGE_W, PAGE_H]);
    const fit = fitContain(img.width, img.height, PAGE_W, PAGE_H);
    const imgX = fit.offsetX;
    const imgY = fit.offsetY;
    const imgW = fit.w;
    const imgH = fit.h;

    page.drawImage(img, { x: imgX, y: imgY, width: imgW, height: imgH });

    const fieldsOnPage = opts.fields.filter((f) => (f.pageIndex ?? 0) === p);
    for (const f of fieldsOnPage) {
      if (!f.position) continue;
      const v = opts.values.fields?.[f.key];
      if (v === undefined || v === null || v === '') continue;
      drawValueAt(page, f.type, v, {
        x: imgX + f.position.x * imgW,
        // pdf-lib origin is bottom-left; editor is top-left.
        y: PAGE_H - imgY - (f.position.y + f.position.h) * imgH,
        w: f.position.w * imgW,
        h: f.position.h * imgH,
        font,
        fontBold,
      });
    }

    for (const t of opts.tables) {
      const rows = opts.values.tables?.[t.key] ?? [];
      if (!t.rowPositions?.length) continue;
      t.rowPositions.forEach((rp, rowIdx) => {
        const row = rows[rowIdx];
        if (!row) return;
        const colCount = t.columns.length;
        const colW = rp.w / colCount;
        t.columns.forEach((c, colIdx) => {
          const v = row[c.key];
          if (v === undefined || v === null || v === '') return;
          drawValueAt(page, c.type, v, {
            x: imgX + (rp.x + colW * colIdx) * imgW,
            y: PAGE_H - imgY - (rp.y + rp.h) * imgH,
            w: colW * imgW,
            h: rp.h * imgH,
            font,
            fontBold,
          });
        });
      });
    }
  }

  const bytes = await pdf.save();
  const uri = await writePdfToCache(bytes, `${slug(opts.templateName)}_${Date.now()}.pdf`);

  if (Sharing && (await Sharing.isAvailableAsync())) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: opts.templateName,
      UTI: 'com.adobe.pdf',
    });
  }
}

// ── exportFillableCertPdf ────────────────────────────────────────────
//
// SPT-324 — emits an interactive PDF. Each editor field becomes a real
// AcroForm widget (text / checkbox), positioned on top of the source
// image, pre-filled with the value the electrician typed. The customer
// can open the PDF in Acrobat / Apple Files / iOS Markup and edit any
// field directly. Useful when the customer needs to add their own
// info (e.g. a self-cert tick box, a signature line, etc.).
//
// AcroForm field names must be globally unique inside the document, so
// we suffix with the page index to keep cross-page keys distinct (the
// editor's `key` only has to be unique per template, not per page).

export async function exportFillableCertPdf(opts: {
  templateName: string;
  sourceUri?: string;
  sourceUris?: string[];
  fields: CertField[];
  tables: CertTable[];
  values: CertFillValues;
}): Promise<void> {
  const pages = opts.sourceUris ?? (opts.sourceUri ? [opts.sourceUri] : []);
  if (pages.length === 0) throw new Error('exportFillableCertPdf needs at least one page');

  const pdf = await PDFDocument.create();
  pdf.setTitle(opts.templateName);
  pdf.setProducer('TradePals');
  pdf.setCreator('TradePals (pdf-lib AcroForm)');
  pdf.setCreationDate(new Date());

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const form = pdf.getForm();
  // Used to disambiguate same-keyed fields if a page re-uses a key.
  const usedNames = new Set<string>();
  const uniqueName = (base: string) => {
    let n = base;
    let i = 2;
    while (usedNames.has(n)) n = `${base}_${i++}`;
    usedNames.add(n);
    return n;
  };

  for (let p = 0; p < pages.length; p++) {
    const img = await embedImage(pdf, pages[p]);
    const page = pdf.addPage([PAGE_W, PAGE_H]);
    const fit = fitContain(img.width, img.height, PAGE_W, PAGE_H);
    const imgX = fit.offsetX;
    const imgY = fit.offsetY;
    const imgW = fit.w;
    const imgH = fit.h;

    page.drawImage(img, { x: imgX, y: imgY, width: imgW, height: imgH });

    const fieldsOnPage = opts.fields.filter((f) => (f.pageIndex ?? 0) === p);
    for (const f of fieldsOnPage) {
      if (!f.position) continue;
      const v = opts.values.fields?.[f.key];
      const x = imgX + f.position.x * imgW;
      const y = PAGE_H - imgY - (f.position.y + f.position.h) * imgH;
      const w = f.position.w * imgW;
      const h = f.position.h * imgH;
      const name = uniqueName(`p${p}_${f.key}`);

      if (f.type === 'checkbox') {
        const cb = form.createCheckBox(name);
        if (v === true) cb.check();
        cb.addToPage(page, { x, y, width: w, height: h, borderWidth: 0 });
        continue;
      }

      const tf = form.createTextField(name);
      if (v !== undefined && v !== null && v !== '') tf.setText(String(v));
      tf.setFontSize(Math.max(7, Math.min(11, h * 0.65)));
      tf.addToPage(page, {
        x,
        y,
        width: w,
        height: h,
        font,
        borderWidth: 0,
        backgroundColor: undefined,
      });
    }

    for (const t of opts.tables) {
      if (!t.rowPositions?.length) continue;
      const rows = opts.values.tables?.[t.key] ?? [];
      t.rowPositions.forEach((rp, rowIdx) => {
        const row = rows[rowIdx];
        const colCount = t.columns.length;
        const colW = rp.w / colCount;
        t.columns.forEach((c, colIdx) => {
          const x = imgX + (rp.x + colW * colIdx) * imgW;
          const y = PAGE_H - imgY - (rp.y + rp.h) * imgH;
          const w = colW * imgW;
          const h = rp.h * imgH;
          const name = uniqueName(`p${p}_${t.key}_r${rowIdx}_${c.key}`);
          const v = row?.[c.key];

          if (c.type === 'checkbox') {
            const cb = form.createCheckBox(name);
            if (v === true) cb.check();
            cb.addToPage(page, { x, y, width: w, height: h, borderWidth: 0 });
            return;
          }
          const tf = form.createTextField(name);
          if (v !== undefined && v !== null && v !== '') tf.setText(String(v));
          tf.setFontSize(Math.max(7, Math.min(11, h * 0.65)));
          tf.addToPage(page, { x, y, width: w, height: h, font, borderWidth: 0 });
        });
      });
    }
  }

  const bytes = await pdf.save();
  const uri = await writePdfToCache(bytes, `${slug(opts.templateName)}_fillable_${Date.now()}.pdf`);

  if (Sharing && (await Sharing.isAvailableAsync())) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: opts.templateName,
      UTI: 'com.adobe.pdf',
    });
  }
}

function drawValueAt(
  page: PDFPage,
  type: string,
  value: unknown,
  rect: { x: number; y: number; w: number; h: number; font: PDFFont; fontBold: PDFFont },
) {
  const { x, y, w, h, font, fontBold } = rect;

  if (type === 'checkbox') {
    if (value === true) {
      // Filled square via two overlapping strokes — pdf-lib doesn't
      // have a glyph for ✓ in StandardFonts (WinAnsi only).
      const cx = x + w / 2;
      const cy = y + h / 2;
      const sz = Math.min(w, h) * 0.55;
      page.drawLine({
        start: { x: cx - sz / 2, y: cy },
        end: { x: cx - sz / 8, y: cy - sz / 2.5 },
        thickness: Math.max(1, h * 0.08),
        color: rgb(0.05, 0.1, 0.5),
      });
      page.drawLine({
        start: { x: cx - sz / 8, y: cy - sz / 2.5 },
        end: { x: cx + sz / 2, y: cy + sz / 2.5 },
        thickness: Math.max(1, h * 0.08),
        color: rgb(0.05, 0.1, 0.5),
      });
    }
    return;
  }

  const text = String(value);
  // Auto-shrink font size to fit width.
  let size = Math.max(7, Math.min(11, h * 0.65));
  while (size > 6 && font.widthOfTextAtSize(text, size) > w - 4) {
    size -= 0.5;
  }
  page.drawText(text, {
    x: x + 2,
    y: y + (h - size) / 2 + 1,
    size,
    font: type === 'signature' ? fontBold : font,
    color: rgb(0.05, 0.05, 0.05),
    maxWidth: w - 4,
  });
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'cert';
}
