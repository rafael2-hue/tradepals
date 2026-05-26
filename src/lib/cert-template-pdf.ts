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
import { PDFDocument, PDFFont, PDFImage, PDFPage, degrees, rgb } from '@cantoo/pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { Asset } from 'expo-asset';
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

// ── font embedding ───────────────────────────────────────────────────
// StandardFonts.Helvetica is WinAnsi-only — no ✓, no £, no curly
// apostrophes. We bundle Inter (the brand language) and embed it via
// fontkit so PDFs render real UK / EU glyphs.

let cachedRegular: Uint8Array | null = null;
let cachedBold: Uint8Array | null = null;

async function loadFontBytes(mod: number): Promise<Uint8Array> {
  const asset = Asset.fromModule(mod);
  if (!asset.localUri) await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  if (!FileSystem) throw new Error('expo-file-system unavailable');
  const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  return base64ToUint8(b64);
}

async function embedAppFonts(pdf: PDFDocument): Promise<{ regular: PDFFont; bold: PDFFont }> {
  pdf.registerFontkit(fontkit);
  if (!cachedRegular) {
    cachedRegular = await loadFontBytes(require('../../assets/fonts/Inter-Regular.ttf'));
  }
  if (!cachedBold) {
    cachedBold = await loadFontBytes(require('../../assets/fonts/Inter-Bold.ttf'));
  }
  const regular = await pdf.embedFont(cachedRegular, { subset: true });
  const bold = await pdf.embedFont(cachedBold, { subset: true });
  return { regular, bold };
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

// Page dimensions that match the source image's aspect, scaled so the
// longer side equals A4's long side. Used by cert exporters so the
// rendered image fills the page edge-to-edge — no surrounding bars.
function pageSizeForImage(imgW: number, imgH: number): { pageW: number; pageH: number } {
  const LONG = PAGE_H; // A4 long-edge in points
  if (imgW >= imgH) {
    return { pageW: LONG, pageH: LONG * (imgH / imgW) };
  }
  return { pageW: LONG * (imgW / imgH), pageH: LONG };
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
  sourceUri?: string;
  sourceUris?: string[];
  originalPdfUri?: string | null;
  pageRotations?: number[];
  fields: CertField[];
  tables: CertTable[];
  values: CertFillValues;
}): Promise<void> {
  // SPT-339 — when the cert was ingested from an existing PDF, use
  // it as the page base. Vector text + branding stays intact and we
  // just draw values on top. Otherwise (scan / photo), fall back to
  // image-overlay on a fresh A4 portrait page.
  if (opts.originalPdfUri) {
    return exportFilledOntoOriginalPdf(opts);
  }

  const pages = opts.sourceUris ?? (opts.sourceUri ? [opts.sourceUri] : []);
  if (pages.length === 0) throw new Error('exportFilledCertPdf needs at least one page');

  const pdf = await PDFDocument.create();
  pdf.setTitle(opts.templateName);
  pdf.setProducer('TradePals');
  pdf.setCreator('TradePals (pdf-lib)');
  pdf.setCreationDate(new Date());

  const { regular: font, bold: fontBold } = await embedAppFonts(pdf);

  for (let p = 0; p < pages.length; p++) {
    const img = await embedImage(pdf, pages[p]);
    // Page is sized to the image aspect (scaled so the longer side
    // matches A4's long side) — no letterboxing, no surrounding bars.
    const { pageW, pageH } = pageSizeForImage(img.width, img.height);
    const page = pdf.addPage([pageW, pageH]);

    page.drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });

    const rot = (opts.pageRotations?.[p] ?? 0) % 360;
    if (rot) page.setRotation(degrees(rot));

    const fieldsOnPage = opts.fields.filter((f) => (f.pageIndex ?? 0) === p);
    for (const f of fieldsOnPage) {
      if (!f.position) continue;
      const v = opts.values.fields?.[f.key];
      if (v === undefined || v === null || v === '') continue;
      drawValueAt(page, f.type, v, {
        x: f.position.x * pageW,
        y: pageH - (f.position.y + f.position.h) * pageH,
        w: f.position.w * pageW,
        h: f.position.h * pageH,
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
            x: (rp.x + colW * colIdx) * pageW,
            y: pageH - (rp.y + rp.h) * pageH,
            w: colW * pageW,
            h: rp.h * pageH,
            font,
            fontBold,
          });
        });
      });
    }
  }

  const bytes = await pdf.save();
  const uri = await writePdfToCache(bytes, `${slug(opts.templateName)}_${Date.now()}.pdf`);
  await shareIfPossible(uri, opts.templateName);
}

