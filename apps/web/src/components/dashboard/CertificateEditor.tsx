"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "@/lib/icons";
import { saveCertificate, autofillCertificate } from "@/app/dashboard/certificates/actions";
import { HeaderSlot } from "./HeaderSlot";
import CertHeaderActions, { type AssistResult } from "./CertHeaderActions";
import type { AudioCapture } from "@/lib/useMicRecorder";
import { toast } from "@/lib/toast";
import AmountInput from "./AmountInput";
import CertCustomerLinkCard, { type CertLinkJob } from "./CertCustomerLinkCard";
import {
  OBSERVATION_CODES,
  OBSERVATION_CODE_META,
  type CertEditFields,
  type CertObservationInput,
  type CertCircuitInput,
} from "@/lib/certificates-types";

const FIELD =
  "h-[42px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const LABEL = "text-[12px] text-faint";

// WEB-445 — the full Generic Schedule of Test Results, one column per field the
// PDF (`TestResultsSchedule` in cert-pdf/CertForms.tsx) renders, in the official
// form's order. Entered as a wide horizontally-scrolling grid (founder's pick).
type CircKind = "text" | "num" | "bool";
const CIRCUIT_COLS: { key: keyof CertCircuitInput; label: string; kind: CircKind; w: string }[] = [
  { key: "circuitNumber", label: "No.", kind: "num", w: "w-14" },
  { key: "circuitDesignation", label: "Description", kind: "text", w: "w-44" },
  { key: "overcurrentDevice", label: "OCPD BS(EN)", kind: "text", w: "w-28" },
  { key: "ocpdType", label: "Type", kind: "text", w: "w-16" },
  { key: "overcurrentRating", label: "Rating (A)", kind: "num", w: "w-20" },
  { key: "breakingCapacity", label: "kA", kind: "num", w: "w-16" },
  { key: "rcdPresent", label: "RCD?", kind: "bool", w: "w-14" },
  { key: "rcdRating", label: "RCD IΔn (mA)", kind: "num", w: "w-24" },
  { key: "maxZsPermitted", label: "Max Zs (Ω)", kind: "num", w: "w-24" },
  { key: "referenceMethod", label: "Ref. method", kind: "text", w: "w-24" },
  { key: "conductorSizeLive", label: "Live (mm²)", kind: "text", w: "w-20" },
  { key: "conductorSizeCpc", label: "cpc (mm²)", kind: "text", w: "w-20" },
  { key: "ringLine", label: "r₁ line", kind: "num", w: "w-20" },
  { key: "ringNeutral", label: "rₙ neut", kind: "num", w: "w-20" },
  { key: "ringCpc", label: "r₂ cpc", kind: "num", w: "w-20" },
  { key: "continuityR1R2", label: "R₁+R₂ (Ω)", kind: "num", w: "w-24" },
  { key: "continuityR2", label: "R₂ (Ω)", kind: "num", w: "w-20" },
  { key: "testVoltage", label: "Test V", kind: "num", w: "w-16" },
  { key: "insulationResistanceLN", label: "IR L-L (MΩ)", kind: "num", w: "w-24" },
  { key: "insulationResistanceLPE", label: "IR L-E (MΩ)", kind: "num", w: "w-24" },
  { key: "polarity", label: "Polarity", kind: "bool", w: "w-16" },
  { key: "zs", label: "Zs meas (Ω)", kind: "num", w: "w-24" },
  { key: "rcdTripTime", label: "Disc. (ms)", kind: "num", w: "w-20" },
  { key: "rcdButton", label: "RCD btn", kind: "text", w: "w-20" },
  { key: "afddButton", label: "AFDD btn", kind: "text", w: "w-20" },
  { key: "observations", label: "Remarks", kind: "text", w: "w-40" },
];

/** A fresh, empty circuit row (all required strings present, numbers left unset). */
function emptyCircuit(): CertCircuitInput {
  return {
    circuitDesignation: "",
    typeOfWiring: "",
    referenceMethod: "",
    overcurrentDevice: "",
    conductorSizeLive: "",
    conductorSizeCpc: "",
    ocpdType: "",
    rcdButton: "",
    afddButton: "",
    rcdPresent: false,
    polarity: true,
    observations: "",
  };
}

type TextField = { key: keyof CertEditFields; label: string; type?: string; full?: boolean };

