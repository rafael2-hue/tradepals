/**
 * Specialist certificate specs (WEB-298) — PAT, fire alarm (BS 5839-1), emergency
 * lighting (BS 5266-1), EV charger. These reuse the shared cert header columns
 * (client / installation / dates / contractor / inspector) and store their
 * type-specific detail fields + repeating tables in the `type_data` jsonb column.
 *
 * One spec drives both the editor and the PDF. Field sets follow the key data of
 * each standard's model certificate — the certifying electrician confirms against
 * the current published form.
 */
import type { CertType } from "@/lib/certificates-types";

export type SpecialistCertType = "pat" | "fire_alarm" | "emergency_lighting" | "ev_charger";

export type SpecField = {
  key: string;
  label: string;
  type?: "text" | "textarea" | "date" | "number" | "select";
  options?: string[];
};
export type SpecColumn = { key: string; label: string };
export type SpecTable = { key: string; label: string; columns: SpecColumn[] };

export type SpecialistSpec = {
  type: SpecialistCertType;
  /** Type-specific single fields, stored in type_data.details. */
  details: SpecField[];
  /** Repeating tables (appliance register, device schedule…), stored in type_data.tables. */
  tables: SpecTable[];
  /** Model declaration printed on the PDF. */
  declaration: string;
};

export type SpecialistTypeData = {
  details?: Record<string, string>;
  tables?: Record<string, Array<Record<string, string>>>;
};

export const SPECIALIST_TYPES: SpecialistCertType[] = ["pat", "fire_alarm", "emergency_lighting", "ev_charger"];

export function isSpecialistType(t: CertType): t is SpecialistCertType {
  return (SPECIALIST_TYPES as string[]).includes(t);
}

