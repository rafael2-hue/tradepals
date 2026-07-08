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

export type SpecialistCertType =
  | "pat"
  | "fire_alarm"
  | "emergency_lighting"
  | "ev_charger"
  | "solar_pv"
  | "battery_storage"
  | "dno_notification";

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

export const SPECIALIST_TYPES: SpecialistCertType[] = [
  "pat",
  "fire_alarm",
  "emergency_lighting",
  "ev_charger",
  "solar_pv",
  "battery_storage",
  "dno_notification",
];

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
  solar_pv: {
    type: "solar_pv",
    details: [
      { key: "system_type", label: "System type", type: "select", options: ["Grid-tied", "Grid-tied + storage", "Off-grid"] },
      { key: "array_kwp", label: "Array size (kWp)", type: "number" },
      { key: "module_make_model", label: "PV module make / model" },
      { key: "module_count", label: "Number of modules", type: "number" },
      { key: "mounting", label: "Mounting", type: "select", options: ["On-roof", "In-roof (integrated)", "Flat roof (ballasted)", "Ground-mount"] },
      { key: "inverter_make_model", label: "Inverter make / model" },
      { key: "inverter_rating", label: "Inverter AC rating (kW)", type: "number" },
      { key: "generation_meter", label: "Generation meter fitted", type: "select", options: ["Yes", "No"] },
      { key: "array_earthing", label: "Array earthing / equipotential bonding" },
      { key: "isolation", label: "DC + AC isolation provided", type: "select", options: ["Yes", "No"] },
      { key: "mcs_number", label: "MCS certificate / installer number (confirm against the current published form)" },
      { key: "dno_reference", label: "DNO notification ref (EREC G98 / G99)" },
      { key: "commissioning_date", label: "Commissioning date", type: "date" },
      { key: "variations", label: "Departures from BS 7671 Section 712", type: "textarea" },
    ],
    tables: [
      {
        key: "dc_strings",
        label: "DC string test results",
        columns: [
          { key: "string", label: "String ref" },
          { key: "modules", label: "Modules" },
          { key: "voc", label: "Voc (V)" },
          { key: "isc", label: "Isc (A)" },
          { key: "polarity", label: "Polarity" },
          { key: "insulation_pos", label: "Ins. +ve–earth (MΩ)" },
          { key: "insulation_neg", label: "Ins. −ve–earth (MΩ)" },
          { key: "result", label: "Result" },
        ],
      },
      {
        key: "ac_connection",
        label: "AC connection & protection",
        columns: [
          { key: "circuit", label: "Circuit" },
          { key: "ocpd", label: "OCPD type / rating" },
          { key: "rcd", label: "RCD type" },
          { key: "zs", label: "Zs (Ω)" },
          { key: "result", label: "Result" },
        ],
      },
    ],
    declaration:
      "The solar photovoltaic installation described above has been designed, installed and tested in accordance with BS 7671:2018+A2 (Section 712 — solar PV supply systems) and, where the installation is registered, the Microgeneration Certification Scheme (MCS). The DNO has been notified under EREC G98 (≤ 16 A/phase) or G99 (> 16 A/phase) as applicable. Confirm the MCS certificate and DNO notification against the current published forms.",
  },
  battery_storage: {
    type: "battery_storage",
    details: [
      { key: "system_config", label: "System configuration", type: "select", options: ["AC-coupled", "DC-coupled", "Hybrid inverter"] },
      { key: "battery_make_model", label: "Battery make / model" },
      { key: "usable_capacity", label: "Usable capacity (kWh)", type: "number" },
      { key: "rated_power", label: "Rated power (kW)", type: "number" },
      { key: "chemistry", label: "Cell chemistry", type: "select", options: ["Lithium iron phosphate (LFP)", "Lithium-ion (NMC)", "Lead-acid", "Other"] },
      { key: "inverter_make_model", label: "Inverter / PCS make & model" },
      { key: "location", label: "Location", type: "select", options: ["Garage", "Loft", "Outbuilding", "Plant room", "External wall", "Habitable room"] },
      { key: "fire_separation", label: "Fire separation / thermal-runaway measures", type: "textarea" },
      { key: "ventilation", label: "Ventilation provision" },
      { key: "isolation", label: "Isolation & emergency shutdown provided", type: "select", options: ["Yes", "No"] },
      { key: "dno_reference", label: "DNO notification ref (EREC G98 / G99)" },
      { key: "commissioning_date", label: "Commissioning date", type: "date" },
      { key: "variations", label: "Departures from BS 7671 / IET CoP for EESS", type: "textarea" },
    ],
    tables: [
      {
        key: "dc_tests",
        label: "Battery / DC circuit tests",
        columns: [
          { key: "circuit", label: "Circuit" },
          { key: "insulation", label: "Insulation (MΩ)" },
          { key: "polarity", label: "Polarity" },
          { key: "result", label: "Result" },
        ],
      },
      {
        key: "ac_connection",
        label: "AC connection & protection",
        columns: [
          { key: "circuit", label: "Circuit" },
          { key: "ocpd", label: "OCPD type / rating" },
          { key: "rcd", label: "RCD type" },
          { key: "zs", label: "Zs (Ω)" },
          { key: "result", label: "Result" },
        ],
      },
    ],
    declaration:
      "The electrical energy storage system (EESS) described above has been designed, installed and tested in accordance with BS 7671:2018+A2 and the IET Code of Practice for Electrical Energy Storage Systems. The installation location, fire separation and ventilation follow the manufacturer's instructions and the applicable guidance. The DNO has been notified under EREC G98 / G99 as applicable — confirm against the current published forms.",
  },
  dno_notification: {
    type: "dno_notification",
    details: [
      { key: "notification_type", label: "Notification standard", type: "select", options: ["EREC G98 (≤ 16 A/phase)", "EREC G99 (> 16 A/phase)", "G98 multiple", "G99 fast-track"] },
      { key: "stage", label: "Stage", type: "select", options: ["Pre-connection application", "Post-commissioning notification"] },
      { key: "dno_name", label: "Distribution Network Operator" },
      { key: "mpan", label: "MPAN (supply number)" },
      { key: "generation_type", label: "Generation / storage type", type: "select", options: ["Solar PV", "Battery storage", "PV + storage", "Wind", "CHP", "Other"] },
      { key: "device_make_model", label: "Inverter / device make & model" },
      { key: "type_test_ref", label: "Type-test verification ref (EREC G98/G99 register)" },
      { key: "phases", label: "Connection", type: "select", options: ["Single-phase", "Three-phase"] },
      { key: "rated_output", label: "Total rated output (kW)", type: "number" },
      { key: "current_per_phase", label: "Output current per phase (A)", type: "number" },
      { key: "export_limitation", label: "Export limitation device fitted", type: "select", options: ["Yes", "No", "N/A"] },
      { key: "export_limit", label: "Export limit (kW, if limited)" },
      { key: "g100_ref", label: "G100 export-limitation scheme ref (if applicable)" },
      { key: "dno_reference", label: "DNO reference / application number" },
      { key: "date_energised", label: "Date first energised", type: "date" },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
    tables: [],
    declaration:
      "This notification records the connection of a small-scale generator / energy-storage device to the distribution network under the Energy Networks Association Engineering Recommendations G98 (Type Tested micro-generators ≤ 16 A per phase) or G99 (> 16 A per phase). G98 installations may be notified within 28 days of commissioning; G99 installations generally require an application and DNO agreement before connection. Where export is limited, EREC G100 applies. Confirm all fields and submit on the DNO's current published EREC G98 / G99 form.",
  },
};

export function specialistSpec(type: SpecialistCertType): SpecialistSpec {
  return SPECIALIST_SPECS[type];
}