const TEXT_SECTIONS: { id: string; title: string; fields: TextField[] }[] = [
  {
    id: "client",
    title: "Client & installation",
    fields: [
      { key: "client_name", label: "Client name" },
      { key: "client_phone", label: "Client phone" },
      { key: "client_email", label: "Client email", type: "email" },
      { key: "client_address", label: "Client address", full: true },
      { key: "installation_address", label: "Installation address", full: true },
      { key: "installation_description", label: "Installation description", full: true },
      { key: "installation_occupier", label: "Occupier" },
    ],
  },
  {
    id: "contractor",
    title: "Contractor & inspector",
    fields: [
      { key: "contractor_name", label: "Contractor name" },
      { key: "contractor_registration", label: "Registration / scheme no." },
      { key: "contractor_phone", label: "Contractor phone" },
      { key: "contractor_email", label: "Contractor email", type: "email" },
      { key: "inspector_name", label: "Inspector name" },
      { key: "inspector_position", label: "Inspector position" },
    ],
  },
  {
    id: "supply",
    title: "Supply, earthing & dates",
    fields: [
      { key: "supply_type", label: "Number and type of live conductors" },
      { key: "earthing_type", label: "Earthing arrangement (TN-S / TN-C-S / TT …)" },
      // WEB-429 — supply particulars + main protective conductors, so the official
      // form's "Supply characteristics" + "Particulars" panels fill in.
      { key: "nominal_voltage", label: "Nominal voltage, U / U₀ (V)" },
      { key: "nominal_frequency", label: "Nominal frequency, f (Hz)" },
      { key: "prospective_fault_current", label: "Prospective fault current, Ipf (kA)" },
      { key: "external_loop_impedance", label: "External loop impedance, Ze (Ω)" },
      { key: "earthing_conductor_csa", label: "Earthing conductor — material / csa (mm²)" },
      { key: "main_bonding_csa", label: "Main protective bonding — material / csa (mm²)" },
      { key: "reason_for_inspection", label: "Reason for inspection", full: true },
      { key: "date_of_inspection", label: "Date of inspection", type: "date" },
      { key: "date_of_next_inspection", label: "Next inspection due", type: "date" },
    ],
  },
];

