/** Client-safe certificate types (WEB-41). EICR/EIC/MEIWC mirror the app's model;
 *  the specialist types (WEB-298) store their data in the `type_data` jsonb column. */
export type CertType =
  | "eicr"
  | "eic"
  | "meiwc"
  | "pat"
  | "fire_alarm"
  | "emergency_lighting"
  | "ev_charger"
  | "solar_pv"
  | "battery_storage"
  | "dno_notification";
export type CertStatus = "in_progress" | "completed";
export type CertOutcome = "satisfactory" | "unsatisfactory";

import type { StatusKind } from "@/lib/status";

export const CERT_TYPE_META: Record<CertType, { label: string; full: string }> = {
  eicr: { label: "EICR", full: "Electrical Installation Condition Report" },
  eic: { label: "EIC", full: "Electrical Installation Certificate" },
  meiwc: { label: "MEIWC", full: "Minor Electrical Installation Works Certificate" },
  pat: { label: "PAT", full: "Portable Appliance Inspection & Test Report" },
  fire_alarm: { label: "Fire alarm", full: "Fire Detection & Fire Alarm System Certificate (BS 5839-1)" },
  emergency_lighting: { label: "Em. lighting", full: "Emergency Lighting Certificate (BS 5266-1)" },
  ev_charger: { label: "EV charger", full: "Electric Vehicle Charging Installation Certificate" },
  solar_pv: { label: "Solar PV", full: "Solar Photovoltaic Installation Certificate (BS 7671 · MCS)" },
  battery_storage: { label: "Battery storage", full: "Electrical Energy Storage System Certificate (BS 7671 · IET CoP)" },
  dno_notification: { label: "G98/G99 DNO", full: "DNO Connection Notification (EREC G98 / G99)" },
};

/**
 * The certificate categories — the ONE grouping every "pick a certificate" surface
 * uses (Capture's picker, the New certificate menu, the Tools catalog). Every CertType
 * sits in exactly one category; the check below fails the build if one is left out.
 */
export type CertCategoryId = "electrical" | "testing" | "fire_safety" | "renewables";
export type CertCategory = { id: CertCategoryId; label: string; types: readonly CertType[] };

export const CERT_CATEGORIES = [
  { id: "electrical", label: "Electrical installation", types: ["eicr", "eic", "meiwc"] },
  { id: "testing", label: "Testing", types: ["pat"] },
  { id: "fire_safety", label: "Fire and safety", types: ["fire_alarm", "emergency_lighting"] },
  { id: "renewables", label: "Renewables and EV", types: ["ev_charger", "solar_pv", "battery_storage", "dno_notification"] },
] as const satisfies readonly CertCategory[];

// Compile-time: every CertType is in a category.
type CategorisedCertType = (typeof CERT_CATEGORIES)[number]["types"][number];
const EVERY_TYPE_CATEGORISED: Exclude<CertType, CategorisedCertType> extends never ? true : never = true;
void EVERY_TYPE_CATEGORISED;

/** A certificate type's short name + one-line description, for pickers. */
export const CERT_TYPE_PICK: Record<CertType, { name: string; blurb: string }> = {
  eicr: { name: "EICR", blurb: "Condition report on an existing installation" },
  eic: { name: "EIC", blurb: "New installation, addition or new circuit" },
  meiwc: { name: "Minor Works", blurb: "Small job that doesn't add a circuit" },
  pat: { name: "PAT", blurb: "Portable appliance inspection and test" },
  fire_alarm: { name: "Fire alarm", blurb: "Fire detection and alarm (BS 5839-1)" },
  emergency_lighting: { name: "Emergency lighting", blurb: "Emergency lighting (BS 5266-1)" },
  ev_charger: { name: "EV charger", blurb: "Electric vehicle charge point" },
  solar_pv: { name: "Solar PV", blurb: "Solar photovoltaic installation" },
  battery_storage: { name: "Battery storage", blurb: "Battery energy storage system" },
  dno_notification: { name: "G98/G99 DNO", blurb: "Tell the DNO about a generator or battery" },
};

export function certCategoryOf(type: CertType): CertCategory {
  return CERT_CATEGORIES.find((c) => (c.types as readonly CertType[]).includes(type)) ?? CERT_CATEGORIES[0];
}

/** WEB-435 — a readable per-type reference token: the CertType key with underscores
 *  stripped, uppercased (e.g. `eicr → EICR`, `solar_pv → SOLARPV`). Used as the prefix
 *  of an auto-generated certificate number `{TYPE}-{YYYY}-{4 digits}`. */
export function certTypeCode(type: CertType): string {
  return type.replace(/_/g, "").toUpperCase();
}

/** WEB-435 — mint a fresh certificate reference `{TYPE}-{YYYY}-{4 digits}`
 *  (e.g. `EICR-2026-4821`). Stamped into `certificate_number` at creation on BOTH
 *  create paths — the NewCertificateMenu server action (`createEmptyCertificate`) AND
 *  the Tools-tile `/dashboard/certificates/new` deep link — so every new cert already
 *  carries its number. Shared here so the two paths can't drift out of sync. */
