// SPT-323 — render a filled scanned cert as a sharable PDF.
//
// V1 layout: source image on page 1 (the original cert the electrician
// uploaded), then a clean printout of every filled value below it.
// Future iterations (SPT-324) will lay typed values directly on top of
// the source image at the AI-detected coordinates, producing a true
// AcroForm-style output. For now this gives the electrician something
// shareable + auditable.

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
  if (v === null || v === undefined || v === '') return '<span style="color:#bbb;">—</span>';
  if (v === true) return '<span style="font-family:serif;">&#9746;</span>';
  if (v === false) return '<span style="font-family:serif;">&#9744;</span>';
  return esc(v);
}

async function imageDataUrl(uri: string): Promise<string> {
  if (!FileSystem) return '';
  // Strip the file:// prefix iOS uses and pass through for local files.
  // For data: / http: URIs, return as-is.
  if (uri.startsWith('data:')) return uri;
  try {
    const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
    // Best-effort MIME — JPEG covers camera/library, PNG covers most screenshots.
    const mime = uri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${base64}`;
  } catch (e) {
    console.warn('[cert-template-pdf] could not read source image:', e);
    return '';
  }
}

export async function exportFilledCertPdf(opts: {
  templateName: string;
  sourceUri: string;
  fields: CertField[];
  tables: CertTable[];
  values: CertFillValues;
}): Promise<void> {
  if (!Print) {
    throw new Error('PDF generation is not available on this device.');
  }

  const imgUrl = await imageDataUrl(opts.sourceUri);

  const fieldsHtml = opts.fields.length
    ? `<h2>Details</h2>
       <table class="kv">
         ${opts.fields
           .map(
             (f) => `
           <tr>
             <td class="label">${esc(f.label)}</td>
             <td class="val">${fmtVal(opts.values.fields?.[f.key])}</td>
           </tr>`,
           )
           .join('')}
       </table>`
    : '';

  const tablesHtml = opts.tables
    .map((t) => {
      const rows = opts.values.tables?.[t.key] ?? [];
      if (rows.length === 0) return '';
      const headers = t.columns.map((c) => `<th>${esc(c.label)}</th>`).join('');
      const body = rows
        .map(
          (r) =>
            `<tr>${t.columns.map((c) => `<td>${fmtVal(r[c.key])}</td>`).join('')}</tr>`,
        )
        .join('');
      return `
        <h2>${esc(t.label)}</h2>
        <table class="grid">
          <thead><tr>${headers}</tr></thead>
          <tbody>${body}</tbody>
        </table>`;
    })
    .join('');

  const date = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@page { margin: 18mm; size: A4; }
* { box-sizing: border-box; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; color: #0D0D0D; font-size: 11pt; line-height: 1.4; }
h1 { font-size: 18pt; font-weight: 600; margin: 0 0 4px; }
.subtitle { font-size: 10pt; color: #777; margin-bottom: 18px; }
h2 { font-size: 13pt; font-weight: 600; margin: 24px 0 8px; }
img.source { width: 100%; height: auto; border: 1px solid #ddd; border-radius: 4px; margin-bottom: 16px; }
table { width: 100%; border-collapse: collapse; font-size: 10pt; }
table.kv td { padding: 6px 8px; vertical-align: top; border-bottom: 1px solid #eee; }
table.kv td.label { width: 40%; color: #555; font-weight: 500; }
table.kv td.val { color: #000; }
table.grid th, table.grid td { border: 1px solid #ccc; padding: 5px 6px; text-align: left; vertical-align: top; }
table.grid th { background: #f5f5f5; font-weight: 600; font-size: 9pt; }
table.grid td { font-size: 9pt; }
.footer { margin-top: 36px; font-size: 8pt; color: #999; border-top: 1px solid #eee; padding-top: 8px; }
.footer .disclaim { font-style: italic; }
</style></head><body>

<h1>${esc(opts.templateName)}</h1>
<div class="subtitle">Filled ${esc(date)} via TradePals</div>

${imgUrl ? `<img class="source" src="${imgUrl}" alt="Source cert" />` : ''}

${fieldsHtml}
${tablesHtml}

<div class="footer">
  <div>Generated by TradePals.</div>
  <div class="disclaim">This output is a digital reproduction of the uploaded source cert with the electrician's typed values. The authoritative compliance document is the original template the electrician sourced from the IET (or other certifying body).</div>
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
