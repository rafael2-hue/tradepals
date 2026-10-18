"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import CatalogueBrowser from "@/components/CatalogueBrowser";
import { ArrowLeft, Check, FileText, Sparkle, Spinner, Trash, Upload, Warning } from "@/components/icons";
import { BUTTON, FIELD } from "@/components/ui";
import { buildCatalogue, categoryCounts, priceLabel, recategorise, type Catalogue, type RawProduct } from "@/lib/catalogue";
import { currencyOf, importRows } from "@/lib/import/heuristic";
import { readFile, readText, rowParts, rowsText, splitPdfPart, type PdfPart, type ReadResult } from "@/lib/import/read";
import { HANDOFF_KEY, type Handoff } from "@/lib/demo";
import { SAMPLES } from "@/lib/samples";
import type { PartFailure, PartResult } from "@/lib/import/ai";
import { readPastedPart, readPdfPart, readRowsPart, tidyPart } from "./actions";

/**
 * The importer (founder, 18 Oct 2026: "if we are able to quickly add any company's
 * catalogue into it easily I think we might have a business"): a wholesaler's onboarding.
 * Drop a price list in any shape; the browser splits it into parts, the AI reads them a
 * few at a time, and the result is the catalogue that contractors' invoices are matched
 * against. "Run a paid invoice through it" hands it to the live demo.
 */

type Job =
  | { kind: "rows"; rows: string[][]; where: string; tries: number }
  | { kind: "pdf"; part: PdfPart; where: string; tries: number }
  | { kind: "text"; text: string; where: string; tries: number };

type Stage =
  | { name: "start" }
  | { name: "working"; label: string; done: number; total: number; found: number }
  | { name: "done"; catalogue: Catalogue; notes: string[]; usedAi: boolean };

const CONCURRENCY = 4;
const ROWS_PER_PART = 120;
const LINES_PER_TEXT_PART = 150;

