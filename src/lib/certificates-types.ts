/** Client-safe certificate types (WEB-41). Mirrors the app's EICR/EIC/MEIWC model. */
export type CertType = "eicr" | "eic" | "meiwc";
export type CertStatus = "in_progress" | "completed";
export type CertOutcome = "satisfactory" | "unsatisfactory";

export const CERT_TYPE_META: Record<CertType, { label: string; full: string; tone: string }> = {
  eicr: { label: "EICR", full: "Electrical Installation Condition Report", tone: "bg-brand-50 text-brand-700" },
  eic: { label: "EIC", full: "Electrical Installation Certificate", tone: "bg-violet-50 text-violet-700" },
  meiwc: { label: "MEIWC", full: "Minor Electrical Installation Works Certificate", tone: "bg-sky-50 text-sky-700" },
};

export const CERT_STATUS_META: Record<CertStatus, { label: string; tone: string }> = {
  in_progress: { label: "In progress", tone: "bg-amber-50 text-amber-700" },
  completed: { label: "Completed", tone: "bg-green-50 text-green-700" },
};

export const CERT_OUTCOME_META: Record<CertOutcome, { label: string; tone: string }> = {
  satisfactory: { label: "Satisfactory", tone: "bg-green-50 text-green-700" },
  unsatisfactory: { label: "Unsatisfactory", tone: "bg-red-50 text-red-700" },
};

/** EICR observation/defect codes (BS 7671) and their severity tone. */
export const OBSERVATION_CODE_META: Record<string, { tone: string }> = {
  C1: { tone: "bg-red-50 text-red-700" },
  C2: { tone: "bg-orange-50 text-orange-700" },
  C3: { tone: "bg-amber-50 text-amber-700" },
  FI: { tone: "bg-violet-50 text-violet-700" },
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
};

/** Per-circuit inspection-schedule row (WEB-61). Mirrors the app's EICRCircuit
 *  camelCase keys so the JSONB round-trips with the app. */
export type CertCircuitInput = {
  circuitNumber?: number;
  circuitDesignation: string;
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
  reason_for_inspection: string;
  date_of_inspection: string;
  date_of_next_inspection: string;
  overall_comments: string;
  observations: CertObservationInput[];
  circuits: CertCircuitInput[];
};
