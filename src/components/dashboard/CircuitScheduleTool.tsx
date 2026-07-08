"use client";

import { useMemo, useState, useTransition } from "react";
import { Mic, Square, Sparkles, Plus, Trash2, Loader2, Download, Check } from "@/lib/icons";
import { useMicRecorder, type AudioCapture } from "@/lib/useMicRecorder";
import { createClient } from "@/lib/supabase/client";
import { addDocument } from "@/app/dashboard/documents/actions";
import { generateCircuits } from "@/app/dashboard/tools/circuit-schedule/actions";
import type { CertCircuitInput } from "@/lib/certificates-types";

/**
 * Consumer-unit / Distribution-board circuit schedule (WEB-344) — the printable
 * door-legend chart. Header (board reference · phases · main switch) + a repeating
 * circuit table reusing the certificate `CertCircuitInput` field shape. Fill by
 * voice/AI (Gemini), print to PDF (like RAMS), or save an .xlsx into Documents
 * (like the Tests tool). Self-contained — no persistence table.
 */
const FIELD =
  "h-[38px] w-full rounded-lg border border-line bg-canvas px-2.5 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const LABEL = "text-[12px] text-faint";
const CELL =
  "h-[34px] w-full min-w-[90px] rounded-md border border-line bg-canvas px-2 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const COLUMNS = ["Way", "Circuit designation", "Wiring", "Ref", "Protective device", "Rating (A)", "Live (mm²)", "CPC (mm²)", "RCD", "RCD (mA)"];

function emptyCircuit(n: number): CertCircuitInput {
  return {
    circuitNumber: n,
    circuitDesignation: "",
    typeOfWiring: "",
    referenceMethod: "",
    overcurrentDevice: "",
    overcurrentRating: undefined,
    conductorSizeLive: "",
    conductorSizeCpc: "",
    rcdPresent: false,
    rcdRating: undefined,
    polarity: false,
    observations: "",
  };
}

