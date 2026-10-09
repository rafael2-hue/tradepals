"use client";

import { useState, useTransition } from "react";
import { Download, Loader2 } from "@/lib/icons";
import {
  DANGER_CODE_META,
  ISOLATION_OPTIONS,
  emptyEdn,
  type DangerCode,
  type EdnFields,
} from "@/lib/edn";
import { saveEdnToDocuments, generateEdn } from "@/app/dashboard/tools/edn/actions";
import Page from "./Page";
import { ToolAssistButtons, useRegisterToolAssist, type ToolAssistInput, type ToolAssistResult } from "./ToolAssist";
import { toast } from "@/lib/toast";

// Header action pills (rule #16 · #13) — primary (non-money) = onyx; utility = white.
const HBTN_PRIMARY =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-[12px] font-medium text-white hover:bg-primary-hover disabled:opacity-50";
const HBTN_UTIL =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50";

/**
 * Electrical Danger Notification tool (WEB-343 · header voice/AI WEB-371 · canvas
 * WEB-380) — fill the one-page notice (manually or by voice/AI/photo of the defect),
 * print it to PDF, or save a branded PDF into the Document Folder. The Record voice /
 * Autofill with AI / Scan-photo cluster lives in the shared PageHeader (WEB-369
 * ToolAssist); content sits directly on the canvas (#17).
 */
const FIELD =
  "h-[38px] w-full rounded-lg border border-line bg-canvas px-2.5 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const AREA =
  "w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper resize-y";
const LABEL = "text-[12px] text-faint";

const codeChip: Record<DangerCode, string> = {
  C1: "border-red-300 bg-red-50 text-red-700",
  C2: "border-amber-300 bg-amber-50 text-amber-700",
};

