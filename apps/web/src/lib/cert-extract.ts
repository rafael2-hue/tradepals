/**
 * Shared certificate-extraction pieces — the JSON shape Gemini is asked to return and
 * the parser that turns its reply into editor fields. Used by BOTH the certificate
 * editor's autofill (`certificates/actions.ts`) and Capture (`capture/actions.ts`).
 *
 * This is deliberately NOT a "use server" file: a server-action module may only export
 * async functions, so the constants + sync parser live here and both action files
 * import them. One schema, one parser — the two AI surfaces can't drift apart.
 */
import {
  SUPPLY_PARTICULAR_KEYS,
  type CertEditFields,
  type CertObservationInput,
  type CertCircuitInput,
} from "@/lib/certificates-types";

/** The header + observations part of the extraction shape (everything but circuits). */
export const CERT_HEADER_JSON_FIELDS =
  '"certificate_number": string, "certification_body": string, "overall_condition": "satisfactory"|"unsatisfactory", "client_name": string, "client_address": string, "installation_address": string, "installation_description": string, "contractor_name": string, "contractor_registration": string, "inspector_name": string, "supply_type": string, "earthing_type": string, "date_of_inspection": "YYYY-MM-DD", "date_of_next_inspection": "YYYY-MM-DD", "overall_comments": string, "observations": [{"code": "C1"|"C2"|"C3"|"FI", "description": string, "location": string, "recommendation": string}]';

/** One Schedule of Test Results row, in the official form's column vocabulary. */
export const CIRCUIT_ROW_JSON_SHAPE =
  '{"circuitNumber": number, "circuitDesignation": string, "pointsServed": number (number of points served), "overcurrentDevice": string (protective device BS EN no.), "ocpdType": string (B/C/D), "overcurrentRating": number (amps), "breakingCapacity": number (kA), "rcdPresent": boolean, "rcdRating": number (mA), "maxZsPermitted": number (ohms), "referenceMethod": string, "conductorSizeLive": string (mm2), "conductorSizeCpc": string (mm2), "ringLine": number, "ringNeutral": number, "ringCpc": number, "continuityR1R2": number, "continuityR2": number, "testVoltage": number (volts), "insulationResistanceLN": number (Mohms, live-live), "insulationResistanceLPE": number (Mohms, live-earth), "polarity": boolean, "zs": number (ohms, measured), "rcdTripTime": number (ms), "rcdButton": string, "afddButton": string, "observations": string}';

/** The full extraction shape the certificate editor's autofill asks for. */
export const CERT_EXTRACT_JSON_SHAPE = `{${CERT_HEADER_JSON_FIELDS}, "circuits": [${CIRCUIT_ROW_JSON_SHAPE}]}`;

/** Top-level text keys the parser copies across when the model returns them. */
const TEXT_KEYS = [
  "certificate_number",
  "certification_body",
  "overall_condition",
  "client_name",
  "client_address",
  "installation_address",
  "installation_description",
  "contractor_name",
  "contractor_registration",
  "inspector_name",
  "supply_type",
  "earthing_type",
  "reason_for_inspection",
  "date_of_inspection",
  "date_of_next_inspection",
  "overall_comments",
  // WEB-429 supply particulars — Capture asks for these; the editor's prompt doesn't,
  // so for the editor they simply never arrive.
  ...SUPPLY_PARTICULAR_KEYS,
] as const satisfies readonly (keyof CertEditFields)[];

/**
 * A reading off a photo → a number, or undefined when there isn't one. Models return
 * readings as they appear on paper ("0.62Ω", ">200", "1,000"), and `Number()` on those
 * is NaN — which then sat in the editor as a broken value. Strip to the digits first;
 * an empty remainder ("N/A", "—") is "no reading", never 0.
 */
function num(v: unknown): number | undefined {
  if (v == null || v === "") return undefined;
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  const s = String(v).replace(/[^0-9.\-]/g, "");
  if (!s || s === "." || s === "-") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

/** `Boolean("false")` is true — read the model's yes/no words instead. */
function bool(v: unknown): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  return typeof v === "string" && /^(true|yes|y|pass|ok|✓|✔)$/i.test(v.trim());
}

/** Shared parse of a Gemini cert-extraction payload → the editable field subset. */
export function parseCertEditFields(parsed: Record<string, unknown>): Partial<CertEditFields> {
  const str = (k: string) =>
    typeof parsed[k] === "string" && (parsed[k] as string).trim() ? (parsed[k] as string).trim() : undefined;
  const fields: Partial<CertEditFields> = {};
  for (const k of TEXT_KEYS) {
    const v = str(k);
    if (v !== undefined) (fields as Record<string, unknown>)[k] = v;
  }
  if (Array.isArray(parsed.observations)) {
    fields.observations = (parsed.observations as Record<string, unknown>[]).map((o): CertObservationInput => ({
      code: String(o.code ?? ""),
      description: String(o.description ?? ""),
      location: String(o.location ?? ""),
      recommendation: String(o.recommendation ?? ""),
      ...(bool(o.rectified) ? { rectified: true } : {}),
      ...(bool(o.suggested) ? { suggested: true } : {}),
    }));
  }
  if (Array.isArray(parsed.circuits)) {
    fields.circuits = (parsed.circuits as Record<string, unknown>[]).map((c): CertCircuitInput => ({
      circuitNumber: num(c.circuitNumber),
      circuitDesignation: String(c.circuitDesignation ?? ""),
      pointsServed: num(c.pointsServed),
      typeOfWiring: String(c.typeOfWiring ?? ""),
      referenceMethod: String(c.referenceMethod ?? ""),
      overcurrentDevice: String(c.overcurrentDevice ?? ""),
      overcurrentRating: num(c.overcurrentRating),
      conductorSizeLive: String(c.conductorSizeLive ?? ""),
      conductorSizeCpc: String(c.conductorSizeCpc ?? ""),
      rcdPresent: bool(c.rcdPresent),
      rcdRating: num(c.rcdRating),
      rcdTripTime: num(c.rcdTripTime),
      continuityR1R2: num(c.continuityR1R2),
      continuityR2: num(c.continuityR2),
      insulationResistanceLN: num(c.insulationResistanceLN),
      insulationResistanceLPE: num(c.insulationResistanceLPE),
      zs: num(c.zs),
      ipf: num(c.ipf),
      ocpdType: String(c.ocpdType ?? ""),
      breakingCapacity: num(c.breakingCapacity),
      maxZsPermitted: num(c.maxZsPermitted),
      ringLine: num(c.ringLine),
      ringNeutral: num(c.ringNeutral),
      ringCpc: num(c.ringCpc),
      testVoltage: num(c.testVoltage),
      rcdButton: String(c.rcdButton ?? ""),
      afddButton: String(c.afddButton ?? ""),
      polarity: bool(c.polarity),
      observations: String(c.observations ?? ""),
    }));
  }
  return fields;
}
