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