const FAILURE: Record<PartFailure, string> = {
  no_key: "The AI isn't switched on for this site yet.",
  key: "The AI key was refused. Check ANTHROPIC_API_KEY.",
  busy: "The AI is busy. Try again in a minute.",
  too_long: "A part was too long to read.",
  refused: "The AI declined to read part of the file.",
  failed: "The AI couldn't read part of the file.",
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Importer({ ai, sample }: { ai: boolean; sample?: string }) {
  const [stage, setStage] = useState<Stage>({ name: "start" });
  const [error, setError] = useState<string | null>(null);
  const [storeName, setStoreName] = useState("");
  const [paste, setPaste] = useState("");
  const [pasting, setPasting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const cancelled = useRef(false);
  // A name the supplier typed stays; one taken from a file or sample follows the next file.
  const nameTyped = useRef(false);
  const typeName = (name: string) => {
    nameTyped.current = true;
    setStoreName(name);
  };

  // Samples are tidy spreadsheets: they import by their headings, instantly and without
  // spending AI credit, even when the AI is on (a prospect opening a demo link shouldn't wait).
  const runSample = (s: (typeof SAMPLES)[number]) =>
    start(
      async () => {
        const res = await fetch(s.file);
        return readText(await res.text());
      },
      s.name,
      false,
    );

  // /new?sample=building opens straight on that demo: a link to send a prospect.
  const askedSample = useRef(false);
  useEffect(() => {
    if (askedSample.current) return;
    askedSample.current = true;
    const s = SAMPLES.find((x) => x.id === sample);
    if (s) runSample(s);
  }, []);

  async function start(read: () => Promise<ReadResult>, name: string, useAi = ai) {
    setError(null);
    cancelled.current = false;
    if (!nameTyped.current || !storeName.trim()) setStoreName(name);
    setStage({ name: "working", label: "Reading the file…", done: 0, total: 1, found: 0 });
    try {
      const source = await read();
      const result = await importSource(source, useAi);
      if (cancelled.current) return;
      if (!result.catalogue.products.length) {
        setStage({ name: "start" });
        setError(result.notes[0] ?? "No products found in that file.");
        return;
      }
      setStage({ name: "done", ...result });
    } catch (e) {
      if (cancelled.current) return;
      setStage({ name: "start" });
      setError(e instanceof Error ? e.message : "That file couldn't be read.");
    }
  }

  /** Read every part (a few at a time), then merge and tidy. */
  async function importSource(source: ReadResult, useAi: boolean): Promise<{ catalogue: Catalogue; notes: string[]; usedAi: boolean }> {
    const notes: string[] = [];
    const raw: RawProduct[] = [];
    const currencies: string[] = [];

    // Without the AI, a tidy spreadsheet still imports from its own column headings.
    if (!useAi) {
      if (source.kind !== "sheets") throw new Error("Reading PDFs and pasted text needs the AI, which isn't switched on here yet. Try a spreadsheet (.xlsx or .csv).");
      let skipped = 0;
      for (const sheet of source.sheets) {
        const r = importRows(sheet.rows, sheet.name);
        raw.push(...r.products);
        skipped += r.skipped;
        currencies.push(currencyOf(sheet.rows));
      }
      if (!raw.length) throw new Error("No product columns found. The sheet needs headings like Description, Code and Price.");
      if (skipped > 2) notes.push(`${skipped} rows weren't products (headings, notes) and were left out.`);
      return { catalogue: buildCatalogue(raw, currencies[0] ?? "GBP"), notes, usedAi: false };
    }

    const queue: Job[] = [];
    if (source.kind === "sheets") {
      for (const sheet of source.sheets) {
        for (const p of rowParts(sheet, ROWS_PER_PART)) {
          const of = sheet.rows.length;
          queue.push({ kind: "rows", rows: p.rows, where: `Rows ${p.from}–${p.to} of ${of}${sheet.name ? ` from the sheet "${sheet.name}"` : ""}.`, tries: 0 });
        }
      }
    } else if (source.kind === "pdf") {
      for (const part of source.parts) queue.push({ kind: "pdf", part, where: `Pages ${part.from}–${part.to} of ${source.pages}.`, tries: 0 });
    } else {
      const lines = source.text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i += LINES_PER_TEXT_PART) {
        queue.push({ kind: "text", text: lines.slice(i, i + LINES_PER_TEXT_PART).join("\n"), where: `Lines ${i + 1}–${Math.min(lines.length, i + LINES_PER_TEXT_PART)} of ${lines.length} of a pasted list.`, tries: 0 });
      }
    }

    let total = queue.length;
    let done = 0;
    let fatal: string | null = null;
    const missed: string[] = [];
    const progress = (label: string) => setStage({ name: "working", label, done, total, found: raw.length });
    progress(`Reading ${source.kind === "pdf" ? `${source.pages} pages` : "your list"}…`);

    const call = (job: Job): Promise<PartResult> =>
      job.kind === "rows"
        ? readRowsPart({ text: rowsText(job.rows), where: job.where })
        : job.kind === "pdf"
          ? readPdfPart({ base64: job.part.base64, where: job.where })
          : readPastedPart({ text: job.text, where: job.where });

    async function worker() {
      while (queue.length && !fatal && !cancelled.current) {
        const job = queue.shift()!;
        let res: PartResult;
        try {
          res = await call(job);
        } catch {
          res = { ok: false, reason: "busy" };
        }
        if (res.ok) {
          raw.push(...res.products);
          if (res.currency) currencies.push(res.currency);
        } else if (res.reason === "no_key" || res.reason === "key") {
          fatal = FAILURE[res.reason];
        } else if (res.reason === "busy" && job.tries < 3) {
          await sleep(4000 * (job.tries + 1));
          queue.push({ ...job, tries: job.tries + 1 });
          continue;
        } else if (res.reason === "too_long") {
          const halves = await split(job);
          if (halves) {
            queue.unshift(...halves);
            total += halves.length - 1;
            progress("Reading your list…");
            continue;
          }
          fallback(job);
        } else {
          fallback(job);
        }
        done++;
        progress("Reading your list…");
      }
    }

    // A part the AI couldn't read: spreadsheet rows still import by their headings;
    // PDF pages and pasted text are listed so nothing goes missing silently.
    function fallback(job: Job) {
      if (job.kind === "rows") {
        const r = importRows(job.rows);
        if (r.ok) raw.push(...r.products);
        else missed.push(job.where.replace(/\.$/, ""));
      } else missed.push(job.where.replace(/\.$/, ""));
    }

    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    if (cancelled.current) return { catalogue: buildCatalogue([], "GBP"), notes, usedAi: true };
    if (fatal) throw new Error(fatal);
    if (missed.length) notes.push(`Couldn't read: ${missed.join("; ")}. Check those against the original.`);

    let catalogue = buildCatalogue(raw, mostCommon(currencies) ?? "GBP");
    const counts = categoryCounts(catalogue);
    if (counts.length > 1) {
      setStage({ name: "working", label: "Tidying the categories…", done, total, found: catalogue.products.length });
      try {
        const map = await tidyPart(counts);
        if (map) catalogue = recategorise(catalogue, map);
      } catch {
        /* keep the categories as read */
      }
    }
    return { catalogue, notes, usedAi: true };
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">
      {stage.name === "done" ? (
        <Result
          stage={stage}
          storeName={storeName || "Your business"}
          setStoreName={typeName}
          onEdit={(catalogue) => setStage({ ...stage, catalogue })}
          onRestart={() => setStage({ name: "start" })}
        />
      ) : stage.name === "working" ? (
        <div className="mx-auto max-w-md py-24 text-center">
          <Spinner className="mx-auto h-6 w-6 animate-spin text-muted" />
          <p className="mt-4 text-[16px] font-medium">{stage.label}</p>
          <div className="mx-auto mt-4 h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-ink transition-all" style={{ width: `${Math.round((stage.done / Math.max(1, stage.total)) * 100)}%` }} />
          </div>
          <p className="mt-3 text-[13px] text-muted">
            {stage.total > 1 ? `Part ${Math.min(stage.done + 1, stage.total)} of ${stage.total} · ` : ""}
            {stage.found.toLocaleString("en-GB")} products so far
          </p>
          <button
            type="button"
            onClick={() => {
              cancelled.current = true;
              setStage({ name: "start" });
            }}
            className={`${BUTTON.quiet} mt-6`}
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="mx-auto max-w-xl py-8">
          <h1 className="text-[26px] font-semibold leading-tight tracking-tight">Load your catalogue</h1>
          <p className="mt-2 text-[15px] text-muted">
            Drop in the price file you already have. {ai ? "Excel, CSV or PDF, however it's laid out." : "Excel or CSV."} Every product, size, code and trade price
            comes out ready to match against contractors&apos; invoices.
          </p>

          <label className="mt-6 block">
            <span className="mb-1.5 block text-[12px] font-medium text-faint">Your business name</span>
            <input className={FIELD} value={storeName} onChange={(e) => typeName(e.target.value)} placeholder="e.g. Northside Supplies" />
          </label>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) start(() => readFile(f), nameFromFile(f.name));
            }}
            className={`mt-4 flex flex-col items-center rounded-lg border border-dashed px-6 py-10 text-center transition-colors ${
              dragging ? "border-ink/50 bg-canvas" : "border-line"
            }`}
          >
            <Upload className="h-6 w-6 text-muted" />
            <p className="mt-3 text-[15px] font-medium">Drop your price list here</p>
            <p className="mt-1 text-[13px] text-faint">{ai ? ".xlsx, .csv or .pdf" : ".xlsx or .csv"}</p>
            <button type="button" onClick={() => fileInput.current?.click()} className={`${BUTTON.primary} mt-4`}>
              Choose a file
            </button>
            <input
              ref={fileInput}
              type="file"
              accept={ai ? ".xlsx,.xlsm,.csv,.tsv,.txt,.pdf" : ".xlsx,.xlsm,.csv,.tsv,.txt"}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) start(() => readFile(f), nameFromFile(f.name));
              }}
            />
          </div>

          {error ? (
            <p className="mt-4 flex items-start gap-2 rounded-md bg-canvas px-3 py-2.5 text-[13.5px] text-bad">
              <Warning className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13.5px]">
            {ai ? (
              <button type="button" onClick={() => setPasting((v) => !v)} className={BUTTON.quiet}>
                <FileText className="h-3.5 w-3.5" /> Paste it instead
              </button>
            ) : null}
            <span className="text-faint">No list to hand? Try a sample:</span>
            {SAMPLES.map((s) => (
              <button key={s.id} type="button" onClick={() => runSample(s)} className={BUTTON.quiet}>
                {s.label}
              </button>
            ))}
          </div>

          {pasting ? (
            <div className="mt-3">
              <textarea
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
                rows={8}
                placeholder="Paste rows from a spreadsheet, or a price list copied from a PDF or email"
                className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-[13.5px] outline-none focus:border-ink/40 focus:bg-paper"
              />
              <button type="button" disabled={!paste.trim()} onClick={() => start(async () => readText(paste), "")} className={`${BUTTON.primary} mt-2`}>
                Build the catalogue
              </button>
            </div>
          ) : null}

          {!ai ? (
            <p className="mt-8 text-[12.5px] text-faint">
              PDFs and messy lists need the AI, which switches on when this site has an Anthropic API key (ANTHROPIC_API_KEY).
            </p>
          ) : null}
        </div>
      )}
    </div>
  );

  async function split(job: Job): Promise<Job[] | null> {
    if (job.kind === "rows") {
      if (job.rows.length <= 3) return null;
      const [head, ...body] = job.rows;
      const mid = Math.ceil(body.length / 2);
      return [
        { ...job, rows: [head, ...body.slice(0, mid)], where: `${job.where} (first half)`, tries: 0 },
        { ...job, rows: [head, ...body.slice(mid)], where: `${job.where} (second half)`, tries: 0 },
      ];
    }
    if (job.kind === "pdf") {
      if (job.part.from === job.part.to) return null;
      const halves = await splitPdfPart(job.part);
      return halves.map((part) => ({ kind: "pdf" as const, part, where: `Pages ${part.from}–${part.to}.`, tries: 0 }));
    }
    const lines = job.text.split("\n");
    if (lines.length <= 4) return null;
    const mid = Math.ceil(lines.length / 2);
    return [
      { ...job, text: lines.slice(0, mid).join("\n"), tries: 0 },
      { ...job, text: lines.slice(mid).join("\n"), tries: 0 },
    ];
  }
}

