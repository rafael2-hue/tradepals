/**
 * Capture — photos in, a filled certificate out (client-safe types + helpers).
 *
 * The electrician photographs the board, the circuit chart, their notes or test
 * sheet; the AI reads every photo into the certificate's boxes; the electrician
 * checks each section in a clean preview and completes it onto the job. The
 * checking step is the product, not a formality: nothing is saved until every
 * section has been looked at, and any value the AI wasn't sure of is flagged.
 *
 * Isomorphic on purpose — the server action (capture/actions.ts) parses the AI's
 * flags with `parseCaptureChecks`, and the review UI renders the same sections.
 */
import {
  CIRCUIT_COLUMNS,
  SUPPLY_PARTICULAR_KEYS,
  type CertCircuitInput,
  type CertEditFields,
  type CertType,
} from "@/lib/certificates-types";

/** The certificate types Capture reads and checks itself — the three with a Schedule of Test Results. */
export const CAPTURE_CERT_TYPES = ["eicr", "eic", "meiwc"] as const satisfies readonly CertType[];
export type CaptureCertType = (typeof CAPTURE_CERT_TYPES)[number];

export function isCaptureCertType(v: unknown): v is CaptureCertType {
  return typeof v === "string" && (CAPTURE_CERT_TYPES as readonly string[]).includes(v);
}

/**
 * Every certificate type can be started from Capture. EICR / EIC / MEIWC are read and
 * checked here, part by part (CAPTURE_CERT_TYPES). The specialist types (PAT, fire
 * alarm, emergency lighting, EV, solar, battery, DNO) are read by AI into that type's
 * own fields, created on the job, and checked in their certificate editor.
 */
export const CAPTURE_PHOTO_HINT: Record<CertType, string> = {
  eicr: "Board, circuit chart, test sheet.",
  eic: "Board, circuit chart, test sheet.",
  meiwc: "Board, circuit chart, test sheet.",
  pat: "Appliance labels, your test sheet or the tester's screen.",
  fire_alarm: "Panel, zone chart, device labels, your test notes.",
  emergency_lighting: "Fittings, the test log, your notes.",
  ev_charger: "Charger rating plate, board, your test sheet.",
  solar_pv: "Inverter and panel labels, the string test sheet.",
  battery_storage: "Battery and inverter rating plates, your notes.",
  dno_notification: "Inverter or generator rating plate, the supply cut-out.",
};

/** Most photos one read takes. More than this and the request outgrows the body cap. */
export const CAPTURE_MAX_PHOTOS = 8;

/** A job the capture can be saved to — label for the picker, customer + address to prefill. */
export type CaptureJobOption = { id: string; label: string; customer: string; address: string };

/**
 * A value the AI wants a person to look at — hard to read, conflicting between
 * photos, or looked up rather than read. `field` = a top-level certificate box;
 * `cell` = one cell of the Schedule of Test Results (`row` is the index into
 * `circuits`, not the circuit number).
 */
export type CaptureCheck =
  | { kind: "field"; field: keyof CertEditFields; reason: string }
  | { kind: "cell"; row: number; column: keyof CertCircuitInput; reason: string };

export type CaptureResult = { fields: Partial<CertEditFields>; checks: CaptureCheck[] };

/** Stable key for a flagged value, used by the review to track what's resolved. */
export function checkKey(c: CaptureCheck): string {
  return c.kind === "field" ? `f:${c.field}` : `c:${c.row}:${c.column}`;
}
export const fieldKey = (field: keyof CertEditFields) => `f:${field}`;
export const cellKey = (row: number, column: keyof CertCircuitInput) => `c:${row}:${column}`;

/* ── The sections the electrician checks, in order ─────────────────────────── */

export type CaptureSectionId = "installation" | "supply" | "circuits" | "observations";

export type CaptureFieldDef = {
  key: keyof CertEditFields;
  label: string;
  /** "choice": tap-to-choose buttons, options from FORM_CHOICES. */
  type?: "text" | "date" | "choice";
  full?: boolean;
  /** The certificate types whose form has this box (all three when unset). */
  only?: readonly CaptureCertType[];
};

