"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Plus, Trash2, Loader2, Download, FlaskConical } from "@/lib/icons";
import { createClient } from "@/lib/supabase/client";
import { addDocument } from "@/app/dashboard/documents/actions";
import { generateTestRows } from "@/app/dashboard/tools/tests/actions";
import { toast } from "@/lib/toast";
import { TEST_TYPES, getTestType, type TestType } from "@/lib/tests-types";
import Page from "./Page";
import { ToolAssistProvider, ToolAssistButtons, useRegisterToolAssist, type ToolAssistInput, type ToolAssistResult } from "./ToolAssist";

const FIELD =
  "h-[40px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const LABEL = "text-[12px] text-faint";
// Borderless, Linear-style editable cell (CLAUDE.md #7) — the very-light-gray fill
// signals it's editable; focus lifts it to white with a subtle ring.
const CELL =
  "h-[36px] w-full min-w-[120px] rounded-md bg-canvas px-2.5 text-[13px] text-ink outline-none transition-colors focus:bg-paper focus:ring-1 focus:ring-ink/20";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const TOOLS_HREF = "/dashboard/tools";
const TESTS_HREF = "/dashboard/tools/tests";

// Header action pills (rule #16 · #13) — primary (non-money) = onyx; utility = white.
const HBTN_PRIMARY =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 text-[12px] font-medium text-white hover:bg-primary-hover disabled:opacity-50";
const HBTN_UTIL =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50";

/**
 * Tests tool (WEB-83 · redesign WEB-363). Pick a test type → fill the results table
 * (by hand, or by voice → AI) → export a real .xlsx or save it to the Document Folder.
 * The page is composed from the shared <Page> shell so it matches every other tab:
 * breadcrumb trail + an action cluster in the header that holds the two-step voice
 * flow — record the electrician's voice, then Autofill with AI (Gemini reads the
 * labelled columns + the recording and fills the rows).
 */
export default function TestsTool({
  typeId,
  userId,
  engineer,
  today,
}: {
  typeId: string | null;
  userId: string;
  engineer: string;
  today: string;
}) {
  const type = typeId ? getTestType(typeId) : undefined;

  if (!type) {
    return (
      <Page breadcrumb={[{ label: "Workspace" }, { label: "More tools", href: TOOLS_HREF }, { label: "Tests" }]} title="Tests">
        <TypePicker />
      </Page>
    );
  }
  return (
    <ToolAssistProvider>
      <Editor key={type.id} type={type} userId={userId} engineer={engineer} today={today} />
    </ToolAssistProvider>
  );
}