export function newCertReference(type: CertType): string {
  return `${certTypeCode(type)}-${new Date().getFullYear()}-${1000 + Math.floor(Math.random() * 9000)}`;
}

/** WEB-435 — the certificate's human display name used everywhere (list · editor · the
 *  `/pdf/certificate/[id]` <title>, which sets the browser Save-as filename):
 *  `{certificate_number} – {type label}`. Falls back to just the type label for legacy
 *  certs created before numbers were auto-stamped. */
export function certDisplayName(certificateNumber: string | null | undefined, type: CertType): string {
  const num = certificateNumber?.trim();
  const label = CERT_TYPE_META[type].label;
  return num ? `${num} – ${label}` : label;
}

export const CERT_STATUS_META: Record<CertStatus, { label: string; kind: StatusKind }> = {
  in_progress: { label: "In progress", kind: "in_progress" },
  completed: { label: "Completed", kind: "done" },
};

export const CERT_OUTCOME_META: Record<CertOutcome, { label: string; kind: StatusKind }> = {
  satisfactory: { label: "Satisfactory", kind: "done" },
  unsatisfactory: { label: "Unsatisfactory", kind: "failed" },
};

/** EICR observation/defect classification codes, severity tone + meaning
 *  (IET Guidance Note 3, 2022 — the wording the inspector records against). */
export const OBSERVATION_CODE_META: Record<string, { tone: string; meaning: string }> = {
  C1: { tone: "bg-red-50 text-red-700", meaning: "Danger present. Risk of injury. Immediate remedial action required." },
  C2: { tone: "bg-orange-50 text-orange-700", meaning: "Potentially dangerous. Urgent remedial action required." },
  C3: { tone: "bg-amber-50 text-amber-700", meaning: "Improvement recommended." },
  FI: { tone: "bg-violet-50 text-violet-700", meaning: "Further investigation required without delay." },
};

export type CertRow = {
  id: string;
  client: string;
  address: string | null;
  type: CertType;
  status: CertStatus;
  outcome: CertOutcome | null;
  certificateNumber: string | null;
  jobId: string | null;
  inspectionDate: string | null;
  createdAt: string | null;
};

/** BS 7671 observation/defect codes (severity order). */
export const OBSERVATION_CODES = ["C1", "C2", "C3", "FI"] as const;

export type CertObservationInput = {
  code: string;
  description: string;
  location: string;
  recommendation: string;
  /** Put right on the day: printed as rectified, not as an open defect. */
  rectified?: boolean;
  /** Capture only, never saved: the code is the AI's suggestion, still to be confirmed. */
  suggested?: boolean;
};

/** Per-circuit inspection-schedule row (WEB-61). Mirrors the app's EICRCircuit
 *  camelCase keys so the JSONB round-trips with the app. */
export type CertCircuitInput = {
  circuitNumber?: number;
  circuitDesignation: string;
  /** "Number of points served" on the schedule. */
  pointsServed?: number;
  typeOfWiring: string;
  referenceMethod: string;
  overcurrentDevice: string;
  overcurrentRating?: number;
  conductorSizeLive: string;
  conductorSizeCpc: string;
  rcdPresent: boolean;
  rcdRating?: number;
  rcdTripTime?: number;
  continuityR1R2?: number;
  continuityR2?: number;
  insulationResistanceLN?: number;
  insulationResistanceLPE?: number;
  zs?: number;
  ipf?: number;
  // WEB-445 — the remaining Generic Schedule of Test Results columns the PDF renders.
  // Previously had no field, so those columns always printed blank. Additive on the
  // `circuits` jsonb (no migration; the mobile app ignores unknown keys).
  ocpdType: string; // protective device "type" (B/C/D)
  breakingCapacity?: number; // kA
  maxZsPermitted?: number; // Ω
  ringLine?: number; // ring final r₁ (line)
  ringNeutral?: number; // ring final rₙ (neutral)
  ringCpc?: number; // ring final r₂ (cpc)
  testVoltage?: number; // insulation-resistance test voltage (V)
  rcdButton: string; // RCD test button operation (✓ / N/A)
  afddButton: string; // manual AFDD test button operation (✓ / N/A)
  polarity: boolean;
  observations: string;
};

/** The editable subset of a certificate the web editor writes (WEB-61). The
 *  full circuit/inspection-schedule table + scan import + PDF stay as follow-ups. */
