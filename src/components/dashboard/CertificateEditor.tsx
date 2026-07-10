"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2, Pencil, ScanLine } from "@/lib/icons";
import { saveCertificate, extractCertFromImage, autofillCertificate } from "@/app/dashboard/certificates/actions";
import { useRegisterToolAssist, type ToolAssistInput, type ToolAssistResult } from "./ToolAssist";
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
  "h-[42px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper";
const CFIELD =
  "h-[38px] w-full rounded-lg border border-line bg-paper px-2.5 text-[13px] text-ink outline-none focus:border-brand-400";
const LABEL = "text-[12px] text-faint";

const CIRCUIT_TEXT: { key: keyof CertCircuitInput; label: string }[] = [
  { key: "circuitDesignation", label: "Designation" },
  { key: "typeOfWiring", label: "Wiring type" },
  { key: "referenceMethod", label: "Ref. method" },
  { key: "overcurrentDevice", label: "OCPD (BS / type)" },
  { key: "conductorSizeLive", label: "Live csa" },
  { key: "conductorSizeCpc", label: "CPC csa" },
];
const CIRCUIT_NUM: { key: keyof CertCircuitInput; label: string }[] = [
  { key: "circuitNumber", label: "Circuit no." },
  { key: "overcurrentRating", label: "Rating (A)" },
  { key: "rcdRating", label: "RCD (mA)" },
  { key: "rcdTripTime", label: "RCD trip (ms)" },
  { key: "continuityR1R2", label: "R1+R2 (Ω)" },
  { key: "continuityR2", label: "R2 (Ω)" },
  { key: "insulationResistanceLN", label: "IR L-N (MΩ)" },
  { key: "insulationResistanceLPE", label: "IR L-E (MΩ)" },
  { key: "zs", label: "Zs (Ω)" },
  { key: "ipf", label: "PFC (kA)" },
];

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
    title: "Supply & dates",
    fields: [
      { key: "supply_type", label: "Supply type" },
      { key: "earthing_type", label: "Earthing arrangement" },
      { key: "reason_for_inspection", label: "Reason for inspection", full: true },
      { key: "date_of_inspection", label: "Date of inspection", type: "date" },
      { key: "date_of_next_inspection", label: "Next inspection due", type: "date" },
    ],
  },
];

const NAV = [
  { id: "cert", label: "Certificate" },
  { id: "client", label: "Client" },
  { id: "contractor", label: "Contractor" },
  { id: "supply", label: "Supply" },
  { id: "circuits", label: "Circuits" },
  { id: "observations", label: "Observations" },
  { id: "comments", label: "Comments" },
];

