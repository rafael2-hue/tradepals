/**
 * Reading a price list in the browser, so nothing big ever goes over the wire: Vercel
 * caps a request at ~4.5 MB, and a supplier's PDF can be 40. Spreadsheets become rows;
 * PDFs become small page ranges (each its own little PDF) the AI reads one at a time.
 * Browser-only (it uses File and dynamic imports of exceljs / pdf-lib).
 */

export type Sheet = { name: string; rows: string[][] };
export type PdfPart = { from: number; to: number; base64: string };

export type ReadResult =
  | { kind: "sheets"; sheets: Sheet[] }
  | { kind: "pdf"; pages: number; parts: PdfPart[] }
  | { kind: "text"; text: string };

/** Each PDF part stays under this (base64 grows it by a third; the server allows 4 MB). */
const MAX_PART_BYTES = 2_400_000;
const PAGES_PER_PART = 4;

export async function readFile(file: File): Promise<ReadResult> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return readPdf(file);
  if (name.endsWith(".xlsx") || name.endsWith(".xlsm")) return readXlsx(file);
  if (name.endsWith(".xls")) throw new Error("That's an old Excel file. Save it as .xlsx or .csv and try again.");
  return readText(await file.text());
}

export function readText(text: string): ReadResult {
  const rows = parseDelimited(text);
  // A real table has most rows split into several cells; anything else is prose for the AI.
  const tabular = rows.length >= 2 && rows.filter((r) => r.filter((c) => c.trim()).length >= 2).length >= rows.length * 0.6;
  return tabular ? { kind: "sheets", sheets: [{ name: "", rows }] } : { kind: "text", text };
}

/** CSV / TSV / semicolon-separated, with quoted cells, picked from the first lines. */
export function parseDelimited(text: string): string[][] {
  const sample = text.split(/\r?\n/).slice(0, 20).join("\n");
  const counts = [",", "\t", ";", "|"].map((d) => ({ d, n: sample.split(d).length }));
  const delim = counts.sort((a, b) => b.n - a.n)[0].d;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delim) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((c) => c.trim())) rows.push(row.map((c) => c.trim()));
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row.map((c) => c.trim()));
  return rows;
}

async function readXlsx(file: File): Promise<ReadResult> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const sheets: Sheet[] = [];
  wb.eachSheet((ws) => {
    if (ws.state && ws.state !== "visible") return;
    const rows: string[][] = [];
    ws.eachRow({ includeEmpty: false }, (r) => {
      const cells: string[] = [];
      const n = r.cellCount;
      for (let c = 1; c <= n; c++) {
        let t = "";
        try {
          t = r.getCell(c).text ?? "";
        } catch {
          t = String(r.getCell(c).value ?? "");
        }
        cells.push(String(t).replace(/\s+/g, " ").trim());
      }
      if (cells.some((c) => c)) rows.push(cells);
    });
    if (rows.length) sheets.push({ name: ws.name, rows });
  });
  if (!sheets.length) throw new Error("That spreadsheet looks empty.");
  return { kind: "sheets", sheets };
}

async function readPdf(file: File): Promise<ReadResult> {
  const { PDFDocument } = await import("pdf-lib");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let src;
  try {
    src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  } catch {
    throw new Error("That PDF couldn't be opened. If it's password-protected, save an unlocked copy.");
  }
  const pages = src.getPageCount();
  const parts: PdfPart[] = [];
  let from = 0;
  let size = PAGES_PER_PART;
  while (from < pages) {
    const to = Math.min(pages, from + size);
    const out = await PDFDocument.create();
    const copied = await out.copyPages(
      src,
      Array.from({ length: to - from }, (_, i) => from + i),
    );
    copied.forEach((p) => out.addPage(p));
    const data = await out.save();
    if (data.byteLength > MAX_PART_BYTES && to - from > 1) {
      size = Math.max(1, Math.floor((to - from) / 2));
      continue;
    }
    if (data.byteLength > MAX_PART_BYTES) throw new Error(`Page ${from + 1} is too large to read (over 2 MB on its own). Try a smaller export of the PDF.`);
    parts.push({ from: from + 1, to, base64: toBase64(data) });
    from = to;
    size = PAGES_PER_PART;
  }
  return { kind: "pdf", pages, parts };
}

/** Split one PDF part in two (when the AI's answer for it ran too long). */
export async function splitPdfPart(part: PdfPart): Promise<PdfPart[]> {
  if (part.to - part.from < 1) return [part];
  const { PDFDocument } = await import("pdf-lib");
  const src = await PDFDocument.load(fromBase64(part.base64));
  const n = src.getPageCount();
  const mid = Math.ceil(n / 2);
  const halves: PdfPart[] = [];
  for (const [a, b] of [
    [0, mid],
    [mid, n],
  ]) {
    const out = await PDFDocument.create();
    (await out.copyPages(src, Array.from({ length: b - a }, (_, i) => a + i))).forEach((p) => out.addPage(p));
    halves.push({ from: part.from + a, to: part.from + b - 1, base64: toBase64(await out.save()) });
  }
  return halves;
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** A sheet in parts of `size` rows for the AI, each with the heading row on top. */
export function rowParts(sheet: Sheet, size = 120): { from: number; to: number; rows: string[][] }[] {
  const rows = sheet.rows;
  if (!rows.length) return [];
  // The heading row: of the first five, the one with the most filled cells.
  let head = 0;
  for (let i = 1; i < Math.min(rows.length, 5); i++) if (rows[i].filter(Boolean).length > rows[head].filter(Boolean).length) head = i;
  const body = rows.slice(head + 1);
  const parts: { from: number; to: number; rows: string[][] }[] = [];
  for (let i = 0; i < body.length; i += size) {
    const slice = body.slice(i, i + size);
    parts.push({ from: head + 2 + i, to: head + 1 + i + slice.length, rows: [rows[head], ...slice] });
  }
  return parts;
}

/** Rows as tab-separated text, for the AI. */
export const rowsText = (rows: string[][]) => rows.map((r) => r.map((c) => c.replace(/\t/g, " ")).join("\t")).join("\n");