function TypePicker() {
  return (
    <div>
      <p className="mb-4 text-[13px] text-muted">Pick a test type to fill in.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TEST_TYPES.map((t) => (
          <Link
            key={t.id}
            href={`${TESTS_HREF}?type=${t.id}`}
            className="rounded-[18px] border border-line bg-paper p-5 text-left transition-colors hover:border-ink/20"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-canvas text-ink">
              <FlaskConical className="h-5 w-5" />
            </div>
            <p className="mt-3 text-[13px] font-semibold text-ink">{t.name}</p>
            <p className="mt-1 text-[13px] text-muted">{t.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Editor({
  type,
  userId,
  engineer,
  today,
}: {
  type: TestType;
  userId: string;
  engineer: string;
  today: string;
}) {
  const [meta, setMeta] = useState({ site: "", date: today, engineer, customer: "" });
  const [rows, setRows] = useState<string[][]>([type.columns.map(() => "")]);
  const [busy, startBusy] = useTransition();

  const filename = useMemo(
    () => `${type.name}${meta.date ? ` ${meta.date}` : ""}.xlsx`.replace(/[\\/:*?"<>|]/g, "-"),
    [type.name, meta.date],
  );

  function setCell(r: number, c: number, v: string) {
    setRows((prev) => prev.map((row, i) => (i === r ? row.map((cell, j) => (j === c ? v : cell)) : row)));
  }
  function addRow() {
    setRows((prev) => [...prev, type.columns.map(() => "")]);
  }
  function removeRow(r: number) {
    setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== r) : prev));
  }

  // WEB-375 — the shared header cluster (Record voice / Autofill with AI / Scan-photo)
  // fills the results table from a spoken note or a photo of the handwritten test sheet
  // / MFT instrument screen. Existing filled rows are kept; the AI's rows are appended.
  const assistAutofill = async (input: ToolAssistInput): Promise<ToolAssistResult> => {
    const res = await generateTestRows({
      testName: type.name,
      columns: type.columns,
      description: "",
      audioBase64: input.audioBase64,
      audioMime: input.audioMime,
      imageBase64: input.imageBase64,
      imageMime: input.imageMime,
    });
    if (res.ok && res.rows.length) {
      setRows((prev) => {
        const existing = prev.filter((row) => row.some((c) => c.trim()));
        return [...existing, ...res.rows];
      });
    }
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  };
  useRegisterToolAssist(assistAutofill, { camera: true });

  async function buildBuffer(): Promise<ArrayBuffer> {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(type.name.slice(0, 31));
    ws.addRow([type.name]);
    ws.getRow(1).font = { bold: true, size: 14 };
    ws.addRow([`Site: ${meta.site}`, `Date: ${meta.date}`, `Engineer: ${meta.engineer}`, `Customer: ${meta.customer}`]);
    ws.addRow([]);
    const header = ws.addRow(type.columns);
    header.font = { bold: true };
    rows.forEach((r) => ws.addRow(r));
    ws.columns.forEach((col) => {
      col.width = 22;
    });
    return wb.xlsx.writeBuffer() as Promise<ArrayBuffer>;
  }

  async function exportXlsx() {
    startBusy(async () => {
      try {
        const buf = await buildBuffer();
        const url = URL.createObjectURL(new Blob([buf], { type: XLSX_MIME }));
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
        const buf = await buildBuffer();
        const blob = new Blob([buf], { type: XLSX_MIME });
        const supabase = createClient();
        const path = `${userId}/tests/${type.id}-${Date.now()}.xlsx`;
        const { error: upErr } = await supabase.storage.from("documents").upload(path, blob, { upsert: true });
        if (upErr) {
          toast.error("Couldn't save to Documents.");
          return;
        }
        const res = await addDocument({ name: filename, path, size: blob.size, mime: XLSX_MIME });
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

  return (
    <Page
      breadcrumb={[
        { label: "Workspace" },
        { label: "More tools", href: TOOLS_HREF },
        { label: "Tests", href: TESTS_HREF },
        { label: type.name },
      ]}
      title={type.name}
      actions={
        <div className="flex items-center gap-2">
          <ToolAssistButtons />
          <button onClick={exportXlsx} disabled={busy} title="Export Excel" className={HBTN_PRIMARY}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Export Excel
          </button>
          <button onClick={saveToDocuments} disabled={busy} title="Save to Documents" className={HBTN_UTIL}>
            Save
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Details — titled with the test name (WEB-363). */}
        <section>
          <h2 className="mb-3 text-[13px] font-semibold text-ink">{type.name}</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className={LABEL}>Site / address</span>
              <input className={FIELD} value={meta.site} onChange={(e) => setMeta({ ...meta, site: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Date</span>
              <input type="date" className={FIELD} value={meta.date} onChange={(e) => setMeta({ ...meta, date: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Engineer</span>
              <input className={FIELD} value={meta.engineer} onChange={(e) => setMeta({ ...meta, engineer: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-4">
              <span className={LABEL}>Customer / reference</span>
              <input className={FIELD} value={meta.customer} onChange={(e) => setMeta({ ...meta, customer: e.target.value })} />
            </label>
          </div>
        </section>

        {/* Results table — borderless, editable (CLAUDE.md #7). */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-ink">Results</h3>
            <span className="text-[12px] text-faint">
              {rows.length} {rows.length === 1 ? "row" : "rows"}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="text-[11px] text-faint">
                  {type.columns.map((c) => (
                    <th key={c} className="px-2 py-2 font-medium">{c}</th>
                  ))}
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row, r) => (
                  <tr key={r} className="group align-top">
                    {row.map((cell, c) => (
                      <td key={c} className="px-1 py-1">
                        <input value={cell} onChange={(e) => setCell(r, c, e.target.value)} className={CELL} />
                      </td>
                    ))}
                    <td className="px-1 py-1">
                      <button
                        onClick={() => removeRow(r)}
                        className="rounded-full p-1.5 text-faint opacity-0 transition hover:bg-ink/5 hover:text-red-600 group-hover:opacity-100 active:bg-ink/10"
                        aria-label="Remove row"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button onClick={addRow} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
            <Plus className="h-3.5 w-3.5" /> Add row
          </button>
        </section>
      </div>
    </Page>
  );
}
