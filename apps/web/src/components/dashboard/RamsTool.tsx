"use client";

import { useState } from "react";
import { Plus, Trash2, Download } from "@/lib/icons";
import {
  DEFAULT_HAZARDS,
  DEFAULT_METHOD,
  DEFAULT_PPE,
  riskScore,
  riskBand,
  type RiskRow,
} from "@/lib/rams";
import { generateRams } from "@/app/dashboard/tools/rams/actions";
import Page from "./Page";
import { ToolAssistButtons, useRegisterToolAssist, type ToolAssistInput, type ToolAssistResult } from "./ToolAssist";

// Header action pill (rule #16 · #13) — the tool's primary action sits in the
// PageHeader cluster next to the voice/AI buttons. Primary (non-money) = onyx.
const HBTN_PRIMARY =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-[12px] font-medium text-white hover:bg-primary-hover disabled:opacity-50";

/**
 * RAMS tool (WEB-300 · header voice/AI WEB-371 · canvas WEB-380) — fill a standard
 * electrical Risk Assessment + Method Statement (manually, or tailored to the works by
 * voice/AI) and print it to PDF. The Record voice / Autofill with AI cluster lives in
 * the shared PageHeader (WEB-369 ToolAssist); no camera (a RAMS is authored from the
 * job description, not a physical artifact). Content sits directly on the canvas (#17).
 */
const FIELD =
  "h-[38px] w-full rounded-lg border border-line bg-canvas px-2.5 text-[13px] text-ink outline-none focus:border-ink/40";
const AREA =
  "w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none focus:border-ink/40 resize-y";

const LS_OPTIONS = [1, 2, 3, 4, 5];
const bandText = { low: "text-emerald-600", med: "text-amber-600", high: "text-red-600" } as const;