function Card({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/**
 * BS 7671 certificate editor (WEB-61) — editable header sections + observations,
 * saved to eicr_certificates. Circuits/inspection-schedule table, scan import
 * and PDF export are follow-ups. Collapsed by default behind an Edit button.
 */
export default function CertificateEditor({
  id,
  seed,
  jobs,
  linkedJobId,
}: {
  id: string;
  seed: CertEditFields;
  jobs: CertLinkJob[];
  linkedJobId: string | null;
}) {
  const router = useRouter();
  const [f, setF] = useState<CertEditFields>(seed);
  const [pending, start] = useTransition();

  function set<K extends keyof CertEditFields>(key: K, value: CertEditFields[K]) {
    setF((prev) => ({ ...prev, [key]: value }));
  }
  function setObs(i: number, patch: Partial<CertObservationInput>) {
    setF((prev) => ({
      ...prev,
      observations: prev.observations.map((o, x) => (x === i ? { ...o, ...patch } : o)),
    }));
  }
  function setCircuit(i: number, patch: Partial<CertCircuitInput>) {
    setF((prev) => ({
      ...prev,
      circuits: prev.circuits.map((c, x) => (x === i ? { ...c, ...patch } : c)),
    }));
  }
  /** Write one grid cell, coercing numeric columns (blank → undefined). */
  function setCell(i: number, key: keyof CertCircuitInput, kind: CircKind, raw: string) {
    if (kind === "num") {
      const n = raw.trim() === "" ? undefined : Number(raw);
      setCircuit(i, { [key]: n == null || Number.isNaN(n) ? undefined : n } as Partial<CertCircuitInput>);
    } else {
      setCircuit(i, { [key]: raw } as Partial<CertCircuitInput>);
    }
  }

  /** Persist the current editor state and resolve — shared by the Save button and the
   *  save-before-download flow (so the PDF always reflects what's on screen). */
  function persist(): Promise<{ error: string | null }> {
    return saveCertificate(id, f);
  }

  function save() {
    start(async () => {
      const { error } = await persist();
      if (error) toast.error(error);
      else {
        toast.success("Certificate saved");
        router.refresh();
      }
    });
  }

  // WEB-428 — the header's "Autofill with AI" (voice) and "Photo Capture with AI"
  // (many photos) both fill the cert via the same Gemini extraction; this editor owns
  // turning the result into its fields.
  const fillFromAudio = async (audio: AudioCapture): Promise<AssistResult> => {
    const res = await autofillCertificate({ audioBase64: audio.base64, audioMime: audio.mime });
    if (res.ok) applyScan(res.fields);
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  };
  const fillFromImages = async (images: { base64: string; mime: string }[]): Promise<AssistResult> => {
    const res = await autofillCertificate({ images });
    if (res.ok) applyScan(res.fields);
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  };

  function applyScan(fields: Partial<CertEditFields>) {
    setF((prev) => {
      const next: CertEditFields = { ...prev };
      for (const [k, v] of Object.entries(fields)) {
        if (v == null) continue;
        if (Array.isArray(v)) {
          if (v.length) (next as Record<string, unknown>)[k] = v;
        } else if (typeof v === "string") {
          if (v.trim()) (next as Record<string, unknown>)[k] = v;
        } else {
          (next as Record<string, unknown>)[k] = v;
        }
      }
      return next;
    });
  }
  // WEB-378 — the standard EIC/EICR/MEIWC editor renders editable immediately (no "Edit
  // certificate" gate). WEB-428 — the four header actions (Autofill / Photo / Save /
  // Download) portal into the pinned PageHeader; no in-content action bar.
  return (
    <div className="space-y-5">
      <HeaderSlot>
        <CertHeaderActions
          certId={id}
          onAudio={fillFromAudio}
          onImages={fillFromImages}
          onSave={save}
          onPersist={persist}
          saving={pending}
        />
      </HeaderSlot>
      <CertCustomerLinkCard certId={id} jobs={jobs} linkedJobId={linkedJobId} />

      {/* Certificate */}
      <Card id="cert" title="Certificate">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Certificate no.</span>
            <input className={FIELD} value={f.certificate_number} onChange={(e) => set("certificate_number", e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Certification body</span>
            <input className={FIELD} value={f.certification_body} onChange={(e) => set("certification_body", e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Overall condition</span>
            <select className={FIELD} value={f.overall_condition} onChange={(e) => set("overall_condition", e.target.value)}>
              <option value="">—</option>
              <option value="satisfactory">Satisfactory</option>
              <option value="unsatisfactory">Unsatisfactory</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Status</span>
            <select className={FIELD} value={f.status} onChange={(e) => set("status", e.target.value)}>
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
            </select>
          </label>
        </div>
      </Card>

      {/* Config-driven text sections */}
      {TEXT_SECTIONS.map((sec) => (
        <Card key={sec.id} id={sec.id} title={sec.title}>
          <div className="grid gap-3 sm:grid-cols-2">
            {sec.fields.map((fl) => (
              <label key={fl.key} className={`flex flex-col gap-1.5 ${fl.full ? "sm:col-span-2" : ""}`}>
                <span className={LABEL}>{fl.label}</span>
                <input
                  className={FIELD}
                  type={fl.type ?? "text"}
                  value={f[fl.key] as string}
                  onChange={(e) => set(fl.key, e.target.value as CertEditFields[typeof fl.key])}
                />
              </label>
            ))}
          </div>
        </Card>
      ))}

      {/* Circuits — Schedule of Test Results (WEB-445): the full column set the PDF
          renders, entered as a wide horizontally-scrolling grid (founder's pick). */}
      <Card id="circuits" title={`Schedule of test results (${f.circuits.length})`}>
        {f.circuits.length === 0 ? (
          <p className="mb-3 text-[13px] text-faint">
            No circuits yet. Add one below, or use{" "}
            <span className="text-muted">Autofill / Photo Capture with AI</span> to read the consumer-unit board.
          </p>
        ) : (
          <div className="overflow-x-auto pb-1">
            <table className="w-max border-separate border-spacing-0">
              <thead>
                <tr>
                  {CIRCUIT_COLS.map((col) => (
                    <th key={col.key} className="whitespace-nowrap px-1 pb-2 text-left text-[11px] font-medium text-faint">
                      {col.label}
                    </th>
                  ))}
                  <th className="px-1 pb-2" />
                </tr>
              </thead>
              <tbody>
                {f.circuits.map((c, i) => (
                  <tr key={i}>
                    {CIRCUIT_COLS.map((col) => (
                      <td key={col.key} className="px-0.5 py-0.5 align-middle">
                        {col.kind === "bool" ? (
                          <div className={`flex ${col.w} items-center justify-center`}>
                            <input
                              type="checkbox"
                              checked={Boolean(c[col.key])}
                              onChange={(e) => setCircuit(i, { [col.key]: e.target.checked } as Partial<CertCircuitInput>)}
                              className="h-4 w-4 accent-ink"
                            />
                          </div>
                        ) : col.kind === "num" ? (
                          <AmountInput
                            className={`${col.w} h-8 rounded-md border border-line bg-paper px-2 text-[12px] text-ink outline-none focus:border-ink/40`}
                            keepEmpty
                            value={c[col.key] == null ? undefined : Number(c[col.key])}
                            onChange={(n) => setCircuit(i, { [col.key]: Number.isNaN(n) ? undefined : n } as Partial<CertCircuitInput>)}
                          />
                        ) : (
                          <input
                            className={`${col.w} h-8 rounded-md border border-line bg-paper px-2 text-[12px] text-ink outline-none focus:border-ink/40`}
                            value={(c[col.key] as string) ?? ""}
                            onChange={(e) => setCell(i, col.key, col.kind, e.target.value)}
                          />
                        )}
                      </td>
                    ))}
                    <td className="px-1">
                      <button
                        onClick={() => setF((p) => ({ ...p, circuits: p.circuits.filter((_, x) => x !== i) }))}
                        className="rounded-md p-1.5 text-faint hover:bg-canvas hover:text-red-600"
                        aria-label="Remove circuit"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <button
          onClick={() => setF((p) => ({ ...p, circuits: [...p.circuits, emptyCircuit()] }))}
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
        >
          <Plus className="h-3.5 w-3.5" /> Add circuit
        </button>
      </Card>

      {/* Observations */}
      <Card id="observations" title="Observations">
        {/* Classification codes (IET Guidance Note 3, 2022) */}
        <div className="mb-3 grid gap-1.5 rounded-xl border border-line bg-canvas p-3 sm:grid-cols-2">
          {OBSERVATION_CODES.map((c) => (
            <p key={c} className="text-[12px] text-muted">
              <span className={`mr-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${OBSERVATION_CODE_META[c].tone}`}>{c}</span>
              {OBSERVATION_CODE_META[c].meaning}
            </p>
          ))}
        </div>
        <div className="space-y-3">
          {f.observations.map((o, i) => (
            <div key={i} className="rounded-xl border border-line bg-canvas p-3">
              <div className="flex items-start gap-2">
                <select
                  className="h-[42px] w-20 shrink-0 rounded-lg border border-line bg-paper px-2 text-[13px] text-ink outline-none focus:border-ink/40"
                  value={o.code}
                  onChange={(e) => setObs(i, { code: e.target.value })}
                >
                  <option value="">—</option>
                  {OBSERVATION_CODES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  className="h-[42px] w-full rounded-lg border border-line bg-paper px-3 text-[13px] text-ink outline-none focus:border-ink/40"
                  placeholder="Observation"
                  value={o.description}
                  onChange={(e) => setObs(i, { description: e.target.value })}
                />
                <button
                  onClick={() => setF((p) => ({ ...p, observations: p.observations.filter((_, x) => x !== i) }))}
                  className="shrink-0 rounded-lg p-2.5 text-faint hover:bg-paper hover:text-red-600"
                  aria-label="Remove observation"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <input
                  className="h-[42px] w-full rounded-lg border border-line bg-paper px-3 text-[13px] text-ink outline-none focus:border-ink/40"
                  placeholder="Location"
                  value={o.location}
                  onChange={(e) => setObs(i, { location: e.target.value })}
                />
                <input
                  className="h-[42px] w-full rounded-lg border border-line bg-paper px-3 text-[13px] text-ink outline-none focus:border-ink/40"
                  placeholder="Recommendation"
                  value={o.recommendation}
                  onChange={(e) => setObs(i, { recommendation: e.target.value })}
                />
              </div>
            </div>
          ))}
        </div>
        <button
          onClick={() =>
            setF((p) => ({
              ...p,
              observations: [...p.observations, { code: "", description: "", location: "", recommendation: "" }],
            }))
          }
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
        >
          <Plus className="h-3.5 w-3.5" /> Add observation
        </button>
      </Card>

      {/* Comments */}
      <Card id="comments" title="Overall comments">
        <textarea
          className="w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper"
          rows={3}
          value={f.overall_comments}
          onChange={(e) => set("overall_comments", e.target.value)}
        />
      </Card>

    </div>
  );
}
