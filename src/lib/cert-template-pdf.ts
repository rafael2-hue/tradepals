// SPT-323 — convert a user-supplied image (camera / library / files)
// into a one-page PDF, and render a filled cert as a sharable PDF.
//
// Image -> PDF: the lightweight "scanner converter" step. We don't auto-
// crop or de-skew (that's a follow-up using iOS VisionKit). We just wrap
// the image in HTML and let expo-print render the PDF. Output is one
// page, image scaled to fit A4 with a small margin.
//
// Fill -> PDF: same renderer, source image as the background plus the
// typed values overlaid at their stored positions. v1 renders values
// stacked over the image inside positioned divs; a future SPT-324 pass
// can upgrade to real AcroForm fields via pdf-lib.

import { CertField, CertFillValues, CertTable } from '../types/cert-template';

let Print: any = null;
let Sharing: any = null;
let FileSystem: any = null;
try {
  Print = require('expo-print');
} catch {
  console.log('[cert-template-pdf] expo-print not available');
}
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

function esc(s: unknown): string {
  if (s === null || s === undefined || s === '') return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtVal(v: unknown): string {
  if (v === null || v === undefined || v === '') return '';
  if (v === true) return '✓';
  if (v === false) return '';
  return esc(v);
}

async function imageDataUrl(uri: string): Promise<string> {
  if (!FileSystem) return '';
  if (uri.startsWith('data:')) return uri;
  try {
    const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
    const mime = uri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${base64}`;
  } catch (e) {
    console.warn('[cert-template-pdf] could not read source image:', e);
    return '';
  }
}

/**
 * SPT-323 — convert a user-uploaded image (camera/library/files) into a
 * single-page PDF the rest of the cert pipeline treats as the source of
 * truth. Returns the local file:// URI of the new PDF.
 */
export async function imageToPdf(opts: {
  imageUri: string;
  title?: string;
}): Promise<string> {
  if (!Print) throw new Error('PDF generation is not available on this device.');
  const imgUrl = await imageDataUrl(opts.imageUri);
  if (!imgUrl) throw new Error('Could not read the selected image.');

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@page { margin: 0; size: A4; }
html, body { margin: 0; padding: 0; height: 100%; background: #fff; }
.page { display: flex; align-items: center; justify-content: center; height: 100vh; }
img { max-width: 100%; max-height: 100%; display: block; }
</style></head><body>
<div class="page"><img src="${imgUrl}" alt="${esc(opts.title ?? 'Scanned cert')}" /></div>
</body></html>`;

  const { uri } = await Print.printToFileAsync({ html, base64: false });
  return uri;
}

export async function exportFilledCertPdf(opts: {
  templateName: string;
  sourceUri: string;
  fields: CertField[];
  tables: CertTable[];
  values: CertFillValues;
}): Promise<void> {
  if (!Print) throw new Error('PDF generation is not available on this device.');

  const imgUrl = await imageDataUrl(opts.sourceUri);

  // Render each scalar field as an absolutely-positioned div on top of
  // the source image. Position is normalised 0..1, so we scale by 100%
  // for an A4 page that fills the viewport.
  const overlays = opts.fields
    .filter((f) => f.position)
    .map((f) => {
      const p = f.position!;
      const val = opts.values.fields?.[f.key];
      if (val === undefined || val === null || val === '') return '';
      return `<div class="ov" style="left:${(p.x * 100).toFixed(3)}%;top:${(p.y * 100).toFixed(3)}%;width:${(p.w * 100).toFixed(3)}%;height:${(p.h * 100).toFixed(3)}%">${fmtVal(val)}</div>`;
    })
    .join('');

  // Tables: each rowPositions[i] slices into N columns.
  const tableOverlays = opts.tables
    .map((t) => {
      const rows = opts.values.tables?.[t.key] ?? [];
      if (!t.rowPositions?.length) return '';
      return t.rowPositions
        .map((rp, rowIdx) => {
          const row = rows[rowIdx] ?? {};
          const colCount = t.columns.length;
          const colW = rp.w / colCount;
          return t.columns
            .map((c, colIdx) => {
              const v = row[c.key];
              if (v === undefined || v === null || v === '') return '';
              const x = rp.x + colW * colIdx;
              return `<div class="ov" style="left:${(x * 100).toFixed(3)}%;top:${(rp.y * 100).toFixed(3)}%;width:${(colW * 100).toFixed(3)}%;height:${(rp.h * 100).toFixed(3)}%">${fmtVal(v)}</div>`;
            })
            .join('');
        })
        .join('');
    })
    .join('');

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@page { margin: 0; size: A4; }
html, body { margin: 0; padding: 0; background: #fff; }
.canvas { position: relative; width: 100%; }
.canvas img { width: 100%; display: block; }
.ov {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  padding: 0 2px;
  color: #0D0D0D;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  font-size: 8.5pt;
  line-height: 1;
  overflow: hidden;
  white-space: nowrap;
}
</style></head><body>
<div class="canvas">
  ${imgUrl ? `<img src="${imgUrl}" alt="" />` : ''}
  ${overlays}
  ${tableOverlays}
</div>
</body></html>`;

  const { uri } = await Print.printToFileAsync({ html, base64: false });

  if (Sharing && (await Sharing.isAvailableAsync())) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: opts.templateName,
      UTI: 'com.adobe.pdf',
    });
  }
}