function Card({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-[18px] border border-line bg-paper p-5">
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
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<CertEditFields>(seed);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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

  function save() {
    setMsg(null);
    start(async () => {
      const { error } = await saveCertificate(id, f);
      if (error) setMsg({ ok: false, text: error });
      else {
        setMsg({ ok: true, text: "Certificate saved." });
        router.refresh();
      }
    });
  }

  async function fileToBase64(file: File): Promise<{ base64: string; mime: string }> {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return { base64: btoa(bin), mime: file.type || "image/jpeg" };
  }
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
  // WEB-369 — the header's Record voice / Autofill with AI / Scan-photo cluster fills
  // the cert (spoken description, or a photo of a paper cert / consumer-unit board).
  const assistAutofill = async (input: ToolAssistInput): Promise<ToolAssistResult> => {
    const res = await autofillCertificate({
      audioBase64: input.audioBase64,
      audioMime: input.audioMime,
      imageBase64: input.imageBase64,
      imageMime: input.imageMime,
    });
    if (res.ok) {
      applyScan(res.fields);
      setOpen(true);
    }
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  };
  useRegisterToolAssist(assistAutofill, { camera: true });

  async function onScanFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setScanMsg(null);
    setScanning(true);
    setOpen(true);
    try {
      const { base64, mime } = await fileToBase64(file);
      const res = await extractCertFromImage(base64, mime);
      if (!res.ok) setScanMsg({ ok: false, text: res.error });
      else {
        applyScan(res.fields);
        setScanMsg({ ok: true, text: "Scanned — review the fields and save." });
      }
    } catch {
      setScanMsg({ ok: false, text: "Couldn't read that image." });
    }
    setScanning(false);
  }

  const scanInput = <input ref={fileRef} type="file" accept="image/*" onChange={onScanFile} className="hidden" />;

  if (!open) {
    return (
      <div className="space-y-4">
        <CertCustomerLinkCard certId={id} jobs={jobs} linkedJobId={linkedJobId} />
        <div className="flex flex-wrap items-center gap-2.5">
          {scanInput}
          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-[18px] border border-dashed border-line bg-paper px-4 py-3.5 text-[13px] font-medium text-ink hover:bg-canvas"
          >
            <Pencil className="h-4 w-4" /> Edit certificate
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            disabled={scanning}
            className="inline-flex items-center justify-center gap-2 rounded-[18px] border border-dashed border-line bg-paper px-4 py-3.5 text-[13px] font-medium text-ink hover:bg-canvas disabled:opacity-60"
          >
            {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />} Scan a cert
          </button>
          {scanMsg ? <span className={`text-[13px] ${scanMsg.ok ? "text-green-600" : "text-red-600"}`}>{scanMsg.text}</span> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <CertCustomerLinkCard certId={id} jobs={jobs} linkedJobId={linkedJobId} />
      {/* Section nav + save */}
      <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-full border border-line bg-paper/90 px-3 py-2 backdrop-blur">
        {NAV.map((n) => (
          <a key={n.id} href={`#${n.id}`} className="rounded-full px-2.5 py-1 text-[12px] font-medium text-muted hover:bg-canvas hover:text-ink">
            {n.label}
          </a>
        ))}
        <button
          onClick={() => fileRef.current?.click()}
          disabled={scanning}
          className="ml-auto inline-flex h-[36px] items-center gap-2 rounded-full border border-line bg-paper px-3 text-[13px] font-medium text-ink hover:bg-canvas disabled:opacity-60"
        >
          {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />} Scan
        </button>
        <button
          onClick={save}
          disabled={pending}
          className="flex h-[36px] items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save
        </button>
      </div>
      {scanInput}
      {scanMsg ? <p className={`text-[13px] ${scanMsg.ok ? "text-green-600" : "text-red-600"}`}>{scanMsg.text}</p> : null}
      {msg ? <p className={`text-[13px] ${msg.ok ? "text-green-600" : "text-red-600"}`}>{msg.text}</p> : null}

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

      {/* Circuits / inspection schedule */}
      <Card id="circuits" title={`Circuits (${f.circuits.length})`}>
        <div className="space-y-3">
          {f.circuits.map((c, i) => (
            <div key={i} className="rounded-xl border border-line bg-canvas p-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-muted">Circuit {c.circuitNumber ?? i + 1}</span>
                <button
                  onClick={() => setF((p) => ({ ...p, circuits: p.circuits.filter((_, x) => x !== i) }))}
                  className="rounded-lg p-1.5 text-faint hover:bg-paper hover:text-red-600"
                  aria-label="Remove circuit"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {CIRCUIT_TEXT.map((fl) => (
                  <label key={fl.key} className="flex flex-col gap-1">
                    <span className={LABEL}>{fl.label}</span>
                    <input
                      className={CFIELD}
                      value={(c[fl.key] as string) ?? ""}
                      onChange={(e) => setCircuit(i, { [fl.key]: e.target.value } as Partial<CertCircuitInput>)}
                    />
                  </label>
                ))}
                {CIRCUIT_NUM.map((fl) => (
                  <label key={fl.key} className="flex flex-col gap-1">
                    <span className={LABEL}>{fl.label}</span>
                    <AmountInput
                      className={CFIELD}
                      keepEmpty
                      value={c[fl.key] == null ? undefined : Number(c[fl.key])}
                      onChange={(n) =>
                        setCircuit(i, {
                          [fl.key]: Number.isNaN(n) ? undefined : n,
                        } as Partial<CertCircuitInput>)
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-[13px] text-ink">
                  <input type="checkbox" checked={c.rcdPresent} onChange={(e) => setCircuit(i, { rcdPresent: e.target.checked })} className="h-4 w-4 accent-brand-500" />
                  RCD present
                </label>
                <label className="flex items-center gap-2 text-[13px] text-ink">
                  <input type="checkbox" checked={c.polarity} onChange={(e) => setCircuit(i, { polarity: e.target.checked })} className="h-4 w-4 accent-brand-500" />
                  Polarity OK
                </label>
                <input
                  className={`${CFIELD} min-w-[180px] flex-1`}
                  placeholder="Remarks"
                  value={c.observations}
                  onChange={(e) => setCircuit(i, { observations: e.target.value })}
                />
              </div>
            </div>
          ))}
        </div>
        <button
          onClick={() =>
            setF((p) => ({
              ...p,
              circuits: [
                ...p.circuits,
                {
                  circuitDesignation: "",
                  typeOfWiring: "",
                  referenceMethod: "",
                  overcurrentDevice: "",
                  conductorSizeLive: "",
                  conductorSizeCpc: "",
                  rcdPresent: false,
                  polarity: true,
                  observations: "",
                },
              ],
            }))
          }
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-600 hover:underline"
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
              <span className={`mr-1.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${OBSERVATION_CODE_META[c].tone}`}>{c}</span>
              {OBSERVATION_CODE_META[c].meaning}
            </p>
          ))}
        </div>
        <div className="space-y-3">
          {f.observations.map((o, i) => (
            <div key={i} className="rounded-xl border border-line bg-canvas p-3">
              <div className="flex items-start gap-2">
                <select
                  className="h-[42px] w-20 shrink-0 rounded-lg border border-line bg-paper px-2 text-[13px] text-ink outline-none focus:border-brand-400"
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
                  className="h-[42px] w-full rounded-lg border border-line bg-paper px-3 text-[13px] text-ink outline-none focus:border-brand-400"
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
                  className="h-[42px] w-full rounded-lg border border-line bg-paper px-3 text-[13px] text-ink outline-none focus:border-brand-400"
                  placeholder="Location"
                  value={o.location}
                  onChange={(e) => setObs(i, { location: e.target.value })}
                />
                <input
                  className="h-[42px] w-full rounded-lg border border-line bg-paper px-3 text-[13px] text-ink outline-none focus:border-brand-400"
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
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-600 hover:underline"
        >
          <Plus className="h-3.5 w-3.5" /> Add observation
        </button>
      </Card>

      {/* Comments */}
      <Card id="comments" title="Overall comments">
        <textarea
          className="w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
          rows={3}
          value={f.overall_comments}
          onChange={(e) => set("overall_comments", e.target.value)}
        />
      </Card>

      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={pending}
          className="flex h-[44px] items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save certificate
        </button>
        <button onClick={() => setOpen(false)} className="text-[13px] text-muted hover:text-ink">
          Close editor
        </button>
        {msg ? <span className={`text-[13px] ${msg.ok ? "text-green-600" : "text-red-600"}`}>{msg.text}</span> : null}
      </div>
    </div>
  );
}