// SPT-339 — flat export with original PDF as page base.
async function exportFilledOntoOriginalPdf(opts: {
  templateName: string;
  originalPdfUri?: string | null;
  pageRotations?: number[];
  fields: CertField[];
  tables: CertTable[];
  values: CertFillValues;
}): Promise<void> {
  if (!opts.originalPdfUri) throw new Error('originalPdfUri required');
  const origBytes = await readFileAsBytes(opts.originalPdfUri);
  const pdf = await PDFDocument.load(origBytes);
  pdf.setTitle(opts.templateName);
  pdf.setProducer('TradePals');
  pdf.setCreator('TradePals (pdf-lib + original)');
  pdf.setModificationDate(new Date());

  const { regular: font, bold: fontBold } = await embedAppFonts(pdf);
  const pages = pdf.getPages();

  for (let p = 0; p < pages.length; p++) {
    const page = pages[p];
    const pw = page.getWidth();
    const ph = page.getHeight();
    const rot = (opts.pageRotations?.[p] ?? 0) % 360;
    if (rot) page.setRotation(degrees(rot));
    const fieldsOnPage = opts.fields.filter((f) => (f.pageIndex ?? 0) === p);
    for (const f of fieldsOnPage) {
      if (!f.position) continue;
      const v = opts.values.fields?.[f.key];
      if (v === undefined || v === null || v === '') continue;
      drawValueAt(page, f.type, v, {
        x: f.position.x * pw,
        y: ph - (f.position.y + f.position.h) * ph,
        w: f.position.w * pw,
        h: f.position.h * ph,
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
            x: (rp.x + colW * colIdx) * pw,
            y: ph - (rp.y + rp.h) * ph,
            w: colW * pw,
            h: rp.h * ph,
            font,
            fontBold,
          });
        });
      });
    }
  }

  const bytes = await pdf.save();
  const uri = await writePdfToCache(bytes, `${slug(opts.templateName)}_${Date.now()}.pdf`);
  await shareIfPossible(uri, opts.templateName);
}

async function shareIfPossible(uri: string, title: string) {
  if (Sharing && (await Sharing.isAvailableAsync())) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: title,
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
  originalPdfUri?: string | null;
  pageRotations?: number[];
  fields: CertField[];
  tables: CertTable[];
  values: CertFillValues;
}): Promise<void> {
  // SPT-339 — same branch as the flat path: use original PDF when
  // present, fall back to image-overlay otherwise.
  if (opts.originalPdfUri) {
    return exportFillableOntoOriginalPdf(opts);
  }

  const pages = opts.sourceUris ?? (opts.sourceUri ? [opts.sourceUri] : []);
  if (pages.length === 0) throw new Error('exportFillableCertPdf needs at least one page');

  const pdf = await PDFDocument.create();
  pdf.setTitle(opts.templateName);
  pdf.setProducer('TradePals');
  pdf.setCreator('TradePals (pdf-lib AcroForm)');
  pdf.setCreationDate(new Date());

  const { regular: font } = await embedAppFonts(pdf);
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
    // Page sized to image aspect — no letterboxing around the cert.
    const { pageW, pageH } = pageSizeForImage(img.width, img.height);
    const page = pdf.addPage([pageW, pageH]);

    page.drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });

    const rot = (opts.pageRotations?.[p] ?? 0) % 360;
    if (rot) page.setRotation(degrees(rot));

    const fieldsOnPage = opts.fields.filter((f) => (f.pageIndex ?? 0) === p);
    for (const f of fieldsOnPage) {
      if (!f.position) continue;
      const v = opts.values.fields?.[f.key];
      const x = f.position.x * pageW;
      const y = pageH - (f.position.y + f.position.h) * pageH;
      const w = f.position.w * pageW;
      const h = f.position.h * pageH;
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
          const x = (rp.x + colW * colIdx) * pageW;
          const y = pageH - (rp.y + rp.h) * pageH;
          const w = colW * pageW;
          const h = rp.h * pageH;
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
  await shareIfPossible(uri, opts.templateName);
}

// SPT-339 — fillable export with original PDF as page base.
async function exportFillableOntoOriginalPdf(opts: {
  templateName: string;
  originalPdfUri?: string | null;
  pageRotations?: number[];
  fields: CertField[];
  tables: CertTable[];
  values: CertFillValues;
}): Promise<void> {
  if (!opts.originalPdfUri) throw new Error('originalPdfUri required');
  const origBytes = await readFileAsBytes(opts.originalPdfUri);
  const pdf = await PDFDocument.load(origBytes);
  pdf.setTitle(opts.templateName);
  pdf.setProducer('TradePals');
  pdf.setCreator('TradePals (pdf-lib AcroForm + original)');
  pdf.setModificationDate(new Date());

  const { regular: font } = await embedAppFonts(pdf);
  const form = pdf.getForm();
  const usedNames = new Set<string>();
  const uniqueName = (base: string) => {
    let n = base;
    let i = 2;
    while (usedNames.has(n)) n = `${base}_${i++}`;
    usedNames.add(n);
    return n;
  };

  const pages = pdf.getPages();
  for (let p = 0; p < pages.length; p++) {
    const page = pages[p];
    const pw = page.getWidth();
    const ph = page.getHeight();
    const rot = (opts.pageRotations?.[p] ?? 0) % 360;
    if (rot) page.setRotation(degrees(rot));
    const fieldsOnPage = opts.fields.filter((f) => (f.pageIndex ?? 0) === p);
    for (const f of fieldsOnPage) {
      if (!f.position) continue;
      const v = opts.values.fields?.[f.key];
      const x = f.position.x * pw;
      const y = ph - (f.position.y + f.position.h) * ph;
      const w = f.position.w * pw;
      const h = f.position.h * ph;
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
      tf.addToPage(page, { x, y, width: w, height: h, font, borderWidth: 0 });
    }
  }

  const bytes = await pdf.save();
  const uri = await writePdfToCache(bytes, `${slug(opts.templateName)}_fillable_${Date.now()}.pdf`);
  await shareIfPossible(uri, opts.templateName);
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
      // Embedded Inter has ✓ (U+2713) — draw it sized to fit the
      // editor box, near-black to match other field text.
      const glyph = '✓';
      const size = Math.min(w, h) * 0.85;
      const textW = fontBold.widthOfTextAtSize(glyph, size);
      page.drawText(glyph, {
        x: x + (w - textW) / 2,
        y: y + (h - size) / 2 + size * 0.18,
        size,
        font: fontBold,
        color: rgb(0.05, 0.05, 0.05),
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