export const SPECIALIST_SPECS: Record<SpecialistCertType, SpecialistSpec> = {
  pat: {
    type: "pat",
    details: [
      { key: "activity", label: "Activity", type: "select", options: ["User check", "Formal visual inspection", "Combined inspection & test"] },
      { key: "test_instrument", label: "Test instrument / serial" },
      { key: "overall_result", label: "Overall result", type: "select", options: ["Satisfactory", "Unsatisfactory"] },
      { key: "next_test_date", label: "Recommended retest date", type: "date" },
    ],
    tables: [
      {
        key: "appliances",
        label: "Equipment register",
        columns: [
          { key: "appliance", label: "Appliance" },
          { key: "location", label: "Location" },
          { key: "asset_id", label: "Asset ID" },
          { key: "class", label: "Class (I/II)" },
          { key: "visual", label: "Visual" },
          { key: "earth", label: "Earth cont. (Ω)" },
          { key: "insulation", label: "Insulation (MΩ)" },
          { key: "polarity", label: "Polarity" },
          { key: "functional", label: "Functional" },
          { key: "result", label: "Result" },
        ],
      },
    ],
    declaration:
      "The equipment listed above has been inspected and, where applicable, tested in accordance with the IET Code of Practice for In-Service Inspection and Testing of Electrical Equipment. Typical limits: earth continuity (Class I) ≤ 0.1 Ω plus the lead; insulation resistance at 500 V d.c. ≥ 1.0 MΩ (Class I) / ≥ 2.0 MΩ (Class II) — confirm against your edition's tables.",
  },
  fire_alarm: {
    type: "fire_alarm",
    details: [
      { key: "standard", label: "Standard", type: "select", options: ["BS 5839-1 (commercial)", "BS 5839-6 (dwellings)"] },
      { key: "purpose", label: "Certificate purpose", type: "select", options: ["Design", "Installation", "Commissioning", "Acceptance", "Verification"] },
      { key: "system_category", label: "Category (BS 5839-1)", type: "select", options: ["M", "L1", "L2", "L3", "L4", "L5", "P1", "P2"] },
      { key: "grade", label: "Grade (BS 5839-6)", type: "select", options: ["A", "C", "D1", "D2", "F1", "F2"] },
      { key: "ld_category", label: "Category (BS 5839-6)", type: "select", options: ["LD1", "LD2", "LD3", "PD1", "PD2"] },
      { key: "number_of_zones", label: "Number of zones", type: "number" },
      { key: "standby_supply", label: "Standby supply (Ah / hours)" },
      { key: "cause_effect", label: "Cause & effect verified", type: "select", options: ["Yes", "No", "N/A"] },
      { key: "variations", label: "Variations from the standard", type: "textarea" },
    ],
    tables: [
      {
        key: "devices",
        label: "Zones & devices",
        columns: [
          { key: "zone", label: "Zone" },
          { key: "device", label: "Device type" },
          { key: "location", label: "Location" },
          { key: "function", label: "Function test" },
          { key: "result", label: "Result" },
        ],
      },
    ],
    declaration:
      "The fire detection and fire alarm system described above has been designed, installed and/or commissioned (as applicable) in accordance with BS 5839-1 (commercial) or BS 5839-6 (dwellings) as stated, other than the variations recorded. BS 5839-1: M (manual) · L1–L5 (life) · P1–P2 (property). BS 5839-6 grades A/C/D1/D2/F1/F2, categories LD1–LD3 / PD1–PD2.",
  },
  emergency_lighting: {
    type: "emergency_lighting",
    details: [
      { key: "purpose", label: "Certificate type", type: "select", options: ["Completion (new installation)", "Periodic inspection & test"] },
      { key: "mode", label: "Operating mode", type: "select", options: ["Non-maintained", "Non-maintained + maintained signs", "Maintained", "Combined"] },
      { key: "rated_duration", label: "Rated duration", type: "select", options: ["1 hour", "3 hours"] },
      { key: "test_performed", label: "Test performed", type: "select", options: ["Full rated duration (annual)", "Short function (monthly)"] },
      { key: "auto_test", label: "Automatic test system", type: "select", options: ["Yes (BS EN 62034)", "No"] },
      { key: "variations", label: "Variations from BS 5266-1", type: "textarea" },
    ],
    tables: [
      {
        key: "luminaires",
        label: "Luminaire schedule",
        columns: [
          { key: "ref", label: "Location / ref" },
          { key: "type", label: "Type" },
          { key: "duration", label: "Duration test (h)" },
          { key: "result", label: "Result" },
        ],
      },
    ],
    declaration:
      "The emergency lighting installation described above complies with BS 5266-1:2016 (with BS EN 1838 and BS EN 50172), other than the variations stated. Duration: 3 h where premises may be occupied by people unfamiliar with them or where a sleeping/reoccupation risk applies; 1 h only where premises are evacuated immediately on failure and not reoccupied until batteries recharge. Test: monthly function test + annual full-duration test.",
  },
  ev_charger: {
    type: "ev_charger",
    details: [
      { key: "make_model", label: "Charge point make / model" },
      { key: "rating", label: "Rating (A / kW)" },
      { key: "connector", label: "Connector type", type: "select", options: ["Type 2 (BS EN 62196-2)", "Type 1", "Tethered", "Socket-outlet (BS 1363 / 60309)"] },
      { key: "mode", label: "Charging mode", type: "select", options: ["Mode 3", "Mode 4", "Mode 2"] },
      { key: "earthing", label: "Earthing / PME protection", type: "select", options: ["TT (dedicated electrode ≤ 200 Ω)", "Open-PEN device (722.411.4.1)", "TN-S", "Isolating transformer"] },
      { key: "rcd_protection", label: "RCD + DC fault protection", type: "select", options: ["Type A + 6 mA RDC-DD (BS EN 62955)", "Type B", "Type A (only where no DC)"] },
      { key: "electrode", label: "Earth electrode resistance (Ω, if TT)" },
      { key: "zs_measured", label: "Measured Zs (Ω)" },
      { key: "insulation", label: "Insulation resistance (MΩ)" },
      { key: "smart", label: "Smart (EVSCP Regs 2021)", type: "select", options: ["Yes", "No", "N/A"] },
      { key: "notification", label: "DNO notification ref (ENA) / MPAN" },
      { key: "variations", label: "Departures from BS 7671 Section 722", type: "textarea" },
    ],
    tables: [],
    declaration:
      "The EV charging installation described above has been designed, installed and tested in accordance with BS 7671:2018+A2 Section 722. NOTE — the IET CoP for EV charging is now on its 5th edition (2023); the 2012 edition is superseded. Current key rules: each point needs 30 mA RCD (≤ 40 ms at 5×IΔn) PLUS DC-fault protection — a Type B RCD or a Type A + 6 mA RDC-DD (BS EN 62955); on a PME supply outside a building use a dedicated TT electrode (≤ 200 Ω), an open-PEN protection device (722.411.4.1), or an isolating transformer; notify the DNO via the ENA within one calendar month for supplies ≤ 100 A. New builds are also covered by Approved Document S (2021).",
  },
};

export function specialistSpec(type: SpecialistCertType): SpecialistSpec {
  return SPECIALIST_SPECS[type];
}
