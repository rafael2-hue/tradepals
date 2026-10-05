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
import { ChoiceField } from "./capture/CaptureReview";
import {
  FORM_CHOICES,
  OBSERVATION_CODES,
  OBSERVATION_CODE_META,
  type CertType,
  type CertEditFields,
  type CertObservationInput,
  type CertCircuitInput,
  CIRCUIT_COLUMNS,
  type CircuitColumnKind,
} from "@/lib/certificates-types";

const FIELD =
  "h-10 w-full rounded-md border border-transparent bg-canvas px-3 text-[14px] text-ink outline-none transition-colors hover:border-line focus:border-ink/30 focus:bg-paper";
const LABEL = "text-[12px] text-faint";
const CELL =
  "h-9 rounded-md border border-transparent bg-canvas px-2 text-[13px] text-ink outline-none hover:border-line focus:border-ink/30 focus:bg-paper";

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

type FieldSpec = {
  key: keyof CertEditFields;
  label: string;
  type?: "text" | "email" | "date" | "choice";
  full?: boolean;
  /** The certificate types whose form has this box (all when unset). */
  only?: CertType[];
};

/**
 * The editor's sections, in the order the boxes sit on the form. Every box the form
 * prints is here; tick boxes and choices are tap-to-choose (FORM_CHOICES).
 */
const SECTIONS: { id: string; title: string; fields: FieldSpec[] }[] = [
  {
    id: "client",
    title: "Client and installation",
    fields: [
      { key: "client_name", label: "Client" },
      { key: "client_phone", label: "Phone" },
      { key: "client_email", label: "Email", type: "email" },
      { key: "installation_occupier", label: "Occupier", only: ["eicr"] },
      { key: "client_address", label: "Client address", full: true },
      { key: "installation_address", label: "Installation address", full: true },
      { key: "installation_description", label: "Description of the work or installation", full: true },
      { key: "premises_type", label: "Premises", type: "choice", full: true, only: ["eicr"] },
      { key: "work_type", label: "Type of work", type: "choice", full: true, only: ["eic"] },
      { key: "alterations_evidence", label: "Evidence of additions or alterations", type: "choice", full: true, only: ["eicr"] },
      { key: "records_available", label: "Installation records available", type: "choice", only: ["eicr"] },
      { key: "reason_for_inspection", label: "Reason for the report", full: true, only: ["eicr"] },
      { key: "date_of_inspection", label: "Date", type: "date" },
      { key: "date_of_next_inspection", label: "Next inspection due", type: "date", only: ["eicr", "eic"] },
    ],
  },
  {
    id: "supply",
    title: "Supply and earthing",
    fields: [
      { key: "earthing_type", label: "Earthing arrangement", type: "choice", full: true },
      { key: "supply_type", label: "Live conductors", type: "choice", full: true, only: ["eicr", "eic"] },
      { key: "supply_polarity_confirmed", label: "Supply polarity confirmed", type: "choice", only: ["eicr", "eic"] },
      { key: "nominal_voltage", label: "Nominal voltage (V)", only: ["eicr", "eic"] },
      { key: "nominal_frequency", label: "Frequency (Hz)", only: ["eicr", "eic"] },
      { key: "external_loop_impedance", label: "Ze (Ω)", only: ["eicr", "eic"] },
      { key: "prospective_fault_current", label: "Ipf (kA)", only: ["eicr", "eic"] },
      { key: "earthing_conductor_csa", label: "Earthing conductor (mm²)", only: ["eicr", "eic"] },
      { key: "earthing_conductor_verified", label: "Earthing conductor verified", type: "choice" },
      { key: "main_bonding_csa", label: "Main bonding (mm²)", only: ["eicr", "eic"] },
      { key: "bonding_verified", label: "Bonding verified", type: "choice", only: ["eicr", "eic"] },
      { key: "main_bonding_to", label: "Main bonding to", type: "choice", full: true },
    ],
  },
];

/** Your own details — the same on every certificate, so folded away by default. */
const YOUR_DETAILS: FieldSpec[] = [
  { key: "contractor_name", label: "Company" },
  { key: "contractor_registration", label: "Registration / scheme no." },
  { key: "contractor_phone", label: "Company phone" },
  { key: "contractor_email", label: "Company email", type: "email" },
  { key: "inspector_name", label: "Inspector" },
  { key: "inspector_position", label: "Position" },
  { key: "certificate_number", label: "Certificate no." },
  { key: "certification_body", label: "Certification body" },
];