export default function RamsTool({ business, preparedBy, today }: { business: string; preparedBy: string; today: string }) {
  const [site, setSite] = useState("");
  const [client, setClient] = useState("");
  const [by, setBy] = useState(preparedBy || business);
  const [date, setDate] = useState(today);
  const [ref, setRef] = useState("");
  const [description, setDescription] = useState("");
  const [hazards, setHazards] = useState<RiskRow[]>(DEFAULT_HAZARDS);
  const [method, setMethod] = useState<string[]>(DEFAULT_METHOD);
  const [ppe, setPpe] = useState<string[]>(DEFAULT_PPE);
  const [emergency, setEmergency] = useState(
    "Make the area safe and raise the alarm. Call 999 if required. Nearest A&E / first-aider to be confirmed on site. Report all incidents to the site manager and record in the accident book.",
  );

  const setHaz = (i: number, patch: Partial<RiskRow>) =>
    setHazards((arr) => arr.map((h, x) => (x === i ? { ...h, ...patch } : h)));
  const togglePpe = (item: string) =>
    setPpe((arr) => (arr.includes(item) ? arr.filter((p) => p !== item) : [...arr, item]));

  // WEB-371 — the header's Record voice / Autofill with AI cluster tailors the RAMS to
  // the works (spoken or from the "Description of works" field). No camera (no artifact).
  const autofill = async (input: ToolAssistInput): Promise<ToolAssistResult> => {
    const res = await generateRams({ description, audioBase64: input.audioBase64, audioMime: input.audioMime });
    if (res.ok) {
      const g = res.fields;
      if (g.hazards.length) setHazards(g.hazards);
      if (g.method.length) setMethod(g.method);
      if (g.ppe.length) setPpe(g.ppe);
      if (g.emergency) setEmergency(g.emergency);
      if (g.description && !description.trim()) setDescription(g.description);
    }
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  };
  useRegisterToolAssist(autofill, { camera: false });

  const headerActions = (
    <div className="flex items-center gap-2">
      <ToolAssistButtons />
      <button type="button" onClick={() => window.print()} title="Save as PDF" className={HBTN_PRIMARY}>
        <Download className="h-3.5 w-3.5" /> Save as PDF
      </button>
    </div>
  );

  return (
    <>
      {/* ---- editor (hidden when printing) ------------------------------- */}
      <Page
        breadcrumb={[{ label: "Workspace" }, { label: "More tools", href: "/dashboard/tools" }, { label: "RAMS" }]}
        title="RAMS"
        actions={headerActions}
      >
      <div className="space-y-6 print:hidden">
        <p className="text-[13px] text-muted">
          Fill in the pack and tailor the hazards, or set <span className="text-ink">Description of works</span> below and use{" "}
          <span className="text-ink">Record voice</span> / <span className="text-ink">Autofill with AI</span> at the top-right to draft
          it, then edit.
        </p>

        <section>
          <h2 className="text-[13px] font-semibold text-ink">Job details</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Labeled label="Site / address"><input className={FIELD} value={site} onChange={(e) => setSite(e.target.value)} /></Labeled>
            <Labeled label="Client"><input className={FIELD} value={client} onChange={(e) => setClient(e.target.value)} /></Labeled>
            <Labeled label="Prepared by"><input className={FIELD} value={by} onChange={(e) => setBy(e.target.value)} /></Labeled>
            <Labeled label="Date"><input type="date" className={FIELD} value={date} onChange={(e) => setDate(e.target.value)} /></Labeled>
            <Labeled label="Reference"><input className={FIELD} value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. RAMS-001" /></Labeled>
            <Labeled label="Description of works"><input className={FIELD} value={description} onChange={(e) => setDescription(e.target.value)} /></Labeled>
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-ink">Risk assessment</h2>
            <span className="text-[12px] text-faint">Risk = likelihood × severity (1–5 each)</span>
          </div>
          <div className="mt-3 space-y-6">
            {hazards.map((h, i) => {
              const score = riskScore(h.likelihood, h.severity);
              const band = riskBand(score);
              return (
                <div key={i} className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[12px] font-semibold text-muted">Hazard {i + 1}</h3>
                    <button type="button" onClick={() => setHazards((arr) => arr.filter((_, x) => x !== i))} className="shrink-0 rounded-full p-1.5 text-faint hover:bg-ink/5 hover:text-red-600 transition-colors active:bg-ink/10" aria-label="Remove hazard">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <input className={FIELD} value={h.hazard} placeholder="Hazard" onChange={(e) => setHaz(i, { hazard: e.target.value })} />
                  <div className="grid gap-2 sm:grid-cols-4">
                    <Labeled label="Who's at risk"><input className={FIELD} value={h.whoAtRisk} onChange={(e) => setHaz(i, { whoAtRisk: e.target.value })} /></Labeled>
                    <Labeled label="Likelihood">
                      <select className={FIELD} value={h.likelihood} onChange={(e) => setHaz(i, { likelihood: Number(e.target.value) })}>
                        {LS_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </Labeled>
                    <Labeled label="Severity">
                      <select className={FIELD} value={h.severity} onChange={(e) => setHaz(i, { severity: Number(e.target.value) })}>
                        {LS_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </Labeled>
                    <Labeled label="Risk rating">
                      <div className="flex h-[38px] items-center gap-1.5 text-[13px]">
                        <span className="font-medium text-ink">{score}</span>
                        <span className={`font-medium ${bandText[band.tone]}`}>{band.label}</span>
                      </div>
                    </Labeled>
                  </div>
                  <Labeled label="Control measures">
                    <textarea rows={2} className={AREA} value={h.controls} onChange={(e) => setHaz(i, { controls: e.target.value })} />
                  </Labeled>
                </div>
              );
            })}
          </div>
          <button type="button" onClick={() => setHazards((arr) => [...arr, { hazard: "", whoAtRisk: "", likelihood: 3, severity: 3, controls: "" }])} className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
            <Plus className="h-3.5 w-3.5" /> Add hazard
          </button>
        </section>

        <section>
          <h2 className="text-[13px] font-semibold text-ink">Method statement</h2>
          <div className="mt-3 space-y-2">
            {method.map((step, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="mt-2 w-5 shrink-0 text-right text-[13px] text-faint">{i + 1}.</span>
                <textarea rows={2} className={AREA} value={step} onChange={(e) => setMethod((arr) => arr.map((s, x) => (x === i ? e.target.value : s)))} />
                <button type="button" onClick={() => setMethod((arr) => arr.filter((_, x) => x !== i))} className="mt-1 shrink-0 rounded-full p-2 text-faint hover:bg-ink/5 hover:text-red-600 transition-colors active:bg-ink/10" aria-label="Remove step">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setMethod((arr) => [...arr, ""])} className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
            <Plus className="h-3.5 w-3.5" /> Add step
          </button>
        </section>

        <section>
          <h2 className="text-[13px] font-semibold text-ink">PPE required</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {DEFAULT_PPE.map((item) => {
              const on = ppe.includes(item);
              return (
                <button key={item} type="button" onClick={() => togglePpe(item)} className={`rounded-md border px-3 py-1.5 text-[13px] ${on ? "border-ink bg-ink text-paper" : "border-line text-muted hover:bg-canvas"}`}>
                  {item}
                </button>
              );
            })}
          </div>
          <Labeled label="Emergency arrangements" className="mt-4">
            <textarea rows={3} className={AREA} value={emergency} onChange={(e) => setEmergency(e.target.value)} />
          </Labeled>
        </section>
      </div>
      </Page>

      {/* ---- printable document (only this prints) ----------------------- */}
      <div className="print-doc hidden print:block text-[12px] text-black">
        <div className="mb-3 border-b border-black/30 pb-2">
          <p className="text-[16px] font-bold">{business || "Risk Assessment & Method Statement"}</p>
          <p className="text-[13px] font-semibold">Risk Assessment &amp; Method Statement</p>
        </div>
        <table className="mb-4 w-full border-collapse">
          <tbody>
            <PrintRow k="Site / address" v={site} k2="Client" v2={client} />
            <PrintRow k="Prepared by" v={by} k2="Date" v2={date} />
            <PrintRow k="Reference" v={ref} k2="Description" v2={description} />
          </tbody>
        </table>

        <p className="mb-1 text-[13px] font-bold">1. Risk assessment</p>
        <table className="mb-4 w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-black/5 text-left">
              <Th>Hazard</Th><Th>Who's at risk</Th><Th>L</Th><Th>S</Th><Th>Risk</Th><Th>Control measures</Th>
            </tr>
          </thead>
          <tbody>
            {hazards.filter((h) => h.hazard.trim()).map((h, i) => {
              const band = riskBand(riskScore(h.likelihood, h.severity));
              return (
                <tr key={i} className="align-top">
                  <Td>{h.hazard}</Td><Td>{h.whoAtRisk}</Td><Td>{h.likelihood}</Td><Td>{h.severity}</Td>
                  <Td>{riskScore(h.likelihood, h.severity)} {band.label}</Td><Td>{h.controls}</Td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <p className="mb-1 text-[13px] font-bold">2. Method statement</p>
        <ol className="mb-4 ml-5 list-decimal space-y-1">
          {method.filter((s) => s.trim()).map((s, i) => <li key={i}>{s}</li>)}
        </ol>

        <p className="mb-1 text-[13px] font-bold">3. PPE required</p>
        <p className="mb-4">{ppe.join(" · ") || "—"}</p>

        <p className="mb-1 text-[13px] font-bold">4. Emergency arrangements</p>
        <p className="mb-6">{emergency}</p>

        <div className="mt-8 flex gap-12 text-[12px]">
          <div>Signed: __________________________</div>
          <div>Name: {by || "__________________"}</div>
          <div>Date: {date}</div>
        </div>
      </div>
    </>
  );
}

function Labeled({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-[12px] text-faint">{label}</span>
      {children}
    </label>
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