export type CertEditFields = {
  status: string;
  certificate_number: string;
  certification_body: string;
  overall_condition: string;
  client_name: string;
  client_address: string;
  client_phone: string;
  client_email: string;
  installation_address: string;
  installation_description: string;
  installation_occupier: string;
  contractor_name: string;
  contractor_registration: string;
  contractor_phone: string;
  contractor_email: string;
  inspector_name: string;
  inspector_position: string;
  supply_type: string;
  earthing_type: string;
  // WEB-429 — supply particulars + main protective conductors (BS 7671 "Supply
  // characteristics" + "Particulars of installation" panels). Stored in type_data.supply
  // (no new columns), so the official EICR/EIC forms fill these boxes instead of blanks.
  nominal_voltage: string;
  nominal_frequency: string;
  prospective_fault_current: string;
  external_loop_impedance: string;
  earthing_conductor_csa: string;
  main_bonding_csa: string;
  // The form's tick boxes and choices (yes / no, one of, several of). Stored with the
  // supply particulars in type_data.supply, so the form ticks them instead of leaving
  // them blank and Capture's edit sheet can change them. Values: see FORM_CHOICES.
  supply_polarity_confirmed: string;
  earthing_conductor_verified: string;
  bonding_verified: string;
  main_bonding_to: string;
  premises_type: string;
  alterations_evidence: string;
  records_available: string;
  work_type: string;
  reason_for_inspection: string;
  date_of_inspection: string;
  date_of_next_inspection: string;
  overall_comments: string;
  observations: CertObservationInput[];
  circuits: CertCircuitInput[];
};

/** WEB-429 — CertEditFields keys persisted inside `type_data.supply` (jsonb, no column).
 *  Read back by getCertEditFields, written by saveCertificate, rendered by CertForms. */
export const SUPPLY_PARTICULAR_KEYS = [
  "nominal_voltage",
  "nominal_frequency",
  "prospective_fault_current",
  "external_loop_impedance",
  "earthing_conductor_csa",
  "main_bonding_csa",
  "supply_polarity_confirmed",
  "earthing_conductor_verified",
  "bonding_verified",
  "main_bonding_to",
  "premises_type",
  "alterations_evidence",
  "records_available",
  "work_type",
] as const satisfies readonly (keyof CertEditFields)[];

/** The answers a choice box takes. `multi` boxes store a comma list of values. */
export type FormChoice = { options: { value: string; label: string }[]; multi?: boolean };
const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];
export const FORM_CHOICES: Partial<Record<keyof CertEditFields, FormChoice>> = {
  earthing_type: {
    options: ["TN-S", "TN-C-S", "TT", "TN-C", "IT"].map((v) => ({ value: v, label: v })),
  },
  supply_type: {
    options: ["1-phase 2-wire", "2-phase 3-wire", "3-phase 3-wire", "3-phase 4-wire", "DC"].map((v) => ({ value: v, label: v })),
  },
  overall_condition: {
    options: [
      { value: "satisfactory", label: "Satisfactory" },
      { value: "unsatisfactory", label: "Unsatisfactory" },
    ],
  },
  supply_polarity_confirmed: { options: YES_NO },
  earthing_conductor_verified: { options: YES_NO },
  bonding_verified: { options: YES_NO },
  records_available: { options: YES_NO },
  alterations_evidence: { options: [...YES_NO, { value: "not_apparent", label: "Not apparent" }] },
  premises_type: {
    options: [
      { value: "domestic", label: "Domestic" },
      { value: "commercial", label: "Commercial" },
      { value: "industrial", label: "Industrial" },
      { value: "other", label: "Other" },
    ],
  },
  work_type: {
    options: [
      { value: "new", label: "New installation" },
      { value: "addition", label: "Addition" },
      { value: "alteration", label: "Alteration" },
    ],
  },
  main_bonding_to: {
    multi: true,
    options: [
      { value: "water", label: "Water" },
      { value: "gas", label: "Gas" },
      { value: "oil", label: "Oil" },
      { value: "steel", label: "Structural steel" },
      { value: "lightning", label: "Lightning protection" },
      { value: "other", label: "Other" },
    ],
  },
};

/** Is `option` chosen in a choice box's stored value? Case-insensitive; multi = comma list. */
export function choiceHas(value: string | null | undefined, option: string): boolean {
  if (!value) return false;
  const want = choiceNorm(option);
  if (choiceNorm(value) === want) return true; // "AC, 1-phase, 2-wire" is "1-phase 2-wire"
  return String(value)
    .split(",")
    .some((v) => choiceNorm(v) === want);
}

/** Compare answers the way a person would: "TN-C-S (PME)" = "TN-C-S", "AC, 1-phase, 2-wire" = "1-phase 2-wire". */
function choiceNorm(v: string): string {
  return v
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]/g, "")
    .replace(/^ac(?=\d)/, "");
}

// WEB-445 — the full Generic Schedule of Test Results, one column per field the
// PDF (`TestResultsSchedule` in cert-pdf/CertForms.tsx) renders, in the official
// form's order. Shared by the certificate editor's wide grid and Capture's review
// table, so the two can't disagree on labels or column order.
export type CircuitColumnKind = "text" | "num" | "bool";
export const CIRCUIT_COLUMNS: { key: keyof CertCircuitInput; label: string; kind: CircuitColumnKind; w: string }[] = [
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
  { key: "pointsServed", label: "Points", kind: "num", w: "w-16" },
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