/** The schedule columns shown unless "All columns" is on — the ones read most. */
const MAIN_COLUMNS = new Set<keyof CertCircuitInput>([
  "circuitNumber",
  "circuitDesignation",
  "ocpdType",
  "overcurrentRating",
  "rcdRating",
  "conductorSizeLive",
  "conductorSizeCpc",
  "continuityR1R2",
  "insulationResistanceLPE",
  "zs",
  "maxZsPermitted",
  "rcdTripTime",
  "polarity",
]);

function Section({ id, title, aside, children }: { id: string; title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {aside}
      </div>
      <div className="mt-4">{children}</div>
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
  type,
  seed,
  jobs,
  linkedJobId,
}: {
  id: string;
  /** Which form (EICR / EIC / Minor Works): only that form's boxes are shown. */
  type: CertType;
  seed: CertEditFields;
  jobs: CertLinkJob[];
  linkedJobId: string | null;
}) {
  const router = useRouter();
  const [f, setF] = useState<CertEditFields>(seed);
  const [pending, start] = useTransition();
  const [allColumns, setAllColumns] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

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
  function setCell(i: number, key: keyof CertCircuitInput, kind: CircuitColumnKind, raw: string) {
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
  const shows = (fl: FieldSpec) => !fl.only || fl.only.includes(type);

  function field(fl: FieldSpec) {
    const choice = fl.type === "choice" ? FORM_CHOICES[fl.key] : undefined;
    return (
      <div key={fl.key} className={`flex flex-col gap-1.5 ${fl.full ? "sm:col-span-2" : ""}`}>
        <span className={LABEL}>{fl.label}</span>
        {choice ? (
          <ChoiceField choice={choice} value={f[fl.key] as string} onChange={(v) => set(fl.key, v as CertEditFields[typeof fl.key])} />
        ) : (
          <input
            aria-label={fl.label}
            className={FIELD}
            type={fl.type ?? "text"}
            value={f[fl.key] as string}
            onChange={(e) => set(fl.key, e.target.value as CertEditFields[typeof fl.key])}
          />
        )}
      </div>
    );
  }

  const columns = allColumns ? CIRCUIT_COLUMNS : CIRCUIT_COLUMNS.filter((c) => MAIN_COLUMNS.has(c.key));

  // WEB-378 — editable immediately. WEB-428 — the header actions (Autofill / Photo /
  // Save / Download) portal into the pinned PageHeader. Laid out flat, in the form's
  // order, headings and space only (CLAUDE.md #17).
  return (
    <div className="max-w-[880px] space-y-12 pb-16">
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

      {SECTIONS.map((sec) => (
        <Section key={sec.id} id={sec.id} title={sec.title}>
          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">{sec.fields.filter(shows).map(field)}</div>
        </Section>
      ))}

      {/* Circuits — the Schedule of Test Results (WEB-445). The columns read most by
          default; "All columns" opens every one the form prints. */}
      <Section
        id="circuits"
        title={`Circuits${f.circuits.length ? ` (${f.circuits.length})` : ""}`}
        aside={
          f.circuits.length ? (
            <button type="button" onClick={() => setAllColumns((v) => !v)} className="text-[13px] font-medium text-muted hover:text-ink">
              {allColumns ? "Fewer columns" : "All columns"}
            </button>
          ) : null
        }
      >
        {f.circuits.length === 0 ? (
          <p className="text-[13px] text-faint">No circuits yet. Add one, or fill them from photos.</p>
        ) : (
          <div className="-mx-1 overflow-x-auto pb-1">
            <table className="w-max border-separate border-spacing-x-1 border-spacing-y-1">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col.key} className="whitespace-nowrap px-1 pb-1 text-left text-[11.5px] font-medium text-faint">
                      {col.label}
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {f.circuits.map((c, i) => (
                  <tr key={i} className="group">
                    {columns.map((col) => (
                      <td key={col.key} className="align-middle">
                        {col.kind === "bool" ? (
                          <div className={`flex ${col.w} items-center justify-center`}>
                            <input
                              type="checkbox"
                              aria-label={col.label}
                              checked={Boolean(c[col.key])}
                              onChange={(e) => setCircuit(i, { [col.key]: e.target.checked } as Partial<CertCircuitInput>)}
                              className="h-4 w-4 accent-ink"
                            />
                          </div>
                        ) : col.kind === "num" ? (
                          <AmountInput
                            className={`${col.w} ${CELL}`}
                            keepEmpty
                            value={c[col.key] == null ? undefined : Number(c[col.key])}
                            onChange={(n) => setCircuit(i, { [col.key]: Number.isNaN(n) ? undefined : n } as Partial<CertCircuitInput>)}
                          />
                        ) : (
                          <input
                            aria-label={col.label}
                            className={`${col.w} ${CELL}`}
                            value={(c[col.key] as string) ?? ""}
                            onChange={(e) => setCell(i, col.key, col.kind, e.target.value)}
                          />
                        )}
                      </td>
                    ))}
                    <td>
                      <button
                        type="button"
                        onClick={() => setF((p) => ({ ...p, circuits: p.circuits.filter((_, x) => x !== i) }))}
                        className="rounded-md p-1.5 text-faint opacity-0 transition-opacity hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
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
          type="button"
          onClick={() => setF((p) => ({ ...p, circuits: [...p.circuits, emptyCircuit()] }))}
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
        >
          <Plus className="h-3.5 w-3.5" /> Add circuit
        </button>
      </Section>

      {/* Observations and the overall outcome. */}
      <Section id="observations" title="Observations">
        {type === "eicr" ? (
          <div className="mb-6 flex flex-col gap-1.5">
            <span className={LABEL}>Overall condition</span>
            <ChoiceField choice={FORM_CHOICES.overall_condition!} value={f.overall_condition} onChange={(v) => set("overall_condition", v)} />
          </div>
        ) : null}
        <ul className="space-y-5">
          {f.observations.map((o, i) => (
            <li key={i} className="group space-y-2">
              <div className="flex items-center gap-2">
                <div className="flex gap-1" role="group" aria-label="Code">
                  {OBSERVATION_CODES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      title={OBSERVATION_CODE_META[code].meaning}
                      aria-pressed={o.code === code}
                      onClick={() => setObs(i, { code: o.code === code ? "" : code })}
                      className={`h-9 w-11 rounded-md border text-[12.5px] font-semibold transition-colors ${
                        o.code === code ? "border-ink bg-ink text-paper" : "border-line bg-paper text-muted hover:text-ink"
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
                <input
                  aria-label="Observation"
                  className={FIELD}
                  placeholder="What you found"
                  value={o.description}
                  onChange={(e) => setObs(i, { description: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setF((p) => ({ ...p, observations: p.observations.filter((_, x) => x !== i) }))}
                  className="shrink-0 rounded-md p-2 text-faint opacity-0 transition-opacity hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
                  aria-label="Remove observation"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input aria-label="Location" className={FIELD} placeholder="Where" value={o.location} onChange={(e) => setObs(i, { location: e.target.value })} />
                <input
                  aria-label="Recommendation"
                  className={FIELD}
                  placeholder="Recommendation"
                  value={o.recommendation}
                  onChange={(e) => setObs(i, { recommendation: e.target.value })}
                />
              </div>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() =>
            setF((p) => ({
              ...p,
              observations: [...p.observations, { code: "", description: "", location: "", recommendation: "" }],
            }))
          }
          className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
        >
          <Plus className="h-3.5 w-3.5" /> Add observation
        </button>
        <div className="mt-6 flex flex-col gap-1.5">
          <span className={LABEL}>{type === "eicr" ? "General condition of the installation" : "Comments"}</span>
          <textarea
            aria-label="Comments"
            className="w-full rounded-md border border-transparent bg-canvas px-3 py-2.5 text-[14px] text-ink outline-none hover:border-line focus:border-ink/30 focus:bg-paper"
            rows={3}
            value={f.overall_comments}
            onChange={(e) => set("overall_comments", e.target.value)}
          />
        </div>
      </Section>

      {/* Your details: the same on every certificate, so out of the way until needed. */}
      <Section
        id="details"
        title="Your details"
        aside={
          <button type="button" onClick={() => setDetailsOpen((v) => !v)} className="text-[13px] font-medium text-muted hover:text-ink" aria-expanded={detailsOpen}>
            {detailsOpen ? "Hide" : "Show"}
          </button>
        }
      >
        {detailsOpen ? (
          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            {YOUR_DETAILS.map(field)}
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <span className={LABEL}>Status</span>
              <ChoiceField
                choice={{ options: [{ value: "in_progress", label: "In progress" }, { value: "completed", label: "Completed" }] }}
                value={f.status}
                onChange={(v) => set("status", v || "in_progress")}
              />
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-muted">
            {[f.contractor_name, f.inspector_name, f.certificate_number].filter(Boolean).join(" · ") || "Company, inspector and certificate number."}
          </p>
        )}
      </Section>
    </div>
  );
}