function Result({
  stage,
  storeName,
  setStoreName,
  onEdit,
  onRestart,
}: {
  stage: Extract<Stage, { name: "done" }>;
  storeName: string;
  setStoreName: (s: string) => void;
  onEdit: (c: Catalogue) => void;
  onRestart: () => void;
}) {
  const { catalogue, notes, usedAi } = stage;
  const [tab, setTab] = useState<"preview" | "products">("preview");
  const router = useRouter();
  // Hand the catalogue to the live demo (a very big one is cut to its first 3,000 products,
  // which is plenty for a demo invoice and keeps the request under the API's limit).
  const runInvoice = (c: Catalogue, name: string) => {
    const handoff: Handoff = { name, catalogue: { ...c, products: c.products.slice(0, 3000) } };
    try {
      sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(handoff));
    } catch {
      /* storage full or blocked: the demo falls back to a sample */
    }
    router.push("/demo?wholesaler=yours");
  };
  const variants = catalogue.products.reduce((n, p) => n + p.variants.length, 0);
  const unpriced = catalogue.products.reduce((n, p) => n + p.variants.filter((v) => v.price === null).length, 0);
  const cats = useMemo(() => new Set(catalogue.products.map((p) => p.category)).size, [catalogue]);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <button type="button" onClick={onRestart} className={`${BUTTON.quiet} -ml-2.5`}>
            <ArrowLeft className="h-3.5 w-3.5" /> Start again
          </button>
          <h1 className="mt-2 text-[22px] font-semibold tracking-tight">
            <Check className="mr-1.5 inline h-5 w-5 text-good" />
            {catalogue.products.length.toLocaleString("en-GB")} products in {cats} {cats === 1 ? "category" : "categories"}
          </h1>
          <p className="mt-1 text-[13.5px] text-muted">
            {variants.toLocaleString("en-GB")} sizes and prices
            {unpriced ? ` · ${unpriced.toLocaleString("en-GB")} without a price` : ""}
            {usedAi ? (
              <>
                {" · "}
                <Sparkle className="inline h-3.5 w-3.5" /> read by AI
              </>
            ) : (
              " · read from your column headings"
            )}
          </p>
          {notes.map((n) => (
            <p key={n} className="mt-2 flex items-start gap-1.5 text-[13px] text-warn">
              <Warning className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {n}
            </p>
          ))}
        </div>
        <div className="flex items-center gap-1">
          {(["preview", "products"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`h-8 rounded-md px-3 text-[13px] font-medium transition-colors ${tab === t ? "bg-ink/5 text-ink" : "text-muted hover:bg-ink/5 hover:text-ink"}`}
            >
              {t === "preview" ? "Preview" : "All products"}
            </button>
          ))}
        </div>
      </div>

      {tab === "preview" ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="mx-auto h-[720px] w-full max-w-[420px] overflow-y-auto rounded-[28px] border-[6px] border-ink bg-paper shadow-sm">
            <CatalogueBrowser catalogue={catalogue} storeName={storeName} />
          </div>
          <div className="space-y-5 lg:pt-2">
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-medium text-faint">Your business name</span>
              <input className={FIELD} value={storeName} onChange={(e) => setStoreName(e.target.value)} />
            </label>
            <div className="text-[13.5px] leading-relaxed text-muted">
              <p className="font-medium text-ink">Check it reads right.</p>
              <p className="mt-1">Open a category, pick a product, choose its size or colour.</p>
              <p className="mt-3">Something wrong? Remove it under All products, or fix the list and drop it in again.</p>
            </div>
            <div className="rounded-lg bg-canvas px-4 py-3.5 text-[13.5px]">
              <p className="font-medium">Next: run a paid invoice through it</p>
              <p className="mt-1 text-muted">A contractor&apos;s invoice made from your products is paid, and you see the order your branch receives.</p>
              <button type="button" onClick={() => runInvoice(catalogue, storeName)} className={`${BUTTON.primary} mt-3`}>
                Run a paid invoice
              </button>
            </div>
          </div>
        </div>
      ) : (
        <ProductList catalogue={catalogue} onEdit={onEdit} />
      )}
    </div>
  );
}