export const CAPTURE_SECTIONS: {
  id: CaptureSectionId;
  title: string;
  /** What the electrician is confirming, in one line. */
  hint: string;
  fields: CaptureFieldDef[];
}[] = [
  {
    id: "installation",
    title: "Installation",
    hint: "Where the work is and when it was inspected.",
    fields: [
      { key: "client_name", label: "Client" },
      { key: "date_of_inspection", label: "Date", type: "date" },
      { key: "client_address", label: "Client address", full: true, only: ["eicr", "eic"] },
      { key: "reason_for_inspection", label: "Reason for the report", full: true, only: ["eicr"] },
      { key: "installation_occupier", label: "Occupier", only: ["eicr"] },
      { key: "installation_address", label: "Installation address", full: true },
      { key: "premises_type", label: "Premises", type: "choice", full: true, only: ["eicr"] },
      { key: "alterations_evidence", label: "Evidence of additions or alterations", type: "choice", full: true, only: ["eicr"] },
      { key: "records_available", label: "Installation records available", type: "choice", only: ["eicr"] },
      { key: "installation_description", label: "Description", full: true },
      { key: "work_type", label: "Type of work", type: "choice", full: true, only: ["eic"] },
    ],
  },
  {
    id: "supply",
    title: "Supply and earthing",
    hint: "The supply characteristics and main protective conductors.",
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
  {
    id: "circuits",
    title: "Board and circuits",
    hint: "One row per circuit: the device, the cable and the test results.",
    fields: [],
  },
  {
    id: "observations",
    title: "Observations",
    hint: "Anything coded C1, C2, C3 or FI, and the overall condition.",
    fields: [
      { key: "overall_condition", label: "Overall condition", type: "choice", full: true, only: ["eicr"] },
      { key: "overall_comments", label: "General condition", full: true, only: ["eicr"] },
    ],
  },
];

/** The boxes one part of this certificate type's form holds, in form order. */
export function partFields(id: CaptureSectionId, type?: CaptureCertType): CaptureFieldDef[] {
  const s = CAPTURE_SECTIONS.find((x) => x.id === id);
  return (s?.fields ?? []).filter((f) => !type || !f.only || f.only.includes(type));
}

/** Which section a flagged top-level field belongs to (circuit cells → "circuits"). */
export function sectionOfField(field: keyof CertEditFields): CaptureSectionId {
  for (const s of CAPTURE_SECTIONS) if (s.fields.some((f) => f.key === field)) return s.id;
  if (field === "observations") return "observations";
  if (field === "circuits") return "circuits";
  return "installation";
}

/**
 * The columns shown in the review table by default — the ones an electrician scans
 * to sign a schedule off, with short labels + tight widths so they fit beside the
 * photo rail without a sideways scroll. "All columns" opens the full official set
 * (CIRCUIT_COLUMNS, the editor's labels and widths).
 */
export const REVIEW_CIRCUIT_COLUMNS: { key: keyof CertCircuitInput; label: string; w: string }[] = [
  { key: "circuitNumber", label: "No.", w: "w-10" },
  { key: "circuitDesignation", label: "Circuit", w: "w-40" },
  { key: "ocpdType", label: "Type", w: "w-11" },
  { key: "overcurrentRating", label: "A", w: "w-11" },
  { key: "rcdRating", label: "RCD mA", w: "w-14" },
  { key: "conductorSizeLive", label: "Live mm²", w: "w-14" },
  { key: "conductorSizeCpc", label: "cpc mm²", w: "w-14" },
  { key: "continuityR1R2", label: "R1+R2 Ω", w: "w-16" },
  { key: "insulationResistanceLPE", label: "IR MΩ", w: "w-14" },
  { key: "zs", label: "Zs Ω", w: "w-14" },
  { key: "maxZsPermitted", label: "Max Zs", w: "w-14" },
  { key: "rcdTripTime", label: "RCD ms", w: "w-14" },
  { key: "polarity", label: "Pol.", w: "w-10" },
];

/* ── Helpers ───────────────────────────────────────────────────────────────── */

export function emptyCertEditFields(): CertEditFields {
  return {
    status: "in_progress",
    certificate_number: "",
    certification_body: "",
    overall_condition: "",
    client_name: "",
    client_address: "",
    client_phone: "",
    client_email: "",
    installation_address: "",
    installation_description: "",
    installation_occupier: "",
    contractor_name: "",
    contractor_registration: "",
    contractor_phone: "",
    contractor_email: "",
    inspector_name: "",
    inspector_position: "",
    supply_type: "",
    earthing_type: "",
    nominal_voltage: "",
    nominal_frequency: "",
    prospective_fault_current: "",
    external_loop_impedance: "",
    earthing_conductor_csa: "",
    main_bonding_csa: "",
    supply_polarity_confirmed: "",
    earthing_conductor_verified: "",
    bonding_verified: "",
    main_bonding_to: "",
    premises_type: "",
    alterations_evidence: "",
    records_available: "",
    work_type: "",
    reason_for_inspection: "",
    date_of_inspection: "",
    date_of_next_inspection: "",
    overall_comments: "",
    observations: [],
    circuits: [],
  };
}

/** Lay an AI result over an empty certificate — blanks never overwrite a value. */
export function mergeCaptureFields(base: CertEditFields, found: Partial<CertEditFields>): CertEditFields {
  const next: CertEditFields = { ...base };
  for (const [k, v] of Object.entries(found)) {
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
}

/** True when a circuit cell holds something a person would read as a value. */
export function hasCellValue(c: CertCircuitInput, key: keyof CertCircuitInput): boolean {
  const v = c[key];
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return Number.isFinite(v);
  return typeof v === "string" && v.trim() !== "";
}

/** How many boxes the AI filled — the "42 boxes filled" line on the review. */
export function countFilled(f: CertEditFields): number {
  let n = 0;
  for (const s of CAPTURE_SECTIONS) {
    for (const fd of s.fields) {
      const v = f[fd.key];
      if (typeof v === "string" && v.trim()) n++;
    }
  }
  for (const c of f.circuits) {
    for (const col of CIRCUIT_COLUMNS) if (col.kind !== "bool" && hasCellValue(c, col.key)) n++;
  }
  n += f.observations.length;
  return n;
}

const TOP_LEVEL_KEYS = new Set<string>(CAPTURE_SECTIONS.flatMap((s) => s.fields.map((f) => f.key as string)));
const CIRCUIT_KEYS = new Set<string>(CIRCUIT_COLUMNS.map((c) => c.key as string));

/**
 * Parse the AI's `check` list defensively: only flags that point at a real box
 * survive (a flag the review can't show is a flag nobody can clear).
 */
export function parseCaptureChecks(raw: unknown, circuitCount: number): CaptureCheck[] {
  if (!Array.isArray(raw)) return [];
  const out: CaptureCheck[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const reason = typeof o.reason === "string" && o.reason.trim() ? o.reason.trim().slice(0, 160) : "Worth a second look.";
    if (typeof o.field === "string" && TOP_LEVEL_KEYS.has(o.field)) {
      const c: CaptureCheck = { kind: "field", field: o.field as keyof CertEditFields, reason };
      const k = checkKey(c);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(c);
      }
      continue;
    }
    const row = typeof o.circuit === "number" ? o.circuit : Number(o.circuit);
    if (Number.isInteger(row) && row >= 0 && row < circuitCount && typeof o.column === "string" && CIRCUIT_KEYS.has(o.column)) {
      const c: CaptureCheck = { kind: "cell", row, column: o.column as keyof CertCircuitInput, reason };
      const k = checkKey(c);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(c);
      }
    }
  }
  return out;
}

