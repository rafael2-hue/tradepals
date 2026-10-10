import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";
import { isSignatureDataUrl } from "@/lib/cert-signature";
import {
  type CertType,
  type CertStatus,
  type CertOutcome,
  type CertRow,
  type CertEditFields,
} from "@/lib/certificates-types";

export type { CertType, CertStatus, CertOutcome, CertRow, CertEditFields, CertObservationInput } from "@/lib/certificates-types";
export { CERT_TYPE_META, CERT_STATUS_META, CERT_OUTCOME_META, OBSERVATION_CODE_META, certDisplayName, certTypeCode } from "@/lib/certificates-types";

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

const CERT_TYPES = ["eicr", "eic", "meiwc", "pat", "fire_alarm", "emergency_lighting", "ev_charger", "solar_pv", "battery_storage", "dno_notification"] as const;
function typeOf(certificate_type: string | null): CertType {
  return (CERT_TYPES as readonly string[]).includes(certificate_type ?? "") ? (certificate_type as CertType) : "eicr";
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

/** A certificate whose next-inspection date falls in the future (WEB-354). */
export type CertReinspection = { id: string; client: string; date: string };

/**
 * Certs with an upcoming re-inspection date (WEB-354) — plotted on the Schedule
 * alongside jobs. Scoped to the electrician's own certs like listCertificates.
 * `date_of_next_inspection` is a date-only string; filter to today-or-later.
 */
export async function listCertReinspections(ctx: AuthCtx): Promise<CertReinspection[]> {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await supabase
    .from("eicr_certificates")
    .select("id, client_name, installation_address, date_of_next_inspection")
    .eq("electrician_id", ctx.userId)
    .not("date_of_next_inspection", "is", null)
    .gte("date_of_next_inspection", today)
    .order("date_of_next_inspection", { ascending: true });
  return ((data ?? []) as {
    id: string;
    client_name: string | null;
    installation_address: string | null;
    date_of_next_inspection: string | null;
  }[])
    .map((c) => ({
      id: c.id,
      client: c.client_name?.trim() || c.installation_address?.trim() || "Certificate",
      date: (c.date_of_next_inspection ?? "").slice(0, 10),
    }))
    .filter((c) => c.date >= today);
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
  /** The inspector's drawn signature (PNG data URL) — signed on the web or the phone. */
  signature: string | null;
  // meta
  createdAt: string | null;
  completedAt: string | null;
};

const EDIT_COLUMNS =
  "id, status, certificate_number, certification_body, overall_condition, client_name, client_address, client_phone, client_email, installation_address, installation_description, installation_occupier, contractor_name, contractor_registration, contractor_phone, contractor_email, inspector_name, inspector_position, supply_type, earthing_type, reason_for_inspection, date_of_inspection, date_of_next_inspection, overall_comments, observations, circuits, type_data";

/** Editable field values for the cert editor (WEB-61), nulls coerced to "". */
export async function getCertEditFields(ctx: AuthCtx, id: string): Promise<CertEditFields | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("eicr_certificates")
    .select(EDIT_COLUMNS)
    .eq("id", id)
    .eq("electrician_id", ctx.userId)
    .maybeSingle();
  if (!data) return null;
  const r = data as Record<string, unknown>;
  const s = (k: string) => (r[k] == null ? "" : String(r[k]));
  const obs = Array.isArray(r.observations) ? (r.observations as Record<string, unknown>[]) : [];
  // WEB-429 — supply particulars live in type_data.supply (jsonb, no column).
  const supply =
    r.type_data && typeof r.type_data === "object" && (r.type_data as Record<string, unknown>).supply
      ? ((r.type_data as Record<string, unknown>).supply as Record<string, unknown>)
      : {};
  const sd = (k: string) => (supply[k] == null ? "" : String(supply[k]));
  return {
    status: s("status") || "in_progress",
    certificate_number: s("certificate_number"),
    certification_body: s("certification_body"),
    overall_condition: s("overall_condition"),
    client_name: s("client_name"),
    client_address: s("client_address"),
    client_phone: s("client_phone"),
    client_email: s("client_email"),
    installation_address: s("installation_address"),
    installation_description: s("installation_description"),
    installation_occupier: s("installation_occupier"),
    contractor_name: s("contractor_name"),
    contractor_registration: s("contractor_registration"),
    contractor_phone: s("contractor_phone"),
    contractor_email: s("contractor_email"),
    inspector_name: s("inspector_name"),
    inspector_position: s("inspector_position"),
    supply_type: s("supply_type"),
    earthing_type: s("earthing_type"),
    nominal_voltage: sd("nominal_voltage"),
    nominal_frequency: sd("nominal_frequency"),
    prospective_fault_current: sd("prospective_fault_current"),
    external_loop_impedance: sd("external_loop_impedance"),
    earthing_conductor_csa: sd("earthing_conductor_csa"),
    main_bonding_csa: sd("main_bonding_csa"),
    supply_polarity_confirmed: sd("supply_polarity_confirmed"),
    earthing_conductor_verified: sd("earthing_conductor_verified"),
    bonding_verified: sd("bonding_verified"),
    main_bonding_to: sd("main_bonding_to"),
    premises_type: sd("premises_type"),
    alterations_evidence: sd("alterations_evidence"),
    records_available: sd("records_available"),
    work_type: sd("work_type"),
    reason_for_inspection: s("reason_for_inspection"),
    date_of_inspection: s("date_of_inspection"),
    date_of_next_inspection: s("date_of_next_inspection"),
    overall_comments: s("overall_comments"),
    observations: obs.map((o) => ({
      code: String(o.code ?? ""),
      description: String(o.description ?? ""),
      location: String(o.location ?? ""),
      recommendation: String(o.recommendation ?? ""),
      rectified: o.rectified === true,
    })),
    circuits: (Array.isArray(r.circuits) ? (r.circuits as Record<string, unknown>[]) : []).map((c) => {
      const num = (k: string) => (c[k] == null || c[k] === "" ? undefined : Number(c[k]));
      return {
        circuitNumber: num("circuitNumber"),
        circuitDesignation: String(c.circuitDesignation ?? ""),
        pointsServed: num("pointsServed"),
        typeOfWiring: String(c.typeOfWiring ?? ""),
        referenceMethod: String(c.referenceMethod ?? ""),
        overcurrentDevice: String(c.overcurrentDevice ?? ""),
        overcurrentRating: num("overcurrentRating"),
        conductorSizeLive: String(c.conductorSizeLive ?? ""),
        conductorSizeCpc: String(c.conductorSizeCpc ?? ""),
        rcdPresent: Boolean(c.rcdPresent),
        rcdRating: num("rcdRating"),
        rcdTripTime: num("rcdTripTime"),
        continuityR1R2: num("continuityR1R2"),
        continuityR2: num("continuityR2"),
        insulationResistanceLN: num("insulationResistanceLN"),
        insulationResistanceLPE: num("insulationResistanceLPE"),
        zs: num("zs"),
        ipf: num("ipf"),
        ocpdType: String(c.ocpdType ?? ""),
        breakingCapacity: num("breakingCapacity"),
        maxZsPermitted: num("maxZsPermitted"),
        ringLine: num("ringLine"),
        ringNeutral: num("ringNeutral"),
        ringCpc: num("ringCpc"),
        testVoltage: num("testVoltage"),
        rcdButton: String(c.rcdButton ?? ""),
        afddButton: String(c.afddButton ?? ""),
        polarity: Boolean(c.polarity),
        observations: String(c.observations ?? ""),
      };
    }),
  };
}

export async function getCertificate(ctx: AuthCtx, id: string): Promise<CertDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("eicr_certificates").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  const r = data as Record<string, unknown>;
  const str = (k: string) => (typeof r[k] === "string" && (r[k] as string).trim() ? (r[k] as string) : null);
  const sigs = r.signatures && typeof r.signatures === "object" ? (r.signatures as Record<string, unknown>) : {};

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
    signature: isSignatureDataUrl(sigs.inspector) ? sigs.inspector : null,
    createdAt: str("created_at"),
    completedAt: str("completed_at"),
  };
}

/** Read a specialist certificate's `type_data` payload (WEB-298). Header fields
 *  come from getCertEditFields; this returns the type-specific details + tables. */
export async function getSpecialistCertData(
  ctx: AuthCtx,
  id: string,
): Promise<import("@/lib/specialist-certs").SpecialistTypeData> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("eicr_certificates")
    .select("type_data")
    .eq("id", id)
    .eq("electrician_id", ctx.userId)
    .maybeSingle();
  return (data?.type_data as import("@/lib/specialist-certs").SpecialistTypeData) ?? {};
}