export default function CircuitScheduleTool({
  userId,
  business,
  preparedBy,
  today,
}: {
  userId: string;
  business: string;
  preparedBy: string;
  today: string;
}) {
  const mic = useMicRecorder();
  const [board, setBoard] = useState("");
  const [location, setLocation] = useState("");
  const [phases, setPhases] = useState("Single-phase");
  const [mainSwitch, setMainSwitch] = useState("");
  const [installer, setInstaller] = useState(preparedBy || business);
  const [date, setDate] = useState(today);
  const [rows, setRows] = useState<CertCircuitInput[]>([emptyCircuit(1), emptyCircuit(2), emptyCircuit(3)]);

  const [description, setDescription] = useState("");
  const [generating, setGenerating] = useState(false);
  const [busy, startBusy] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const filename = useMemo(
    () => `Circuit schedule${board ? ` ${board}` : ""}${date ? ` ${date}` : ""}.xlsx`.replace(/[\\/:*?"<>|]/g, "-"),
    [board, date],
  );

  const setCell = (i: number, patch: Partial<CertCircuitInput>) =>
    setRows((arr) => arr.map((r, x) => (x === i ? { ...r, ...patch } : r)));
  const addRow = () => setRows((arr) => [...arr, emptyCircuit(arr.length + 1)]);
  const removeRow = (i: number) => setRows((arr) => (arr.length > 1 ? arr.filter((_, x) => x !== i) : arr));

  async function generate(audio?: AudioCapture) {
    setError(null);
    setGenerating(true);
    const res = await generateCircuits({ description, audioBase64: audio?.base64, audioMime: audio?.mime });
    setGenerating(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (res.circuits.length) {
      setRows((prev) => {
        const existing = prev.filter((r) => r.circuitDesignation.trim() || r.overcurrentDevice.trim());
        const start = existing.length;
        const incoming = res.circuits.map((c, i) => ({ ...c, circuitNumber: c.circuitNumber ?? start + i + 1 }));
        return [...existing, ...incoming];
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
    const ws = wb.addWorksheet("Circuit schedule");
    ws.addRow(["Distribution board circuit schedule"]);
    ws.getRow(1).font = { bold: true, size: 14 };
    ws.addRow([`Board: ${board}`, `Location: ${location}`, `Supply: ${phases}`, `Main switch: ${mainSwitch}`]);
    ws.addRow([`Installer: ${installer}`, `Date: ${date}`]);
    ws.addRow([]);
    const header = ws.addRow(COLUMNS);
    header.font = { bold: true };
    rows.forEach((r) =>
      ws.addRow([
        r.circuitNumber ?? "",
        r.circuitDesignation,
        r.typeOfWiring,
        r.referenceMethod,
        r.overcurrentDevice,
        r.overcurrentRating ?? "",
        r.conductorSizeLive,
        r.conductorSizeCpc,
        r.rcdPresent ? "Yes" : "No",
        r.rcdRating ?? "",
      ]),
    );
    ws.columns.forEach((col) => {
      col.width = 18;
    });
    return wb.xlsx.writeBuffer() as Promise<ArrayBuffer>;
  }

  function saveToDocuments() {
    setError(null);
    setSaved(false);
    startBusy(async () => {
      try {
        const buf = await buildBuffer();
        const blob = new Blob([buf], { type: XLSX_MIME });
        const supabase = createClient();
        const path = `${userId}/circuit-schedules/schedule-${Date.now()}.xlsx`;
        const { error: upErr } = await supabase.storage.from("documents").upload(path, blob, { upsert: true });
        if (upErr) {
          setError("Couldn't save to Documents.");
          return;
        }
        const res = await addDocument({ name: filename, path, size: blob.size, mime: XLSX_MIME, kind: "document" });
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
    <div>
      {/* ---- editor (hidden when printing) ------------------------------- */}
      <div className="space-y-5 print:hidden">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-muted">Fill the board legend by voice or by hand, then print it or save it to Documents.</p>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-[40px] shrink-0 items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-paper hover:bg-ink-700"
          >
            <Download className="h-4 w-4" /> Save as PDF
          </button>
        </div>

        <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
          <h2 className="text-[14px] font-medium text-ink">Board details</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1"><span className={LABEL}>Board reference</span><input className={FIELD} value={board} onChange={(e) => setBoard(e.target.value)} placeholder="e.g. DB1" /></label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Location</span><input className={FIELD} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Hallway cupboard" /></label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Supply</span>
              <select className={FIELD} value={phases} onChange={(e) => setPhases(e.target.value)}>
                <option>Single-phase</option>
                <option>Three-phase</option>
              </select>
            </label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Main switch rating</span><input className={FIELD} value={mainSwitch} onChange={(e) => setMainSwitch(e.target.value)} placeholder="e.g. 100A" /></label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Installer</span><input className={FIELD} value={installer} onChange={(e) => setInstaller(e.target.value)} /></label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Date</span><input type="date" className={FIELD} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
          <h3 className="text-[13px] font-medium text-ink-700">Fill by voice or AI</h3>
          <p className="mt-0.5 text-[13px] text-faint">Talk through the board way by way — AI fills the table, then edit below.</p>
          <textarea
            className={`${FIELD} mt-3 h-auto py-2.5`}
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='e.g. "Way one, 32 amp type B RCBO, ground floor sockets, 2.5 twin and earth. Way two, 6 amp, upstairs lights, 1.0mm."'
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
                  {COLUMNS.map((c) => (
                    <th key={c} className="px-2 py-2 font-medium">{c}</th>
                  ))}
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="group align-top">
                    <td className="px-1 py-1"><input className={`${CELL} min-w-[56px]`} value={r.circuitNumber ?? ""} onChange={(e) => setCell(i, { circuitNumber: e.target.value === "" ? undefined : Number(e.target.value) || undefined })} /></td>
                    <td className="px-1 py-1"><input className={`${CELL} min-w-[160px]`} value={r.circuitDesignation} onChange={(e) => setCell(i, { circuitDesignation: e.target.value })} /></td>
                    <td className="px-1 py-1"><input className={CELL} value={r.typeOfWiring} onChange={(e) => setCell(i, { typeOfWiring: e.target.value })} /></td>
                    <td className="px-1 py-1"><input className={`${CELL} min-w-[56px]`} value={r.referenceMethod} onChange={(e) => setCell(i, { referenceMethod: e.target.value })} /></td>
                    <td className="px-1 py-1"><input className={`${CELL} min-w-[150px]`} value={r.overcurrentDevice} onChange={(e) => setCell(i, { overcurrentDevice: e.target.value })} /></td>
                    <td className="px-1 py-1"><input className={`${CELL} min-w-[72px]`} value={r.overcurrentRating ?? ""} onChange={(e) => setCell(i, { overcurrentRating: e.target.value === "" ? undefined : Number(e.target.value) || undefined })} /></td>
                    <td className="px-1 py-1"><input className={`${CELL} min-w-[72px]`} value={r.conductorSizeLive} onChange={(e) => setCell(i, { conductorSizeLive: e.target.value })} /></td>
                    <td className="px-1 py-1"><input className={`${CELL} min-w-[72px]`} value={r.conductorSizeCpc} onChange={(e) => setCell(i, { conductorSizeCpc: e.target.value })} /></td>
                    <td className="px-1 py-1 text-center">
                      <input type="checkbox" className="h-4 w-4 accent-ink" checked={r.rcdPresent} onChange={(e) => setCell(i, { rcdPresent: e.target.checked })} />
                    </td>
                    <td className="px-1 py-1"><input className={`${CELL} min-w-[64px]`} value={r.rcdRating ?? ""} onChange={(e) => setCell(i, { rcdRating: e.target.value === "" ? undefined : Number(e.target.value) || undefined })} /></td>
                    <td className="px-1 py-1">
                      <button onClick={() => removeRow(i)} className="rounded-md p-1.5 text-faint opacity-0 transition hover:bg-canvas hover:text-red-600 group-hover:opacity-100" aria-label="Remove circuit">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button onClick={addRow} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
            <Plus className="h-3.5 w-3.5" /> Add circuit
          </button>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={saveToDocuments}
            disabled={busy}
            className="flex h-[44px] items-center gap-2 rounded-full bg-paper px-5 text-[13px] font-medium text-ink shadow-button hover:bg-canvas disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save to Documents
          </button>
          {saved ? (
            <span className="inline-flex items-center gap-1 text-[13px] text-green-600">
              <Check className="h-4 w-4" /> Saved to Documents
            </span>
          ) : null}
          {error ? <span className="text-[13px] text-red-600">{error}</span> : null}
        </div>
      </div>

      {/* ---- printable document (only this prints) ----------------------- */}
      <div className="print-doc hidden print:block text-[11px] text-black">
        <div className="mb-3 border-b border-black/30 pb-2">
          <p className="text-[16px] font-bold">{business || "Distribution board circuit schedule"}</p>
          <p className="text-[13px] font-semibold">Distribution board — schedule of circuit details</p>
        </div>
        <table className="mb-4 w-full border-collapse text-[11px]">
          <tbody>
            <PrintRow k="Board reference" v={board} k2="Location" v2={location} />
            <PrintRow k="Supply" v={phases} k2="Main switch" v2={mainSwitch} />
            <PrintRow k="Installer" v={installer} k2="Date" v2={date} />
          </tbody>
        </table>

        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr className="bg-black/5 text-left">
              {COLUMNS.map((c) => (
                <Th key={c}>{c}</Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.filter((r) => r.circuitDesignation.trim() || r.overcurrentDevice.trim()).map((r, i) => (
              <tr key={i} className="align-top">
                <Td>{r.circuitNumber ?? i + 1}</Td>
                <Td>{r.circuitDesignation}</Td>
                <Td>{r.typeOfWiring}</Td>
                <Td>{r.referenceMethod}</Td>
                <Td>{r.overcurrentDevice}</Td>
                <Td>{r.overcurrentRating ?? ""}</Td>
                <Td>{r.conductorSizeLive}</Td>
                <Td>{r.conductorSizeCpc}</Td>
                <Td>{r.rcdPresent ? "Yes" : "—"}</Td>
                <Td>{r.rcdRating ?? ""}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PrintRow({ k, v, k2, v2 }: { k: string; v: string; k2: string; v2: string }) {
  return (
    <tr className="align-top">
      <td className="w-[16%] border border-black/30 bg-black/5 px-2 py-1 font-semibold">{k}</td>
      <td className="w-[34%] border border-black/30 px-2 py-1">{v || "—"}</td>
      <td className="w-[16%] border border-black/30 bg-black/5 px-2 py-1 font-semibold">{k2}</td>
      <td className="w-[34%] border border-black/30 px-2 py-1">{v2 || "—"}</td>
    </tr>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="border border-black/30 px-1.5 py-1 font-semibold">{children}</th>;
}
function Td({ children }: { children: React.ReactNode }) {
  return <td className="border border-black/30 px-1.5 py-1">{children}</td>;
}