/* ── The parts the step-through checker ticks ──────────────────────────────────
 * The certificate in parts: the installation, supply and earthing, one per circuit,
 * the observations. Each part is ticked on its own (CaptureSteps), so checking is a
 * glance per part, not a read of the whole form. The whole-form view ticks whole
 * sections, which maps onto the same part ids — the two views share one checked
 * state. (Types keep their older "card" names.)
 */

export type CaptureCard =
  | { id: "installation"; kind: "installation" }
  | { id: "supply"; kind: "supply" }
  | { id: string; kind: "circuit"; row: number }
  | { id: "circuits-empty"; kind: "circuits-empty" }
  | { id: "observations"; kind: "observations" };

export const circuitCardId = (row: number) => `circuit:${row}`;

export function buildCards(f: CertEditFields): CaptureCard[] {
  const circuits: CaptureCard[] = f.circuits.length
    ? f.circuits.map((_, row) => ({ id: circuitCardId(row), kind: "circuit" as const, row }))
    : [{ id: "circuits-empty", kind: "circuits-empty" }];
  return [{ id: "installation", kind: "installation" }, { id: "supply", kind: "supply" }, ...circuits, { id: "observations", kind: "observations" }];
}

/** The card ids that make up a list-view section. */
export function cardIdsForSection(id: CaptureSectionId, f: CertEditFields): string[] {
  if (id !== "circuits") return [id];
  return f.circuits.length ? f.circuits.map((_, row) => circuitCardId(row)) : ["circuits-empty"];
}

/** The card a flag key belongs to (`f:field` or `c:row:column`). */
export function cardOfFlag(key: string): string {
  if (key.startsWith("c:")) return circuitCardId(Number(key.split(":")[1]));
  return sectionOfField(key.slice(2) as keyof CertEditFields);
}

/**
 * At-a-glance checks the card shows as marks, so a bad reading stands out without
 * reading every number. Deliberately conservative — they help the eye, they don't
 * replace the electrician's judgement:
 *   • Zs against the max Zs on the row: over it = fail; above 80% of it = close
 *     (the usual allowance for conductor temperature when comparing a measured
 *     value with the tabulated maximum); otherwise pass.
 *   • Insulation resistance: under 1 MΩ = fail (BS 7671's minimum for a 500 V test).
 *   • RCD time: up to 40 ms passes at any test current; over 300 ms fails; in
 *     between it depends on the test, so no mark.
 */
