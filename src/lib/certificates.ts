import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";
import {
  type CertType,
  type CertStatus,
  type CertOutcome,
  type CertRow,
} from "@/lib/certificates-types";

export type { CertType, CertStatus, CertOutcome, CertRow } from "@/lib/certificates-types";
export { CERT_TYPE_META, CERT_STATUS_META, CERT_OUTCOME_META, OBSERVATION_CODE_META } from "@/lib/certificates-types";

/**
 * Certificates server layer (WEB-41) — the desk view over `eicr_certificates`
 * (EICR / EIC / MEIWC). Read-only v1; scoping mirrors the app's
 * `loadEICRCertificates` (the electrician's own certs, newest first). The full
 * BS 7671 editor, templates and scan-import are deliberate follow-ups.
 */

type CertListRowDb = {
  id: string;
  job_id: string | null;
  status: string | null;
  certificate_type: string | null;
  certificate_number: string | null;
  client_name: string | null;
  installation_address: string | null;
  date_of_inspection: string | null;
  overall_condition: string | null;
  created_at: string | null;
};

const LIST_SELECT =
  "id, job_id, status, certificate_type, certificate_number, client_name, installation_address, date_of_inspection, overall_condition, created_at";

function typeOf(certificate_type: string | null): CertType {
  return certificate_type === "eic" || certificate_type === "meiwc" ? certificate_type : "eicr";
}
function statusOf(status: string | null): CertStatus {
  return status === "completed" ? "completed" : "in_progress";
}
function outcomeOf(overall_condition: string | null): CertOutcome | null {
  return overall_condition === "satisfactory" || overall_condition === "unsatisfactory"
    ? overall_condition
    : null;
}

export async function listCertificates(ctx: AuthCtx): Promise<CertRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("eicr_certificates")
    .select(LIST_SELECT)
    .eq("electrician_id", ctx.userId)
    .order("created_at", { ascending: false });

  return ((data ?? []) as CertListRowDb[]).map((r) => ({
    id: r.id,
    client: r.client_name?.trim() || r.installation_address?.trim() || "Untitled",
    address: r.installation_address,
    type: typeOf(r.certificate_type),
    status: statusOf(r.status),
    outcome: outcomeOf(r.overall_condition),
    certificateNumber: r.certificate_number,
    jobId: r.job_id,
    inspectionDate: r.date_of_inspection,
    createdAt: r.created_at,
  }));
}

export type CertObservation = {
  code?: string;
  description?: string;
  location?: string;
  recommendation?: string;
};

export type CertDetail = {
  id: string;
  type: CertType;
  status: CertStatus;
  outcome: CertOutcome | null;
  certificateNumber: string | null;
  certificationBody: string | null;
  jobId: string | null;
  // client + installation
  clientName: string | null;
  clientAddress: string | null;
  installationAddress: string | null;
  installationDescription: string | null;
  // contractor
  contractorName: string | null;
  contractorRegistration: string | null;
  // supply summary
  supplyType: string | null;
  earthingType: string | null;
  // dates
  inspectionDate: string | null;
  nextInspectionDate: string | null;
  // outcome
  overallComments: string | null;
  // data
  circuitCount: number;
  observations: CertObservation[];
  // declaration
  inspectorName: string | null;
  // meta
  createdAt: string | null;
  completedAt: string | null;
};

export async function getCertificate(ctx: AuthCtx, id: string): Promise<CertDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("eicr_certificates").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  const r = data as Record<string, unknown>;
  const str = (k: string) => (typeof r[k] === "string" && (r[k] as string).trim() ? (r[k] as string) : null);

  return {
    id: r.id as string,
    type: typeOf(str("certificate_type")),
    status: statusOf(str("status")),
    outcome: outcomeOf(str("overall_condition")),
    certificateNumber: str("certificate_number"),
    certificationBody: str("certification_body"),
    jobId: str("job_id"),
    clientName: str("client_name"),
    clientAddress: str("client_address"),
    installationAddress: str("installation_address"),
    installationDescription: str("installation_description"),
    contractorName: str("contractor_name"),
    contractorRegistration: str("contractor_registration"),
    supplyType: str("supply_type"),
    earthingType: str("earthing_type"),
    inspectionDate: str("date_of_inspection"),
    nextInspectionDate: str("date_of_next_inspection"),
    overallComments: str("overall_comments"),
    circuitCount: Array.isArray(r.circuits) ? (r.circuits as unknown[]).length : 0,
    observations: Array.isArray(r.observations) ? (r.observations as CertObservation[]) : [],
    inspectorName: str("inspector_name"),
    createdAt: str("created_at"),
    completedAt: str("completed_at"),
  };
}