function ProductList({ catalogue, onEdit }: { catalogue: Catalogue; onEdit: (c: Catalogue) => void }) {
  const counts = categoryCounts(catalogue);
  const cats = [...new Set(counts.map((c) => c.category))];
  const remove = (id: string) => onEdit({ ...catalogue, products: catalogue.products.filter((p) => p.id !== id) });
  return (
    <div className="mt-6 space-y-8">
      {cats.map((cat) => {
        const products = catalogue.products.filter((p) => p.category === cat);
        return (
          <section key={cat}>
            <h2 className="text-[15px] font-semibold">
              {cat} <span className="font-normal text-faint">· {products.length}</span>
            </h2>
            <ul className="mt-2">
              {products.map((p) => (
                <li key={p.id} className="group flex items-center gap-3 rounded-md px-2 py-2 hover:bg-ink/5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px]">
                      {p.name}
                      {p.brand ? <span className="text-faint"> · {p.brand}</span> : null}
                    </p>
                    <p className="truncate text-[12.5px] text-faint">
                      {[
                        p.subcategory,
                        p.options.map((o) => `${o.name} ×${o.values.length}`).join(", "),
                        p.variants.length > 1 ? `${p.variants.length} variants` : p.variants[0].sku,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <span className="shrink-0 text-[13px] tabular-nums text-muted">{priceLabel(p, catalogue.currency) || "No price"}</span>
                  <button
                    type="button"
                    onClick={() => remove(p.id)}
                    aria-label={`Remove ${p.name}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-faint opacity-60 transition-colors hover:bg-ink/5 hover:text-bad group-hover:opacity-100"
                  >
                    <Trash className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function mostCommon(list: string[]): string | null {
  const counts = new Map<string, number>();
  for (const c of list) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function nameFromFile(file: string): string {
  return file
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b(price ?list|pricelist|catalogue|catalog|prices|20\d\d)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}
