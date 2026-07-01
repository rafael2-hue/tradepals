"use client";

import { useMemo, useState, useTransition } from "react";
import { Mic, Square, Sparkles, Plus, Trash2, Loader2, Download, FlaskConical, ChevronLeft, Check } from "@/lib/icons";
import { useMicRecorder, type AudioCapture } from "@/lib/useMicRecorder";
import { createClient } from "@/lib/supabase/client";
import { addDocument } from "@/app/dashboard/documents/actions";
import { generateTestRows } from "@/app/dashboard/tools/tests/actions";
import { TEST_TYPES, getTestType, type TestType } from "@/lib/tests-types";

const FIELD =
  "h-[40px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const LABEL = "text-[12px] text-faint";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * Tests tool (WEB-83): pick a test type → fill the results table (manually or by
 * voice/AI) → export a real .xlsx, or save it into the Document Folder. Reuses the
 * Gemini voice pipeline + the documents storage.
 */
export default function TestsTool({ userId, engineer, today }: { userId: string; engineer: string; today: string }) {
  const [typeId, setTypeId] = useState<string | null>(null);
  const type = typeId ? getTestType(typeId) : undefined;

  if (!type) return <TypePicker onPick={setTypeId} />;
  return <Editor key={type.id} type={type} userId={userId} engineer={engineer} today={today} onBack={() => setTypeId(null)} />;
}

function TypePicker({ onPick }: { onPick: (id: string) => void }) {
  return (
    <div>
      <p className="mb-4 text-[13px] text-muted">Pick a test type to fill in.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TEST_TYPES.map((t) => (
          <button
            key={t.id}
            onClick={() => onPick(t.id)}
            className="rounded-[18px] border border-line bg-paper p-5 text-left transition-colors hover:border-ink/20"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-canvas text-ink">
              <FlaskConical className="h-5 w-5" />
            </div>
            <p className="mt-3 text-[13px] font-semibold text-ink">{t.name}</p>
            <p className="mt-1 text-[13px] text-muted">{t.desc}</p>
          </button>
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
  onBack,
}: {
  type: TestType;
  userId: string;
  engineer: string;
  today: string;
  onBack: () => void;
}) {
  const mic = useMicRecorder();
  const [meta, setMeta] = useState({ site: "", date: today, engineer, customer: "" });
  const [rows, setRows] = useState<string[][]>([type.columns.map(() => "")]);
  const [description, setDescription] = useState("");
  const [generating, setGenerating] = useState(false);
  const [busy, startBusy] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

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

  async function generate(audio?: AudioCapture) {
    setError(null);
    setGenerating(true);
    const res = await generateTestRows({
      testName: type.name,
      columns: type.columns,
      description,
      audioBase64: audio?.base64,
      audioMime: audio?.mime,
    });
    setGenerating(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (res.rows.length) {
      // Replace empty starter rows, else append.
      setRows((prev) => {
        const existing = prev.filter((row) => row.some((c) => c.trim()));
        return [...existing, ...res.rows];
      });
    }
  }

  async function micToggle() {
    if (mic.recording) {
      const audio = await mic.stop();
      if (audio) await generate(audio);
      else setError("No audio captured — try again or type it.");
    } else {
      setError(null);
      mic.start();
    }
  }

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
    setError(null);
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
        setError(e instanceof Error ? e.message : "Export failed.");
      }
    });
  }

  function saveToDocuments() {
    setError(null);
    setSaved(false);
    startBusy(async () => {
      try {
        const buf = await buildBuffer();
        const blob = new Blob([buf], { type: XLSX_MIME });
        const supabase = createClient();
        const path = `${userId}/tests/${type.id}-${Date.now()}.xlsx`;
        const { error: upErr } = await supabase.storage.from("documents").upload(path, blob, { upsert: true });
        if (upErr) {
          setError("Couldn't save to Documents.");
          return;
        }
        const res = await addDocument({ name: filename, path, size: blob.size, mime: XLSX_MIME });
        if (res.error) {
          setError(res.error);
          return;
        }
        setSaved(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Save failed.");
      }
    });
  }

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> All test types
      </button>

      <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
        <h2 className="text-[14px] font-medium text-ink">{type.name}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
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

      <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
        <h3 className="text-[13px] font-medium text-ink-700">Fill by voice or AI</h3>
        <p className="mt-0.5 text-[13px] text-faint">Dictate or type the results — AI fills the rows, then edit below.</p>
        <textarea
          className={`${FIELD} mt-3 h-auto py-2.5`}
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder='e.g. "Main entrance fire exit operational, signage clear, emergency light working. Rear exit blocked by stock."'
        />
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => generate()}
            disabled={generating || mic.recording}
            className="inline-flex h-[40px] items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Autofill with AI
          </button>
          {mic.supported ? (
            <button
              onClick={micToggle}
              disabled={generating}
              className={`inline-flex h-[40px] items-center gap-2 rounded-full px-4 text-[13px] font-medium disabled:opacity-60 ${
                mic.recording ? "border border-red-300 bg-red-50 text-red-700" : "bg-paper text-ink shadow-button hover:bg-canvas"
              }`}
            >
              {mic.recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {mic.recording ? "Stop & autofill" : "Record voice"}
            </button>
          ) : null}
          {generating ? <span className="text-[13px] text-faint">Thinking…</span> : null}
        </div>
        {mic.error ? <p className="mt-2 text-[13px] text-red-600">{mic.error}</p> : null}
      </section>

      <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="text-[12px] text-faint">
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
                      <input
                        value={cell}
                        onChange={(e) => setCell(r, c, e.target.value)}
                        className="h-[34px] w-full min-w-[120px] rounded-md border border-line bg-canvas px-2 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper"
                      />
                    </td>
                  ))}
                  <td className="px-1 py-1">
                    <button
                      onClick={() => removeRow(r)}
                      className="rounded-md p-1.5 text-faint opacity-0 transition hover:bg-canvas hover:text-red-600 group-hover:opacity-100"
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

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={exportXlsx}
          disabled={busy}
          className="flex h-[44px] items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Export Excel
        </button>
        <button
          onClick={saveToDocuments}
          disabled={busy}
          className="flex h-[44px] items-center gap-2 rounded-full bg-paper px-5 text-[13px] font-medium text-ink shadow-button hover:bg-canvas disabled:opacity-50"
        >
          Save to Documents
        </button>
        {saved ? (
          <span className="inline-flex items-center gap-1 text-[13px] text-green-600">
            <Check className="h-4 w-4" /> Saved to Documents
          </span>
        ) : null}
        {error ? <span className="text-[13px] text-red-600">{error}</span> : null}
      </div>
    </div>
  );
}