export default function EdnTool({ business, contractor, today, now }: { business: string; contractor: string; today: string; now: string }) {
  const [f, setF] = useState<EdnFields>(() => emptyEdn({ contractorName: contractor || business, date: today, time: now }));
  const [description, setDescription] = useState("");
  const [busy, start] = useTransition();

  const set = (patch: Partial<EdnFields>) => {
    setF((prev) => ({ ...prev, ...patch }));
  };

  // WEB-371 — the header's Record voice / Autofill with AI / Scan-photo cluster fills
  // the danger fields from the typed notes, a spoken note, or a photo of the defect.
  const autofill = async (input: ToolAssistInput): Promise<ToolAssistResult> => {
    const res = await generateEdn({
      description,
      audioBase64: input.audioBase64,
      audioMime: input.audioMime,
      imageBase64: input.imageBase64,
      imageMime: input.imageMime,
    });
    if (res.ok) set(res.fields);
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  };
  useRegisterToolAssist(autofill, { camera: true });

  function save() {
    start(async () => {
      const res = await saveEdnToDocuments(f);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Saved to Documents", res.url ? { action: { label: "Download", onClick: () => window.open(res.url!, "_blank") } } : undefined);
    });
  }

  const code = DANGER_CODE_META[f.dangerCode];

  const headerActions = (
    <div className="flex items-center gap-2">
      <ToolAssistButtons />
      <button type="button" onClick={() => window.print()} title="Save as PDF" className={HBTN_PRIMARY}>
        <Download className="h-3.5 w-3.5" /> Save as PDF
      </button>
      <button onClick={save} disabled={busy} title="Save to Documents" className={HBTN_UTIL}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Save
      </button>
    </div>
  );

  return (
    <>
      {/* ---- editor (hidden when printing) ------------------------------- */}
      <Page
        breadcrumb={[{ label: "Workspace" }, { label: "More tools", href: "/dashboard/tools" }, { label: "Danger notification" }]}
        title="Danger notification"
        actions={headerActions}
      >
      <div className="space-y-6 print:hidden">
        <p className="text-[13px] text-muted">
          Issue a formal notice when an installation is left in a dangerous condition — or describe it below and use{" "}
          <span className="text-ink">Record voice</span> / <span className="text-ink">Scan / Photo</span> at the top-right to draft it.
        </p>

        <section>
          <h2 className="text-[13px] font-semibold text-ink">Describe the danger</h2>
          <p className="mt-0.5 text-[13px] text-faint">
            Type it here, then <span className="text-ink">Autofill with AI</span> fills the notice below to review.
          </p>
          <textarea
            className={`${AREA} mt-3`}
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='e.g. "Exposed live tails at the consumer unit in the hallway, no main earth. Made safe, isolated at the main switch. Occupier advised urgent remedial work."'
          />
        </section>

        <section>
          <h2 className="text-[13px] font-semibold text-ink">Classification</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {(Object.keys(DANGER_CODE_META) as DangerCode[]).map((c) => {
              const on = f.dangerCode === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => set({ dangerCode: c })}
                  className={`rounded-md border px-3 py-1.5 text-[13px] font-medium ${on ? codeChip[c] : "border-line text-muted hover:bg-canvas"}`}
                >
                  {DANGER_CODE_META[c].label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[12px] text-faint">{code.meaning}</p>
        </section>

        <section>
          <h2 className="text-[13px] font-semibold text-ink">Notice details</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1"><span className={LABEL}>Reference</span><input className={FIELD} value={f.reference} onChange={(e) => set({ reference: e.target.value })} placeholder="e.g. EDN-001" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1"><span className={LABEL}>Date</span><input type="date" className={FIELD} value={f.date} onChange={(e) => set({ date: e.target.value })} /></label>
              <label className="flex flex-col gap-1"><span className={LABEL}>Time</span><input type="time" className={FIELD} value={f.time} onChange={(e) => set({ time: e.target.value })} /></label>
            </div>
            <label className="flex flex-col gap-1 sm:col-span-2"><span className={LABEL}>Installation address</span><input className={FIELD} value={f.installationAddress} onChange={(e) => set({ installationAddress: e.target.value })} /></label>
            <label className="flex flex-col gap-1 sm:col-span-2"><span className={LABEL}>Location of defect</span><input className={FIELD} value={f.defectLocation} onChange={(e) => set({ defectLocation: e.target.value })} placeholder="e.g. Consumer unit, hallway" /></label>
            <label className="flex flex-col gap-1 sm:col-span-2"><span className={LABEL}>Dangerous condition observed</span><textarea rows={3} className={AREA} value={f.dangerousCondition} onChange={(e) => set({ dangerousCondition: e.target.value })} placeholder="Describe the danger — exposed live parts, no earthing, damaged equipment, etc." /></label>
            <label className="flex flex-col gap-1 sm:col-span-2"><span className={LABEL}>Isolation status</span>
              <select className={FIELD} value={f.isolationStatus} onChange={(e) => set({ isolationStatus: e.target.value })}>
                {ISOLATION_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2"><span className={LABEL}>Advice / action taken</span><textarea rows={3} className={AREA} value={f.adviceActionTaken} onChange={(e) => set({ adviceActionTaken: e.target.value })} /></label>
          </div>
        </section>

        <section>
          <h2 className="text-[13px] font-semibold text-ink">Issued by</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1"><span className={LABEL}>Contractor</span><input className={FIELD} value={f.contractorName} onChange={(e) => set({ contractorName: e.target.value })} /></label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Registration / scheme</span><input className={FIELD} value={f.contractorRegistration} onChange={(e) => set({ contractorRegistration: e.target.value })} placeholder="e.g. NICEIC 000000" /></label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Phone</span><input className={FIELD} value={f.contractorPhone} onChange={(e) => set({ contractorPhone: e.target.value })} /></label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Email</span><input className={FIELD} value={f.contractorEmail} onChange={(e) => set({ contractorEmail: e.target.value })} /></label>
          </div>
        </section>

        <section>
          <h2 className="text-[13px] font-semibold text-ink">Received by</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1"><span className={LABEL}>Name</span><input className={FIELD} value={f.recipientName} onChange={(e) => set({ recipientName: e.target.value })} /></label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Role</span><input className={FIELD} value={f.recipientRole} onChange={(e) => set({ recipientRole: e.target.value })} /></label>
            <label className="flex flex-col gap-1 sm:col-span-2"><span className={LABEL}>Contact</span><input className={FIELD} value={f.recipientContact} onChange={(e) => set({ recipientContact: e.target.value })} /></label>
          </div>
        </section>

      </div>
      </Page>

      {/* ---- printable document (only this prints) ----------------------- */}
      <div className="print-doc hidden print:block text-[12px] text-black">
        <div className="mb-3 border-b border-black/40 pb-2">
          <p className="text-[16px] font-bold">{business || "Electrical Danger Notification"}</p>
          <p className="text-[13px] font-semibold">Electrical Danger Notification</p>
          <p className="text-[11px]">Issued per BS 7671 / IET Guidance Note 3</p>
        </div>

        <div className={`mb-3 border-2 p-2 ${f.dangerCode === "C1" ? "border-black" : "border-black/60"}`}>
          <p className="text-[13px] font-bold">{code.label}</p>
          <p className="text-[11px]">{code.meaning}</p>
        </div>

        <table className="mb-4 w-full border-collapse text-[11px]">
          <tbody>
            <PrintRow k="Reference" v={f.reference} k2="Date / time" v2={[f.date, f.time].filter(Boolean).join(" ")} />
            <PrintRow k="Installation address" v={f.installationAddress} k2="Location of defect" v2={f.defectLocation} />
          </tbody>
        </table>

        <p className="mb-1 text-[12px] font-bold">Dangerous condition observed</p>
        <p className="mb-3 whitespace-pre-wrap">{f.dangerousCondition || "—"}</p>

        <p className="mb-1 text-[12px] font-bold">Isolation status</p>
        <p className="mb-3">{f.isolationStatus || "—"}</p>

        <p className="mb-1 text-[12px] font-bold">Advice / action taken</p>
        <p className="mb-5 whitespace-pre-wrap">{f.adviceActionTaken || "—"}</p>

        <div className="mt-6 flex justify-between gap-8">
          <div className="w-1/2">
            <p className="text-[11px] font-bold">Issued by</p>
            <p className="text-[11px]">{f.contractorName || "—"}</p>
            {f.contractorRegistration ? <p className="text-[11px]">Reg: {f.contractorRegistration}</p> : null}
            {[f.contractorPhone, f.contractorEmail].filter(Boolean).length ? (
              <p className="text-[11px]">{[f.contractorPhone, f.contractorEmail].filter(Boolean).join(" · ")}</p>
            ) : null}
            <p className="mt-6 border-t border-black/50 pt-1 text-[10px]">Signature</p>
          </div>
          <div className="w-1/2">
            <p className="text-[11px] font-bold">Received by</p>
            <p className="text-[11px]">{f.recipientName || "—"}</p>
            {f.recipientRole ? <p className="text-[11px]">{f.recipientRole}</p> : null}
            {f.recipientContact ? <p className="text-[11px]">{f.recipientContact}</p> : null}
            <p className="mt-6 border-t border-black/50 pt-1 text-[10px]">Signature</p>
          </div>
        </div>
      </div>
    </>
  );
}

function PrintRow({ k, v, k2, v2 }: { k: string; v: string; k2: string; v2: string }) {
  return (
    <tr className="align-top">
      <td className="w-[18%] border border-black/30 bg-black/5 px-2 py-1 font-semibold">{k}</td>
      <td className="w-[32%] border border-black/30 px-2 py-1">{v || "—"}</td>
      <td className="w-[18%] border border-black/30 bg-black/5 px-2 py-1 font-semibold">{k2}</td>
      <td className="w-[32%] border border-black/30 px-2 py-1">{v2 || "—"}</td>
    </tr>
  );
}