export type ReadingStatus = "pass" | "close" | "fail" | "none";

export function zsStatus(zs?: number, max?: number): ReadingStatus {
  if (zs == null || max == null || !Number.isFinite(zs) || !Number.isFinite(max) || max <= 0) return "none";
  if (zs > max) return "fail";
  if (zs > max * 0.8) return "close";
  return "pass";
}

export function irStatus(ir?: number): ReadingStatus {
  if (ir == null || !Number.isFinite(ir)) return "none";
  return ir < 1 ? "fail" : "pass";
}

export function rcdStatus(ms?: number): ReadingStatus {
  if (ms == null || !Number.isFinite(ms)) return "none";
  if (ms <= 40) return "pass";
  if (ms > 300) return "fail";
  return "none";
}

/**
 * The fields as a certificate row, the shape the printable forms read
 * (components/cert-pdf). Supply particulars live in type_data.supply on the real row
 * (saveCertificate), so they go there here too — the certificate Capture shows is the
 * one that prints.
 */
export function fieldsToCertRow(f: CertEditFields): Record<string, unknown> {
  const supply = Object.fromEntries(SUPPLY_PARTICULAR_KEYS.map((k) => [k, f[k]]));
  return { ...f, type_data: { supply }, circuits: f.circuits, observations: f.observations };
}

/* ── Start from a previous certificate ─────────────────────────────────────────
 * Blocks of flats and repeat landlords: the board, the circuits and the supply are
 * the same from one flat to the next, so a new capture can start from an earlier
 * certificate (founder, 7 Oct 2026, from a first customer's three flats in one day).
 * What carries over is what's the same flat to flat; what's measured or found on the
 * day (readings, defects, the address and date) never does.
 */

/** A certificate the electrician can start from, for the picker. */
export type CaptureCopySource = { id: string; type: CaptureCertType; label: string };

/** The test readings on a circuit row: taken fresh on every job, never copied. */
const READING_KEYS: (keyof CertCircuitInput)[] = [
  "continuityR1R2",
  "continuityR2",
  "ringLine",
  "ringNeutral",
  "ringCpc",
  "insulationResistanceLN",
  "insulationResistanceLPE",
  "zs",
  "ipf",
  "rcdTripTime",
];

/** The parts of an earlier certificate worth starting from: everything but the day's findings. */
export function copyBaseFromCert(f: CertEditFields): CertEditFields {
  const base = emptyCertEditFields();
  const keep: (keyof CertEditFields)[] = [
    "client_name",
    "client_address",
    "client_phone",
    "client_email",
    "contractor_name",
    "contractor_registration",
    "contractor_phone",
    "contractor_email",
    "inspector_name",
    "inspector_position",
    "certification_body",
    "reason_for_inspection",
    "premises_type",
    "work_type",
    "supply_type",
    "earthing_type",
    "nominal_voltage",
    "nominal_frequency",
    "earthing_conductor_csa",
    "main_bonding_csa",
    "main_bonding_to",
  ];
  for (const k of keep) (base as Record<string, unknown>)[k] = f[k];
  base.circuits = f.circuits.map((c) => {
    // Polarity and the test buttons are results too: never carried over as passed.
    const row: CertCircuitInput = { ...c, observations: "", rcdButton: "", afddButton: "", polarity: false };
    for (const k of READING_KEYS) delete (row as Record<string, unknown>)[k];
    return row;
  });
  return base;
}

/**
 * Lay what was read today over the copied certificate. Top-level boxes: today wins
 * when it has a value. Circuits: matched by circuit number, today's values filling in
 * over the copied row (so the copied descriptions, devices and cables stay unless the
 * photos or notes say otherwise); circuits only one side has are kept.
 */
export function mergeOntoCopy(base: CertEditFields, found: Partial<CertEditFields>): CertEditFields {
  const { circuits: foundCircuits, ...rest } = found;
  const next = mergeCaptureFields(base, rest);
  if (!foundCircuits?.length) return next;
  if (!base.circuits.length || foundCircuits.some((c) => c.circuitNumber == null)) {
    next.circuits = foundCircuits;
    return next;
  }
  const byNo = new Map(foundCircuits.map((c) => [c.circuitNumber, c]));
  const merged = base.circuits.map((b) => {
    const f = byNo.get(b.circuitNumber);
    if (!f) return b;
    byNo.delete(b.circuitNumber);
    const row: Record<string, unknown> = { ...b };
    for (const [k, v] of Object.entries(f)) {
      if (v == null || (typeof v === "string" && !v.trim())) continue;
      row[k] = v;
    }
    return row as CertCircuitInput;
  });
  next.circuits = [...merged, ...byNo.values()].sort((a, b) => (a.circuitNumber ?? 0) - (b.circuitNumber ?? 0));
  return next;
}
