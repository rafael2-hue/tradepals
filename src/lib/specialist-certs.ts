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
      { key: "test_instrument", label: "Test instrument / serial" },
      { key: "overall_result", label: "Overall result", type: "select", options: ["Satisfactory", "Unsatisfactory"] },
      { key: "next_test_date", label: "Recommended retest date", type: "date" },
    ],
    tables: [
      {
        key: "appliances",
        label: "Appliance register",
        columns: [
          { key: "appliance", label: "Appliance" },
          { key: "location", label: "Location" },
          { key: "asset_id", label: "Asset ID" },
          { key: "class", label: "Class (I/II)" },
          { key: "visual", label: "Visual" },
          { key: "earth", label: "Earth cont. (Ω)" },
          { key: "insulation", label: "Insulation (MΩ)" },
          { key: "result", label: "Result" },
        ],
      },
    ],
    declaration:
      "The portable appliances listed above have been inspected and tested in accordance with the IET Code of Practice for In-Service Inspection and Testing of Electrical Equipment.",
  },
  fire_alarm: {
    type: "fire_alarm",
    details: [
      { key: "purpose", label: "Certificate purpose", type: "select", options: ["Design", "Installation", "Commissioning", "Acceptance", "Verification", "Periodic inspection & test"] },
      { key: "system_category", label: "System category", type: "select", options: ["L1", "L2", "L3", "L4", "L5", "M", "P1", "P2"] },
      { key: "number_of_zones", label: "Number of zones", type: "number" },
      { key: "standby_supply", label: "Standby supply (Ah / hours)" },
      { key: "cause_effect", label: "Cause & effect verified", type: "select", options: ["Yes", "No", "N/A"] },
      { key: "variations", label: "Variations from BS 5839-1", type: "textarea" },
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
      "The fire detection and fire alarm system described above has been designed, installed and/or commissioned (as applicable) in accordance with BS 5839-1, other than the variations stated.",
  },
  emergency_lighting: {
    type: "emergency_lighting",
    details: [
      { key: "purpose", label: "Certificate type", type: "select", options: ["Completion", "Periodic inspection & test"] },
      { key: "mode", label: "Operating mode", type: "select", options: ["Maintained", "Non-maintained", "Combined"] },
      { key: "rated_duration", label: "Rated duration", type: "select", options: ["1 hour", "2 hours", "3 hours"] },
      { key: "test_performed", label: "Test performed", type: "select", options: ["Full duration", "Short function"] },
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
      "The emergency lighting installation described above complies with BS 5266-1, other than the variations stated.",
  },
  ev_charger: {
    type: "ev_charger",
    details: [
      { key: "make_model", label: "Charge point make / model" },
      { key: "rating", label: "Rating (A / kW)" },
      { key: "connector", label: "Connector type", type: "select", options: ["Type 1", "Type 2", "Tethered", "Socket-outlet"] },
      { key: "mode", label: "Charging mode", type: "select", options: ["Mode 2", "Mode 3", "Mode 4"] },
      { key: "earthing", label: "Earthing arrangement", type: "select", options: ["TN-S", "TN-C-S (PME)", "TT", "PEN-fault device (O-PEN)"] },
      { key: "rcd_protection", label: "RCD protection", type: "select", options: ["Type A + 6 mA DC (RDC-DD)", "Type B", "Type A"] },
      { key: "zs_measured", label: "Measured Zs (Ω)" },
      { key: "insulation", label: "Insulation resistance (MΩ)" },
      { key: "notification", label: "DNO / OZEV notification ref" },
      { key: "variations", label: "Departures from BS 7671", type: "textarea" },
    ],
    tables: [],
    declaration:
      "The electric vehicle charging installation described above has been designed, installed and tested in accordance with BS 7671 and the IET Code of Practice for Electric Vehicle Charging Equipment Installation.",
  },
};

export function specialistSpec(type: SpecialistCertType): SpecialistSpec {
  return SPECIALIST_SPECS[type];
}
