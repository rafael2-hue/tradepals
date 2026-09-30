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
  CERT_TYPE_META,
  CIRCUIT_COLUMNS,
  type CertCircuitInput,
  type CertEditFields,
  type CertType,
} from "@/lib/certificates-types";

/** The certificate types Capture fills — the three with a Schedule of Test Results. */
export const CAPTURE_CERT_TYPES = ["eicr", "eic", "meiwc"] as const satisfies readonly CertType[];
export type CaptureCertType = (typeof CAPTURE_CERT_TYPES)[number];

export function isCaptureCertType(v: unknown): v is CaptureCertType {
  return typeof v === "string" && (CAPTURE_CERT_TYPES as readonly string[]).includes(v);
}

export const CAPTURE_CERT_OPTIONS = CAPTURE_CERT_TYPES.map((t) => ({
  value: t,
  label: CERT_TYPE_META[t].label,
  full: CERT_TYPE_META[t].full,
}));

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

export type CaptureFieldDef = { key: keyof CertEditFields; label: string; type?: "text" | "date" | "select"; full?: boolean };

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
      { key: "date_of_inspection", label: "Date of inspection", type: "date" },
      { key: "installation_address", label: "Installation address", full: true },
      { key: "installation_description", label: "Description", full: true },
    ],
  },
  {
    id: "supply",
    title: "Supply and earthing",
    hint: "The supply characteristics and main protective conductors.",
    fields: [
      { key: "earthing_type", label: "Earthing arrangement" },
      { key: "supply_type", label: "Live conductors" },
      { key: "nominal_voltage", label: "Nominal voltage (V)" },
      { key: "nominal_frequency", label: "Frequency (Hz)" },
      { key: "external_loop_impedance", label: "Ze (Ω)" },
      { key: "prospective_fault_current", label: "Ipf (kA)" },
      { key: "earthing_conductor_csa", label: "Earthing conductor" },
      { key: "main_bonding_csa", label: "Main bonding" },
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
    fields: [{ key: "overall_condition", label: "Overall condition", type: "select" }],
  },
];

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
