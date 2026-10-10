/**
 * Per-type official certificate documents (WEB-427). Each CertType renders as a
 * faithful reproduction of its real industry model form — correct title block, form
 * reference, section ordering, boxed field grids, schedule tables, classification-code
 * key and declaration/signature block — driven entirely off the same `eicr_certificates`
 * row (+ `type_data` jsonb) the editor writes. No schema fork.
 *
 * Structure follows the well-known public BS 7671 Appendix 6 layouts (EICR / EIC /
 * MEIWC), the IET Code of Practice appliance register (PAT) and the spec-driven
 * specialist forms (MCS / IET). Where a real form shows an empty box, an empty box
 * renders — never a placeholder dash.
 */
import { type CertType } from "@/lib/certificates-types";
import { CERT_TYPE_META, FORM_CHOICES, choiceHas } from "@/lib/certificates-types";
import { specialistSpec, isSpecialistType, type SpecialistCertType, type SpecialistTypeData } from "@/lib/specialist-certs";
import {
  type Row,
  type Col,
  type InspSection,
  S,
  fmtDate,
  FormSheet,
  TitleBlock,
  SectionBar,
  GridRow,
  Cell,
  TextBlock,
  Tick,
  AssessmentBox,
  ScheduleTable,
  InspectionScheduleTable,
  OutcomeKey,
  SigLine,
  SignatureBlock,
  SignatoryColumn,
  ScheduleSignOff,
  signatureOf,
  inspectorSignedOn,
  Declaration,
  CertPart,
} from "./primitives";

export type Biz = {
  business_name?: string | null;
  logo_url?: string | null;
  phone?: string | null;
  email?: string | null;
  // WEB-443 / WEB-412 — the full company block printed under the business name.
  company_number?: string | null;
  company_email?: string | null;
  based_city?: string | null;
  operating_city?: string | null;
} | null;

type FormProps = { r: Row; biz: Biz; brand: string };

const FORM_REF: Record<CertType, string> = {
  eicr: "BS 7671 · IET Model Form (Appendix 6) — Electrical Installation Condition Report",
  eic: "BS 7671 · IET Model Form (Appendix 6) — Electrical Installation Certificate",
  meiwc: "BS 7671 · IET Model Form (Appendix 6) — Minor Electrical Installation Works Certificate",
  pat: "IET Code of Practice for In-Service Inspection & Testing of Electrical Equipment",
  fire_alarm: "BS 5839 — Fire Detection & Fire Alarm System Certificate",
  emergency_lighting: "BS 5266-1 — Emergency Lighting Completion / Periodic Certificate",
  ev_charger: "BS 7671 Section 722 · IET Code of Practice for EV Charging Equipment Installation",
  solar_pv: "BS 7671 Section 712 · MCS — Solar Photovoltaic Installation Certificate",
  battery_storage: "BS 7671 · IET Code of Practice for Electrical Energy Storage Systems",
  dno_notification: "Energy Networks Association — EREC G98 / G99 Connection Notification",
};

function Header({ r, biz, brand, type }: FormProps & { type: CertType }) {
  const meta = CERT_TYPE_META[type];
  return (
    <TitleBlock
      title={meta.full}
      standard={meta.label}
      formRef={FORM_REF[type]}
      business={S(biz?.business_name)}
      logoUrl={biz?.logo_url}
      phone={S(biz?.phone)}
      // Prefer the dedicated company email (WEB-412) over the account email.
      email={S(biz?.company_email || biz?.email)}
      companyNumber={S(biz?.company_number)}
      // No street-address column exists on `electricians` yet (WEB-411) — the closest
      // available field is the company's based city; use it until a full address lands.
      address={S(biz?.based_city || biz?.operating_city)}
      serial={S(r.certificate_number)}
      brand={brand}
    />
  );
}

/** A choice box's answer as the form prints it ("Yes", "Not apparent"…), or "". */
function choiceText(r: Row, key: keyof typeof FORM_CHOICES): string {
  const v = supplyVal(r, key);
  if (!v) return "";
  const opts = FORM_CHOICES[key]?.options ?? [];
  return v
    .split(",")
    .map((x) => opts.find((o) => o.value === x.trim().toLowerCase())?.label ?? x.trim())
    .join(", ");
}

/** Is this option ticked in a stored choice? */
function ticked(r: Row, key: string, option: string): boolean {
  return choiceHas(supplyVal(r, key), option);
}

/* WEB-429 — supply particulars persisted in type_data.supply (jsonb). Reads a single
 * value back for the form cells that used to render blank. */
function supplyVal(r: Row, key: string): string {
  const td = r.type_data;
  const supply =
    td && typeof td === "object" && (td as Record<string, unknown>).supply
      ? ((td as Record<string, unknown>).supply as Record<string, unknown>)
      : null;
  const v = supply?.[key];
  return v == null ? "" : String(v);
}

/* ----------------------------------------------------------------------------
 * Supply characteristics & earthing — shared by EICR / EIC. Faithful to the model
 * form's "Supply characteristics and earthing arrangements" panel; fields we don't
 * store render as empty boxes (correct for a form).
 * ------------------------------------------------------------------------- */
function SupplyPanel({ r, letter }: { r: Row; letter?: string }) {
  return (
    <>
      <CertPart id="supply">
      <SectionBar letter={letter} title="Supply characteristics and earthing arrangements" />
      <GridRow top>
        <Cell label="Earthing arrangements (TN-C / TN-S / TN-C-S / TT / IT)" value={r.earthing_type} grow={1.3} />
        <Cell label="Number and type of live conductors" value={r.supply_type} grow={1.6} />
        <Cell label="Confirmation of supply polarity" value={choiceText(r, "supply_polarity_confirmed")} grow={1} />
      </GridRow>
      <GridRow>
        <Cell label="Nominal voltage, U / U₀ (V)" value={supplyVal(r, "nominal_voltage")} />
        <Cell label="Nominal frequency, f (Hz)" value={supplyVal(r, "nominal_frequency")} />
        <Cell label="Prospective fault current, Ipf (kA)" value={supplyVal(r, "prospective_fault_current")} />
        <Cell label="External loop impedance, Ze (Ω)" value={supplyVal(r, "external_loop_impedance")} />
      </GridRow>
      </CertPart>
      <SectionBar title="Supply protective device" />
      <GridRow top>
        <Cell label="BS (EN)" value="" />
        <Cell label="Type" value="" />
        <Cell label="Rated current (A)" value="" />
        <Cell label="Other sources of supply (as detailed on attached schedule)" value="" />
      </GridRow>
    </>
  );
}

function ParticularsPanel({ r, letter }: { r: Row; letter?: string }) {
  return (
    <>
      <SectionBar letter={letter} title="Particulars of installation referred to in the report" />
      <GridRow top>
        <Cell label="Means of earthing (distributor's facility / installation earth electrode)" value="" grow={1.6} />
        <Cell label="Earth electrode — type" value="" />
        <Cell label="Earth electrode — location" value="" />
        <Cell label="Electrode resistance to Earth (Ω)" value="" />
      </GridRow>
      <CertPart id="supply">
      <SectionBar title="Main protective conductors" />
      <GridRow top>
        <Cell label="Earthing conductor — material / csa (mm²)" value={supplyVal(r, "earthing_conductor_csa")} grow={1.4} />
        <Cell label="Earthing conductor — connection / continuity verified" value={choiceText(r, "earthing_conductor_verified")} grow={1.4} />
        <Cell
          label="Main protective bonding conductors — material / csa (mm²)"
          value={supplyVal(r, "main_bonding_csa")}
          grow={1.4}
        />
        <Cell label="Bonding connection / continuity verified" value={choiceText(r, "bonding_verified")} grow={1.3} />
      </GridRow>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-x border-b border-gray-400 px-2 py-1.5">
        <span className="text-[8px] font-semibold uppercase text-gray-500">Main bonding to:</span>
        <Tick label="Water installation pipes" checked={ticked(r, "main_bonding_to", "water")} />
        <Tick label="Gas installation pipes" checked={ticked(r, "main_bonding_to", "gas")} />
        <Tick label="Oil installation pipes" checked={ticked(r, "main_bonding_to", "oil")} />
        <Tick label="Structural steel" checked={ticked(r, "main_bonding_to", "steel")} />
        <Tick label="Lightning protection" checked={ticked(r, "main_bonding_to", "lightning")} />
        <Tick label="Other" checked={ticked(r, "main_bonding_to", "other")} />
      </div>
      </CertPart>
      <SectionBar title="Main switch / switch-fuse / circuit-breaker / RCD" />
      <GridRow top>
        <Cell label="Location" value="" />
        <Cell label="BS (EN)" value="" />
        <Cell label="No. of poles" value="" />
        <Cell label="Current rating (A)" value="" />
        <Cell label="Voltage rating (V)" value="" />
      </GridRow>
    </>
  );
}

/* ----------------------------------------------------------------------------
 * Schedule of Inspections (for new installation work only) — EIC. Item list &
 * regulation references transcribed from the BS 7671 model form. We don't store
 * per-item outcomes, so the Outcome column renders as blank boxes (faithful: a
 * real blank form shows empty outcome cells).
 * ------------------------------------------------------------------------- */
const NEW_WORK_INSPECTION: InspSection[] = [
  {
    no: "1.0",
    title: "External condition of intake equipment (visual inspection only)",
    items: [
      { no: "1.1", text: "Service cable" },
      { no: "1.2", text: "Service head" },
      { no: "1.3", text: "Earthing arrangement" },
      { no: "1.4", text: "Meter tails" },
      { no: "1.5", text: "Metering equipment" },
      { no: "1.6", text: "Isolator (where present)" },
    ],
  },
  {
    no: "2.0",
    title: "Parallel or switched alternative sources of supply",
    items: [
      { no: "2.1", text: "Adequate arrangements where a generating set operates as a switched alternative to the public supply (551.6)" },
      { no: "2.2", text: "Adequate arrangements where a generating set operates in parallel with the public supply (551.7)" },
    ],
  },
  {
    no: "3.0",
    title: "Automatic disconnection of supply",
    items: [
      { no: "3.1", text: "Presence and adequacy of earthing and protective bonding arrangements:", bold: true },
      { text: "Distributor's earthing arrangement (542.1.2.1; 542.1.2.2)", bullet: true },
      { text: "Installation earth electrode (where applicable) (542.1.2.3)", bullet: true },
      { text: "Earthing conductor and connections, including accessibility (542.3; 543.3.2)", bullet: true },
      { text: "Main protective bonding conductors and connections, including accessibility (411.3.1.2; 543.3.2; 544.1)", bullet: true },
      { text: "Provision of safety electrical earthing/bonding labels at all appropriate locations (514.13)", bullet: true },
      { text: "RCD(s) provided for fault protection (411.4.204; 411.5.3)", bullet: true },
    ],
  },
  {
    no: "4.0",
    title: "Basic protection",
    items: [
      { no: "4.1", text: "Presence and adequacy of measures to provide basic protection (prevention of contact with live parts) within the installation:", bold: true },
      { text: "Insulation of live parts e.g. conductors completely covered with durable insulating material (416.1)", bullet: true },
      { text: "Barriers or enclosures e.g. correct IP rating (416.2)", bullet: true },
    ],
  },
  {
    no: "5.0",
    title: "Additional protection",
    items: [
      { no: "5.1", text: "Presence and effectiveness of additional protection methods:", bold: true },
      { text: "RCD(s) not exceeding 30 mA operating current (415.1; Part 7), see Item 8.14 of this schedule", bullet: true },
      { text: "Supplementary bonding (415.2; Part 7)", bullet: true },
    ],
  },
  {
    no: "6.0",
    title: "Other methods of protection",
    items: [
      { no: "6.1", text: "Presence and effectiveness of methods which give both basic and fault protection:", bold: true },
      { text: "SELV system, including the source and associated circuits (Section 414)", bullet: true },
      { text: "PELV system, including the source and associated circuits (Section 414)", bullet: true },
      { text: "Double or reinforced insulation i.e. Class II or equivalent equipment and associated circuits (Section 412)", bullet: true },
      { text: "Electrical separation for one item of equipment e.g. shaver supply unit (Section 413)", bullet: true },
    ],
  },
  {
    no: "7.0",
    title: "Consumer unit(s) / distribution board(s)",
    items: [
      { no: "7.1", text: "Adequacy of access and working space for items of electrical equipment including switchgear (132.12)" },
      { no: "7.2", text: "Components are suitable according to assembly manufacturer's instructions or literature (536.4.203)" },
      { no: "7.3", text: "Presence of linked main switch(es) (462.1.201)" },
      { no: "7.4", text: "Isolators, for every circuit or group of circuits and all items of equipment (462.2)" },
      { no: "7.5", text: "Suitability of enclosure(s) for IP and fire ratings (416.2; 421.1.6; 421.1.201; 526.5)" },
      { no: "7.6", text: "Protection against mechanical damage where cables enter equipment (522.8.1; 522.8.5; 522.8.11)" },
      { no: "7.7", text: "Confirmation that ALL conductor connections are correctly located in terminals and are tight and secure (526.1)" },
      { no: "7.8", text: "Avoidance of heating effects where cables enter ferromagnetic enclosures e.g. steel (521.5)" },
      { no: "7.9", text: "Selection of correct type and ratings of circuit protective devices for overcurrent and fault protection (411.3.2; 411.4, 411.5, 411.6; Sections 432, 433; 537.3.1.1)" },
      { no: "7.10", text: "Presence of appropriate circuit charts, warning and other notices:", bold: true },
      { text: "Provision of circuit charts/schedules or equivalent forms of information (514.9)", bullet: true },
      { text: "Warning notice of method of isolation where live parts not capable of being isolated by a single device (514.11)", bullet: true },
      { text: "Periodic inspection and testing notice (514.12.1)", bullet: true },
      { text: "RCD six-monthly test notice; where required (514.12.2)", bullet: true },
      { text: "AFDD six-monthly test notice; where required", bullet: true },
      { text: "Warning notice of non-standard (mixed) colours of conductors present (514.14)", bullet: true },
      { no: "7.11", text: "Presence of labels to indicate the purpose of switchgear and protective devices (514.1.1; 514.8)" },
    ],
  },
  {
    no: "8.0",
    title: "Circuits",
    items: [
      { no: "8.1", text: "Adequacy of conductors for current-carrying capacity with regard to type and nature of the installation (Section 523)" },
      { no: "8.2", text: "Cable installation methods suitable for the location(s) and external influences (Section 522)" },
      { no: "8.3", text: "Segregation/separation of Band I (ELV) and Band II (LV) circuits, and electrical and non-electrical services (528)" },
      { no: "8.4", text: "Cables correctly erected and supported throughout, with protection against abrasion (Sections 521, 522)" },
      { no: "8.5", text: "Provision of fire barriers, sealing arrangements where necessary (527.2)" },
      { no: "8.6", text: "Non-sheathed cables enclosed throughout in conduit, ducting or trunking (521.10.1; 526.8)" },
      { no: "8.7", text: "Cables concealed under floors, above ceilings or in walls/partitions, adequately protected against damage (522.6.201, 522.6.202, 522.6.203; 522.6.204)" },
      { no: "8.8", text: "Conductors correctly identified by colour, lettering or numbering (Section 514)" },
      { no: "8.9", text: "Presence, adequacy and correct termination of protective conductors (411.3.1.1; 543.1)" },
      { no: "8.10", text: "Cables and conductors correctly connected, enclosed and with no undue mechanical strain (Section 526)" },
      { no: "8.11", text: "No basic insulation of a conductor visible outside enclosure (526.8)" },
      { no: "8.12", text: "Single-pole devices for switching or protection in line conductors only (132.14.1; 530.3.3; 643.6)" },
      { no: "8.13", text: "Accessories not damaged, securely fixed, correctly connected, suitable for external influences (134.1.1; 512.2; Section 526)" },
      { no: "8.14", text: "Provision of additional protection/requirements by RCD not exceeding 30mA:", bold: true },
      { text: "Socket-outlets rated at 32 A or less, unless exempt (411.3.3)", bullet: true },
      { text: "Supplies for mobile equipment with a current rating not exceeding 32 A for use outdoors (411.3.3)", bullet: true },
      { text: "Cables concealed in walls at a depth of less than 50 mm (522.6.202; 522.6.203)", bullet: true },
      { text: "Cables concealed in walls/partitions containing metal parts regardless of depth (522.6.202; 522.6.203)", bullet: true },
      { text: "Final circuits supplying luminaires within domestic (household) premises (411.3.4)", bullet: true },
      { no: "8.15", text: "Presence of appropriate devices for isolation and switching correctly located including:", bold: true },
      { text: "Means of switching off for mechanical maintenance (Section 464; 537.3.2)", bullet: true },
      { text: "Emergency switching (465.1; 537.3.3)", bullet: true },
      { text: "Functional switching, for control of parts of the installation and current-using equipment (463.1; 537.3.1)", bullet: true },
      { text: "Firefighter's switches (537.4)", bullet: true },
    ],
  },
  {
    no: "9.0",
    title: "Current-using equipment (permanently connected)",
    items: [
      { no: "9.1", text: "Equipment not damaged, securely fixed and suitable for external influences (134.1.1; 416.2; 512.2)" },
      { no: "9.2", text: "Provision of overload and/or undervoltage protection e.g. for rotating machines, if required (Sections 445, 552)" },
      { no: "9.3", text: "Installed to minimize the build-up of heat and restrict the spread of fire (421.1.4; 559.4.1)" },
      { no: "9.4", text: "Adequacy of working space. Accessibility to equipment (132.12; 513.1)" },
    ],
  },
  {
    no: "10.0",
    title: "Location(s) containing a bath or shower (Section 701)",
    items: [
      { no: "10.1", text: "30 mA RCD protection for all LV circuits, equipment suitable for the zones, supplementary bonding (where required) etc." },
    ],
  },
  {
    no: "11.0",
    title: "Other Part 7 special installations or locations",
    items: [
      { no: "11.1", text: "List all other special installations or locations present, if any. (Record separately the results of particular inspections applied)" },
    ],
  },
];

/* Condition Report Inspection Schedule (EICR) — item list transcribed from the
 * BS 7671 model condition-report schedule (up to 100 A supply). */
const CONDITION_REPORT_INSPECTION: InspSection[] = [
  {
    no: "1.0",
    title: "External condition of intake equipment (visual inspection only)",
    items: [
      { no: "1.1", text: "Service cable" },
      { no: "1.2", text: "Service head" },
      { no: "1.3", text: "Earthing arrangement" },
      { no: "1.4", text: "Meter tails" },
      { no: "1.5", text: "Metering equipment" },
      { no: "1.6", text: "Isolator (where present)" },
    ],
  },
  {
    no: "2.0",
    title: "Presence of adequate arrangements for other sources such as microgenerators (551.6; 551.7)",
    items: [],
  },
  {
    no: "3.0",
    title: "Earthing / bonding arrangements (411.3; Chap 54)",
    items: [
      { no: "3.1", text: "Presence and condition of distributor's earthing arrangement (542.1.2.1; 542.1.2.2)" },
      { no: "3.2", text: "Presence and condition of earth electrode connection where applicable (542.1.2.3)" },
      { no: "3.3", text: "Provision of earthing/bonding labels at all appropriate locations (514.13.1)" },
      { no: "3.4", text: "Confirmation of earthing conductor size (542.3; 543.1.1)" },
      { no: "3.5", text: "Accessibility and condition of earthing conductor at MET (543.3.2)" },
      { no: "3.6", text: "Confirmation of main protective bonding conductor sizes (544.1)" },
      { no: "3.7", text: "Condition and accessibility of main protective bonding conductor connections (543.3.2; 544.1.2)" },
      { no: "3.8", text: "Accessibility and condition of other protective bonding connections (543.3.1; 543.3.2)" },
    ],
  },
  {
    no: "4.0",
    title: "Consumer unit(s) / distribution board(s)",
    items: [
      { no: "4.1", text: "Adequacy of working space/accessibility to consumer unit/distribution board (132.12; 513.1)" },
      { no: "4.2", text: "Security of fixing (134.1.1)" },
      { no: "4.3", text: "Condition of enclosure(s) in terms of IP rating etc (416.2)" },
      { no: "4.4", text: "Condition of enclosure(s) in terms of fire rating etc (421.1.201; 526.5)" },
      { no: "4.5", text: "Enclosure not damaged/deteriorated so as to impair safety (651.2)" },
      { no: "4.6", text: "Presence of main linked switch (as required by 462.1.201)" },
      { no: "4.7", text: "Operation of main switch (functional check) (643.10)" },
      { no: "4.8", text: "Manual operation of circuit-breakers and RCDs to prove disconnection (643.10)" },
      { no: "4.9", text: "Correct identification of circuit details and protective devices (514.8.1; 514.9.1)" },
      { no: "4.10", text: "Presence of RCD six-monthly test notice at or near consumer unit/distribution board (514.12.2)" },
      { no: "4.11", text: "Presence of non-standard (mixed) cable colour warning notice at or near consumer unit/distribution board (514.14)" },
      { no: "4.12", text: "Presence of alternative supply warning notice at or near consumer unit/distribution board (514.15)" },
      { no: "4.13", text: "Presence of other required labelling (please specify) (Section 514)" },
      { no: "4.14", text: "Compatibility of protective devices, bases and other components; correct type and rating (No signs of unacceptable thermal damage, arcing or overheating) (411.3.2; 411.4; 411.5; 411.6; Sections 432, 433)" },
      { no: "4.15", text: "Single-pole switching or protective devices in line conductor only (132.14.1; 530.3.3)" },
      { no: "4.16", text: "Protection against mechanical damage where cables enter consumer unit/distribution board (132.14.1; 522.8.1; 522.8.5; 522.8.11)" },
      { no: "4.17", text: "Protection against electromagnetic effects where cables enter consumer unit/distribution board/enclosures (521.5.1)" },
      { no: "4.18", text: "RCD(s) provided for fault protection - includes RCBOs (411.4.204; 411.5.2; 531.2)" },
      { no: "4.19", text: "RCD(s) provided for additional protection/requirements - includes RCBOs (411.3.3; 415.1)" },
      { no: "4.20", text: "Confirmation of indication that SPD is functional (651.4)" },
      { no: "4.21", text: "Confirmation that ALL conductor connections, including connections to busbars, are correctly located in terminals and are tight and secure (526.1)" },
      { no: "4.22", text: "Adequate arrangements where a generating set operates as a switched alternative to the public supply (551.6)" },
      { no: "4.23", text: "Adequate arrangements where a generating set operates in parallel with the public supply (551.7)" },
    ],
  },
  {
    no: "5.0",
    title: "Final circuits",
    items: [
      { no: "5.1", text: "Identification of conductors (514.3.1)" },
      { no: "5.2", text: "Cables correctly supported throughout their run (521.10.202; 522.8.5)" },
      { no: "5.3", text: "Condition of insulation of live parts (416.1)" },
      { no: "5.4", text: "Non-sheathed cables protected by enclosure in conduit, ducting or trunking (521.10.1)" },
      { text: "To include the integrity of conduit and trunking systems (metallic and plastic)", bullet: true },
      { no: "5.5", text: "Adequacy of cables for current-carrying capacity with regard for the type and nature of installation (Section 523)" },
      { no: "5.6", text: "Coordination between conductors and overload protective devices (433.1; 533.2.1)" },
      { no: "5.7", text: "Adequacy of protective devices: type and rated current for fault protection (411.3)" },
      { no: "5.8", text: "Presence and adequacy of circuit protective conductors (411.3.1; Section 543)" },
      { no: "5.9", text: "Wiring system(s) appropriate for the type and nature of the installation and external influences (Section 522)" },
      { no: "5.10", text: "Concealed cables installed in prescribed zones (see Section D. Extent and limitations) (522.6.202)" },
      { no: "5.11", text: "Cables concealed under floors, above ceilings or in walls/partitions, adequately protected against damage (see Section D. Extent and limitations) (522.6.204)" },
      { no: "5.12", text: "Provision of additional requirements for protection by RCD not exceeding 30 mA:", bold: true },
      { text: "for all socket-outlets of rating 32 A or less, unless an exception is permitted (411.3.3)", bullet: true },
      { text: "for the supply of mobile equipment not exceeding 32 A rating for use outdoors (411.3.3)", bullet: true },
      { text: "for cables concealed in walls at a depth of less than 50 mm (522.6.202; 522.6.203)", bullet: true },
      { text: "for cables concealed in walls/partitions containing metal parts regardless of depth (522.6.203)", bullet: true },
      { text: "Final circuits supplying luminaires within domestic (household) premises (411.3.4)", bullet: true },
      { no: "5.13", text: "Provision of fire barriers, sealing arrangements and protection against thermal effects (Section 527)" },
      { no: "5.14", text: "Band II cables segregated/separated from Band I cables (528.1)" },
      { no: "5.15", text: "Cables segregated/separated from communications cabling (528.2)" },
      { no: "5.16", text: "Cables segregated/separated from non-electrical services (528.3)" },
      { no: "5.17", text: "Termination of cables at enclosures - indicate extent of sampling in Section D of the report (Section 526)", bold: true },
      { text: "Connections soundly made and under no undue strain (526.6)", bullet: true },
      { text: "No basic insulation of a conductor visible outside enclosure (526.8)", bullet: true },
      { text: "Connections of live conductors adequately enclosed (526.5)", bullet: true },
      { text: "Adequately connected at point of entry to enclosure (glands, bushes etc.) (522.8.5)", bullet: true },
      { no: "5.18", text: "Condition of accessories including socket-outlets, switches and joint boxes (651.2(v))" },
      { no: "5.19", text: "Suitability of accessories for external influences (512.2)" },
      { no: "5.20", text: "Adequacy of working space/accessibility to equipment (132.12; 513.1)" },
      { no: "5.21", text: "Single-pole switching or protective devices in line conductors only (132.14.1, 530.3.3)" },
    ],
  },
  {
    no: "6.0",
    title: "Location(s) containing a bath or shower",
    items: [
      { no: "6.1", text: "Additional protection for all low voltage (LV) circuits by RCD not exceeding 30 mA (701.411.3.3)" },
      { no: "6.2", text: "Where used as a protective measure, requirements for SELV or PELV met (701.414.4.5)" },
      { no: "6.3", text: "Shaver sockets comply with BS EN 61558-2-5 formerly BS 3535 (701.512.3)" },
      { no: "6.4", text: "Presence of supplementary bonding conductors, unless not required by BS 7671:2018 (701.415.2)" },
      { no: "6.5", text: "Low voltage (e.g. 230 volt) socket-outlets sited at least 3 m from zone 1 (701.512.3)" },
      { no: "6.6", text: "Suitability of equipment for external influences for installed location in terms of IP rating (701.512.2)" },
      { no: "6.7", text: "Suitability of accessories and controlgear etc. for a particular zone (701.512.3)" },
      { no: "6.8", text: "Suitability of current-using equipment for particular position within the location (701.55)" },
    ],
  },
  {
    no: "7.0",
    title: "Other Part 7 special installations or locations",
    items: [
      { no: "7.1", text: "List all other special installations or locations present, if any. (Record separately the results of particular inspections applied.)" },
    ],
  },
];

/** Schedule of Inspections (EIC — new installation work only). */
function NewWorkInspectionSchedule({ r }: { r: Row }) {
  return (
    <>
      <p className="mb-1 text-[11px] font-bold uppercase">Schedule of Inspections (for new installation work only)</p>
      <p className="mb-1 text-[8.5px] text-gray-600">
        For domestic and similar premises with up to 100 A supply. NOTE: Insert ✓ to indicate an inspection has been
        carried out and the result is satisfactory, or N/A to indicate that the inspection is not applicable to a
        particular item.
      </p>
      <InspectionScheduleTable sections={NEW_WORK_INSPECTION} outcomeHeader={<>Outcome</>} />
      <ScheduleSignOff
        label="Inspected by:"
        name={S(r.inspector_name)}
        signature={signatureOf(r, "inspector")}
        date={inspectorSignedOn(r)}
      />
    </>
  );
}

/** Condition Report Inspection Schedule (EICR) with the OUTCOMES key. */
function ConditionReportInspectionSchedule({ r }: { r: Row }) {
  return (
    <>
      <p className="mb-1 text-[11px] font-bold uppercase">Condition Report Inspection Schedule</p>
      <p className="mb-1 text-[8.5px] text-gray-600">
        For domestic and similar premises with up to 100 A supply. NOTE: This form is suitable for many types of smaller
        installation, not exclusively domestic.
      </p>
      <div className="mb-1">
        <OutcomeKey />
      </div>
      <InspectionScheduleTable
        sections={CONDITION_REPORT_INSPECTION}
        outcomeHeader={
          <>
            Outcome
            <span className="block text-[6.5px] font-normal normal-case leading-tight">
              Use codes above. C1, C2, C3 &amp; FI coded items to be recorded in Section K
            </span>
          </>
        }
      />
      <ScheduleSignOff
        label="Inspected by:"
        name={S(r.inspector_name)}
        signature={signatureOf(r, "inspector")}
        date={inspectorSignedOn(r)}
      />
    </>
  );
}

/* ----------------------------------------------------------------------------
 * Schedule of circuit details and test results (EICR / EIC) — from `circuits`.
 * ------------------------------------------------------------------------- */
function TestResultsSchedule({ r }: { r: Row }) {
  const circuits = Array.isArray(r.circuits) ? (r.circuits as Row[]) : [];
  // Columns 1–26 of the BS 7671 Generic Schedule of Test Results (p08). Grouped bands
  // + form column numbers. Fields we don't store (type, breaking capacity, max permitted
  // Zs, ring-final continuity r1/rn/r2, test voltage, RCD/AFDD button ops) print blank.
  const cols: Col[] = [
    { key: "circuitNumber", label: "Circuit number", no: 1, w: "4%", center: true },
    { key: "circuitDesignation", label: "Circuit Description", no: 2, w: "13%" },
    { key: "overcurrentDevice", label: "BS (EN)", no: 3, group: "Protective device", center: true },
    { key: "ocpdType", label: "type", no: 4, group: "Protective device", center: true },
    { key: "overcurrentRating", label: "rating (A)", no: 5, group: "Protective device", center: true },
    { key: "breakingCapacity", label: "breaking capacity (kA)", no: 6, group: "Protective device", center: true },
    { key: "rcdRating", label: "RCD IΔn (mA)", no: 7, group: "Protective device", center: true },
    { key: "maxZsPermitted", label: "Maximum permitted Zs (Ω)", no: 8, group: "Protective device", center: true },
    { key: "referenceMethod", label: "Reference Method", no: 9, group: "Conductor details", center: true },
    { key: "pointsServed", label: "Number of points served", no: 10, group: "Conductor details", center: true },
    { key: "conductorSizeLive", label: "Live (mm²)", no: 11, group: "Conductor details", center: true },
    { key: "conductorSizeCpc", label: "cpc (mm²)", no: 12, group: "Conductor details", center: true },
    { key: "ringLine", label: "r₁ (line)", no: 13, group: "Ring final circuit continuity (Ω)", center: true },
    { key: "ringNeutral", label: "rₙ (neutral)", no: 14, group: "Ring final circuit continuity (Ω)", center: true },
    { key: "ringCpc", label: "r₂ (cpc)", no: 15, group: "Ring final circuit continuity (Ω)", center: true },
    { key: "continuityR1R2", label: "(R₁+R₂)", no: 16, group: "Continuity (Ω)", center: true },
    { key: "continuityR2", label: "R₂", no: 17, group: "Continuity (Ω)", center: true },
    { key: "testVoltage", label: "Test Voltage (V)", no: 18, group: "Insulation Resistance (MΩ)", center: true },
    { key: "insulationResistanceLN", label: "Live-Live", no: 19, group: "Insulation Resistance (MΩ)", center: true },
    { key: "insulationResistanceLPE", label: "Live-Earth", no: 20, group: "Insulation Resistance (MΩ)", center: true },
    { key: "polarity", label: "Polarity", no: 21, w: "4%", center: true },
    { key: "zs", label: "Maximum measured Zs (Ω)", no: 22, w: "6%", center: true },
    { key: "rcdTripTime", label: "Disconnection time (ms)", no: 23, group: "RCD", center: true },
    { key: "rcdButton", label: "RCD test button operation", no: 24, group: "RCD", center: true },
    { key: "afddButton", label: "Manual AFDD test button operation", no: 25, w: "6%", center: true },
    { key: "observations", label: "Remarks", no: 26, w: "9%" },
  ];
  const render = (row: Row, col: Col): string => {
    switch (col.key) {
      case "overcurrentRating":
        return S(row.overcurrentRating);
      case "rcdRating":
        return row.rcdPresent ? S(row.rcdRating) : "";
      case "polarity":
        return row.polarity ? "✓" : "";
      default:
        return S(row[col.key]);
    }
  };
  return (
    <>
      <p className="mb-1 text-[11px] font-bold uppercase">Generic Schedule of Test Results</p>
      <div className="mb-1.5 grid grid-cols-2 gap-x-4 gap-y-0.5 text-[8.5px] text-gray-700">
        <span>DB reference no _________________________</span>
        <span>Zs at DB (Ω) ______ Ipf at DB (kA) ______</span>
        <span>Location _________________________</span>
        <span>
          <span className="mr-2">Correct supply polarity confirmed ☐</span>Phase sequence confirmed (where appropriate)
          ☐
        </span>
      </div>
      {circuits.length ? (
        <ScheduleTable columns={cols} rows={circuits} cellRender={render} rowPart={(i) => `circuit:${i}`} />
      ) : (
        <CertPart id="circuits-empty">
          <ScheduleTable columns={cols} rows={circuits} minRows={6} cellRender={render} />
        </CertPart>
      )}
      <div className="mt-1.5 text-[8.5px] text-gray-700">
        <span className="font-semibold">Details of test instruments used (state serial and/or asset numbers):</span>{" "}
        Continuity ______ · Insulation resistance ______ · Earth fault loop impedance ______ · RCD ______ · Earth
        electrode resistance ______
      </div>
      <ScheduleSignOff
        label="Tested by:"
        name={S(r.inspector_name)}
        signature={signatureOf(r, "inspector")}
        date={inspectorSignedOn(r)}
        className="mt-1"
      />
    </>
  );
}

/* ----------------------------------------------------------------------------
 * EICR — Electrical Installation Condition Report
 * ------------------------------------------------------------------------- */
/** Section K classification codes — the exact statutory key printed on the EICR. */
const EICR_CODE_KEY: [string, string][] = [
  ["C1", "Danger present. Risk of injury. Immediate remedial action required"],
  ["C2", "Potentially dangerous - urgent remedial action required"],
  ["C3", "Improvement recommended"],
  ["FI", "Further investigation required without delay"],
];

function ObservationsPanel({ r }: { r: Row }) {
  const observations = Array.isArray(r.observations) ? (r.observations as Row[]) : [];
  const cols: Col[] = [
    { key: "no", label: "No.", w: "5%", center: true },
    { key: "location", label: "Location", w: "18%" },
    { key: "observation", label: "Observation(s) — include schedule reference, as appropriate" },
    { key: "classification", label: "Classification code", w: "12%", center: true },
  ];
  const rows: Row[] = observations.map((o, i) => ({
    no: i + 1,
    location: S(o.location),
    observation: [S(o.description), S(o.recommendation), o.rectified === true ? "Rectified on site" : ""]
      .filter(Boolean)
      .join(" — "),
    classification: S(o.code),
  }));
  return (
    <>
      <CertPart id="observations">
      <SectionBar letter="K" title="Observations" />
      <p className="mt-1 mb-1 text-[8.5px] leading-snug text-gray-600">
        Referring to the attached schedules of inspection and test results, and subject to the limitations specified at
        the Extent and limitations of inspection and testing section — No remedial action is required ☐ · The following
        observations are made ☐ (see below):
      </p>
      <ScheduleTable columns={cols} rows={rows} minRows={rows.length ? 0 : 5} />
      </CertPart>
      <div className="mt-1.5 border border-gray-400">
        <div className="bg-gray-100 px-1.5 py-[3px] text-[8px] leading-snug text-gray-700">
          One of the following codes, as appropriate, has been allocated to each of the observations made above to
          indicate to the person(s) responsible for the installation the degree of urgency for remedial action.
        </div>
        <div className="px-1.5 py-1">
          {EICR_CODE_KEY.map(([c, meaning]) => (
            <p key={c} className="text-[8.5px] leading-snug text-gray-700">
              <span className="mr-1 font-bold">{c} –</span>
              {meaning}
            </p>
          ))}
        </div>
      </div>
    </>
  );
}

function EicrForm({ r, biz, brand }: FormProps) {
  const cond = S(r.overall_condition);
  return (
    <>
      <FormSheet first>
        <Header r={r} biz={biz} brand={brand} type="eicr" />

        <CertPart id="installation">
        <SectionBar letter="A" title="Details of the person ordering the report" />
        <GridRow top>
          <Cell label="Name" value={r.client_name} grow={1.4} />
          <Cell label="Address" value={r.client_address} grow={2.2} />
        </GridRow>

        <SectionBar letter="B" title="Reason for producing this report" />
        <GridRow top>
          <Cell label="Reason for producing this report" value={r.reason_for_inspection} grow={2.2} />
          <Cell label="Date(s) on which inspection and testing was carried out" value={fmtDate(r.date_of_inspection)} grow={1.2} />
        </GridRow>

        <SectionBar letter="C" title="Details of the installation which is the subject of this report" />
        <GridRow top>
          <Cell label="Occupier" value={r.installation_occupier} grow={1.2} />
          <Cell label="Address" value={r.installation_address} grow={2.2} />
        </GridRow>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-x border-b border-gray-400 px-2 py-1.5">
          <span className="text-[8px] font-semibold uppercase text-gray-500">Description of premises:</span>
          <Tick label="Domestic" checked={ticked(r, "premises_type", "domestic")} />
          <Tick label="Commercial" checked={ticked(r, "premises_type", "commercial")} />
          <Tick label="Industrial" checked={ticked(r, "premises_type", "industrial")} />
          <Tick label="Other (include brief description)" checked={ticked(r, "premises_type", "other")} />
        </div>
        <GridRow>
          <Cell label="Estimated age of wiring system (years)" value="" grow={1.2} />
          <Cell label="Evidence of additions / alterations (Yes / No / Not apparent) — estimate age (years)" value={choiceText(r, "alterations_evidence")} grow={1.6} />
        </GridRow>
        <GridRow>
          <Cell label="Installation records available? (Regulation 651.1) (Yes / No)" value={choiceText(r, "records_available")} grow={1.6} />
          <Cell label="Date of last inspection" value="" grow={1.2} />
        </GridRow>
        </CertPart>

        <SectionBar letter="D" title="Extent and limitations of inspection and testing" />
        <CertPart id="installation">
        <TextBlock label="Extent of the electrical installation covered by this report" value={r.installation_description} />
        </CertPart>
        <TextBlock label="Agreed limitations including the reasons (see Regulation 653.2)" value="" />
        <GridRow>
          <Cell label="Agreed with" value="" grow={2.4} />
          <Cell label="Operational limitations including the reasons (see page no.)" value="" grow={2.4} />
        </GridRow>
        <Declaration>
          The inspection and testing detailed in this report and accompanying schedules have been carried out in
          accordance with BS 7671:2018 (IET Wiring Regulations) as amended to ____. It should be noted that cables
          concealed within trunking and conduits, under floors, in roof spaces, and generally within the fabric of the
          building or underground, have <strong>not</strong> been inspected unless specifically agreed between the client
          and inspector prior to the inspection.
        </Declaration>

        <SectionBar letter="E" title="Summary of the condition of the installation" />
        <CertPart id="observations">
        <TextBlock
          label="General condition of the installation (in terms of electrical safety)"
          value={r.overall_comments}
          minH={40}
        />
        <AssessmentBox outcome={cond || null} />
        </CertPart>
        <Declaration>
          *An unsatisfactory assessment indicates that dangerous (code C1) and/or potentially dangerous (code C2)
          conditions have been identified.
        </Declaration>

        <SectionBar letter="F" title="Recommendations" />
        <Declaration>
          Where the overall assessment of the suitability of the installation for continued use above is stated as
          UNSATISFACTORY, I / we recommend that any observations classified as &lsquo;Danger present&rsquo; (code C1) or
          &lsquo;Potentially dangerous&rsquo; (code C2) are acted upon as a matter of urgency. Investigation without delay
          is recommended for observations identified as &lsquo;Further investigation required&rsquo; (code FI).
          Observations classified as &lsquo;Improvement recommended&rsquo; (code C3) should be given due consideration.
        </Declaration>
        <GridRow>
          <Cell
            label="Subject to the necessary remedial action being taken, I / we recommend that the installation is further inspected and tested by (date)"
            value={fmtDate(r.date_of_next_inspection)}
            strong
            grow={3}
          />
        </GridRow>

        <SectionBar letter="G" title="Declaration" />
        <Declaration>
          I/We, being the person(s) responsible for the inspection and testing of the electrical installation (as
          indicated by my/our signatures below), particulars of which are described above, having exercised reasonable
          skill and care when carrying out the inspection and testing, hereby declare that the information in this report,
          including the observations and the attached schedules, provides an accurate assessment of the condition of the
          electrical installation taking into account the stated extent and limitations in section D of this report.
        </Declaration>
        <div className="mt-1 flex divide-x divide-gray-400 border border-gray-400">
          <SignatoryColumn
            role="Inspected and tested by"
            name={S(r.inspector_name)}
            position={S(r.inspector_position)}
            company={S(r.contractor_name)}
            date={inspectorSignedOn(r)}
            signature={signatureOf(r, "inspector")}
          />
          <SignatoryColumn
            role="Report authorised for issue by"
            name={S(r.contractor_name)}
            company={S(r.contractor_registration)}
            date={fmtDate(r.date_of_inspection)}
            signature={signatureOf(r, "authoriser")}
          />
        </div>

        <SectionBar letter="H" title="Schedule(s)" />
        <Declaration>
          ____ schedule(s) of inspection and ____ schedule(s) of test results are attached. The attached schedule(s) are
          part of this document and this report is valid only when they are attached to it.
        </Declaration>
      </FormSheet>

      <FormSheet>
        <Header r={r} biz={biz} brand={brand} type="eicr" />
        <SupplyPanel r={r} letter="I" />
        <ParticularsPanel r={r} letter="J" />
        <div className="mt-3" />
        <ObservationsPanel r={r} />
      </FormSheet>

      <FormSheet>
        <Header r={r} biz={biz} brand={brand} type="eicr" />
        <ConditionReportInspectionSchedule r={r} />
      </FormSheet>

      <FormSheet landscape>
        <Header r={r} biz={biz} brand={brand} type="eicr" />
        <TestResultsSchedule r={r} />
      </FormSheet>
    </>
  );
}

/* ----------------------------------------------------------------------------
 * EIC — Electrical Installation Certificate
 * ------------------------------------------------------------------------- */
function EicForm({ r, biz, brand }: FormProps) {
  const inspDate = fmtDate(r.date_of_inspection);
  return (
    <>
      <FormSheet first>
        <Header r={r} biz={biz} brand={brand} type="eic" />

        <CertPart id="installation">
        <SectionBar title="Details of the client" />
        <GridRow top>
          <Cell label="Client" value={r.client_name} grow={1.4} />
          <Cell label="Address" value={r.client_address} grow={2} />
        </GridRow>

        <SectionBar title="Installation address" />
        <GridRow top>
          <Cell label="Installation address" value={r.installation_address} grow={3} />
        </GridRow>

        <SectionBar title="Description and extent of the installation" />
        <div className="flex divide-x divide-gray-400 border-x border-b border-gray-400">
          <div className="min-w-0 flex-[2.4]">
            <Cell label="Description of installation" value={r.installation_description} />
            <div className="border-t border-gray-400">
              <Cell label="Extent of installation covered by this Certificate (use continuation sheet if necessary)" value="" grow={1} />
            </div>
          </div>
          <div className="flex w-[34%] shrink-0 flex-col justify-around px-2 py-1">
            <Tick label="New installation" checked={ticked(r, "work_type", "new")} />
            <Tick label="Addition to an existing installation" checked={ticked(r, "work_type", "addition")} />
            <Tick label="Alteration to an existing installation" checked={ticked(r, "work_type", "alteration")} />
          </div>
        </div>
        </CertPart>

        <SectionBar title="For design" />
        <Declaration>
          I/We being the person(s) responsible for the design of the electrical installation (as indicated by my/our
          signatures below), particulars of which are described above, having exercised reasonable skill and care when
          carrying out the design and additionally where this certificate applies to an addition or alteration the safety
          of the existing installation is not impaired, hereby CERTIFY that the design work for which I/we have been
          responsible is to the best of my/our knowledge and belief in accordance with BS 7671:2018, amended to ____
          (date) except for the departures, if any, detailed as follows:
        </Declaration>
        <TextBlock label="Details of departures from BS 7671 (Regulations 120.3, 133.1.3 and 133.5)" value="" minH={22} />
        <TextBlock label="Details of permitted exceptions (Regulation 411.3.3) — where applicable, a suitable risk assessment(s) must be attached" value="" minH={22} />
        <div className="border-x border-b border-gray-400 px-2 py-1 text-[8.5px] text-gray-600">
          The extent of liability of the signatory or signatories is limited to the work described above as the subject of
          this Certificate.
        </div>
        <SigLine role="Designer No 1" name={S(r.inspector_name)} date={inspDate} signature={signatureOf(r, "designer")} />
        <SigLine role="Designer No 2 (where there is mutual responsibility for the design)" name="" date="" />

        <SectionBar title="For construction" />
        <Declaration>
          I being the person responsible for the construction of the electrical installation (as indicated by my signature
          below), particulars of which are described above, having exercised reasonable skill and care when carrying out
          the construction hereby CERTIFY that the construction work for which I have been responsible is to the best of my
          knowledge and belief in accordance with BS 7671:2018, amended to ____ (date) except for the departures, if any,
          detailed as follows:
        </Declaration>
        <TextBlock label="Details of departures from BS 7671 (Regulations 120.3 and 133.5)" value="" minH={22} />
        <SigLine role="Constructor" name={S(r.contractor_name)} date={inspDate} signature={signatureOf(r, "installer")} />

        <SectionBar title="For inspection & testing" />
        <Declaration>
          I being the person responsible for the inspection &amp; testing of the electrical installation (as indicated by
          my signature below), particulars of which are described above, having exercised reasonable skill and care when
          carrying out the inspection &amp; testing hereby CERTIFY that the work for which I have been responsible is to
          the best of my knowledge and belief in accordance with BS 7671:2018, amended to ____ (date) except for the
          departures, if any, detailed as follows:
        </Declaration>
        <TextBlock label="Details of departures from BS 7671 (Regulations 120.3 and 133.5)" value="" minH={22} />
        <SigLine
          role="Inspector"
          name={S(r.inspector_name)}
          date={inspectorSignedOn(r)}
          signature={signatureOf(r, "inspector")}
        />

        <SectionBar title="Next inspection" />
        <GridRow top>
          <Cell
            label="I/We the designer(s), recommend that this installation is further inspected and tested after an interval of not more than (years/months)"
            value={fmtDate(r.date_of_next_inspection)}
            strong
            grow={3}
          />
        </GridRow>
      </FormSheet>

      <FormSheet>
        <Header r={r} biz={biz} brand={brand} type="eic" />

        <SectionBar title="Particulars of signatories to the Electrical Installation Certificate" />
        <GridRow top>
          <Cell label="Designer (No 1) — Name" value={r.inspector_name} grow={1.4} />
          <Cell label="Company" value={r.contractor_name} grow={1.6} />
          <Cell label="Address / Postcode / Tel No." value="" grow={1.6} />
        </GridRow>
        <GridRow>
          <Cell label="Designer (No 2) (if applicable) — Name" value="" grow={1.4} />
          <Cell label="Company" value="" grow={1.6} />
          <Cell label="Address / Postcode / Tel No." value="" grow={1.6} />
        </GridRow>
        <GridRow>
          <Cell label="Constructor — Name" value={r.contractor_name} grow={1.4} />
          <Cell label="Company" value={r.contractor_name} grow={1.6} />
          <Cell label="Address / Postcode / Tel No." value="" grow={1.6} />
        </GridRow>
        <GridRow>
          <Cell label="Inspector — Name" value={r.inspector_name} grow={1.4} />
          <Cell label="Company" value={r.contractor_name} grow={1.6} />
          <Cell label="Address / Postcode / Tel No." value="" grow={1.6} />
        </GridRow>

        <SupplyPanel r={r} />
        <ParticularsPanel r={r} />

        <SectionBar title="Comments on existing installation (in the case of an addition or alteration see Regulation 644.1.2)" />
        <TextBlock label="Comments" value={r.overall_comments} minH={40} />

        <SectionBar title="Schedules" />
        <Declaration>
          The attached Schedules are part of this document and this Certificate is valid only when they are attached to
          it. ____ Schedules of Inspections and ____ Schedules of Test Results are attached.
        </Declaration>
      </FormSheet>

      <FormSheet>
        <Header r={r} biz={biz} brand={brand} type="eic" />
        <NewWorkInspectionSchedule r={r} />
      </FormSheet>

      <FormSheet landscape>
        <Header r={r} biz={biz} brand={brand} type="eic" />
        <TestResultsSchedule r={r} />
      </FormSheet>
    </>
  );
}

/* ----------------------------------------------------------------------------
 * MEIWC — Minor Electrical Installation Works Certificate (single page, 4 parts)
 * ------------------------------------------------------------------------- */
function MeiwcForm({ r, biz, brand }: FormProps) {
  const circuit = (Array.isArray(r.circuits) ? (r.circuits as Row[]) : [])[0] ?? {};
  return (
    <FormSheet first>
      <Header r={r} biz={biz} brand={brand} type="meiwc" />
      <p className="mb-1.5 text-[8.5px] font-semibold text-gray-600">
        To be used only for minor electrical work which does not include the provision of a new circuit.
      </p>

      <CertPart id="installation">
      <SectionBar title="Part 1: Description of the minor works" />
      <GridRow top>
        <Cell label="1. Details of the Client" value={r.client_name} grow={2} />
        <Cell label="Date minor works completed" value={fmtDate(r.date_of_inspection)} grow={1.2} />
      </GridRow>
      <GridRow>
        <Cell label="2. Installation location/address" value={r.installation_address} grow={3} />
      </GridRow>
      <GridRow>
        <Cell label="3. Description of the minor works" value={r.installation_description} grow={3} />
      </GridRow>
      </CertPart>
      <TextBlock
        label="4. Details of departures, if any, from BS 7671:2018 for the circuit altered or extended (Regulation 120.3, 133.1.3 and 133.5) — where applicable, a suitable risk assessment(s) must be attached (risk assessment attached ☐)"
        value=""
        minH={22}
      />
      <TextBlock
        label="5. Comments on (including any defects observed in) the existing installation (Regulation 644.1.2)"
        value={r.overall_comments}
        minH={26}
      />

      <CertPart id="supply">
      <SectionBar title="Part 2: Presence and adequacy of installation earthing and bonding arrangements (Regulation 132.16)" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-x border-b border-t border-gray-400 px-2 py-1.5">
        <span className="text-[8px] font-semibold uppercase text-gray-500">1. System earthing arrangement:</span>
        <Tick label="TN-S" checked={S(r.earthing_type).toUpperCase() === "TN-S"} />
        <Tick label="TN-C-S" checked={S(r.earthing_type).toUpperCase() === "TN-C-S"} />
        <Tick label="TT" checked={S(r.earthing_type).toUpperCase() === "TT"} />
      </div>
      <GridRow>
        <Cell label="2. Earth fault loop impedance at distribution board (Zdb) supplying the final circuit (Ω)" value="" grow={3} />
      </GridRow>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-x border-b border-gray-400 px-2 py-1.5">
        <span className="text-[8px] font-semibold uppercase text-gray-500">3. Presence of adequate main protective conductors:</span>
        <Tick label="Earthing conductor" checked={ticked(r, "earthing_conductor_verified", "yes")} />
        <span className="text-[8.5px] text-gray-600">Main protective bonding conductor(s) to:</span>
        <Tick label="Water" checked={ticked(r, "main_bonding_to", "water")} />
        <Tick label="Gas" checked={ticked(r, "main_bonding_to", "gas")} />
        <Tick label="Oil" checked={ticked(r, "main_bonding_to", "oil")} />
        <Tick label="Structural steel" checked={ticked(r, "main_bonding_to", "steel")} />
        <Tick label="Other" checked={ticked(r, "main_bonding_to", "other")} />
      </div>
      </CertPart>

      <CertPart id="circuit:0">
      <SectionBar title="Part 3: Circuit details" />
      <GridRow top>
        <Cell label="DB Reference No." value="" grow={1.2} />
        <Cell label="DB Location and type" value="" grow={2} />
      </GridRow>
      <GridRow>
        <Cell label="Circuit No." value={S(circuit.circuitNumber)} grow={1} />
        <Cell label="Circuit description" value={S(circuit.circuitDesignation)} grow={2.4} />
      </GridRow>
      <GridRow>
        <Cell label="Circuit overcurrent protective device — BS(EN)" value={S(circuit.overcurrentDevice)} />
        <Cell label="Type" value={S(circuit.ocpdType)} />
        <Cell label="Rating (A)" value={S(circuit.overcurrentRating)} />
      </GridRow>
      <GridRow>
        <Cell label="Conductor sizes — Live (mm²)" value={S(circuit.conductorSizeLive)} />
        <Cell label="cpc (mm²)" value={S(circuit.conductorSizeCpc)} />
      </GridRow>

      <SectionBar title="Part 4: Test results for the circuit altered or extended (where relevant and practicable)" />
      <GridRow top>
        <Cell label="Protective conductor continuity — R₁+R₂ (Ω)" value={S(circuit.continuityR1R2)} center />
        <Cell label="or R₂ (Ω)" value={S(circuit.continuityR2)} center />
      </GridRow>
      <GridRow>
        <Cell label="Continuity of ring final circuit conductors — L/L (Ω)" value={S(circuit.ringLine)} center />
        <Cell label="N/N (Ω)" value={S(circuit.ringNeutral)} center />
        <Cell label="cpc/cpc (Ω)" value={S(circuit.ringCpc)} center />
      </GridRow>
      <GridRow>
        <Cell label="Insulation resistance — Live-Live (MΩ)" value={S(circuit.insulationResistanceLN)} center />
        <Cell label="Live-Earth (MΩ)" value={S(circuit.insulationResistanceLPE)} center />
        <Cell label="Polarity satisfactory" value={circuit.polarity ? "✓" : ""} center />
        <Cell label="Maximum measured earth fault loop impedance Zs (Ω)" value={S(circuit.zs)} center />
      </GridRow>
      <GridRow>
        <Cell label="RCD operation — Rated residual operating current IΔn (mA)" value={S(circuit.rcdRating)} center />
        <Cell label="Disconnection time (ms)" value={S(circuit.rcdTripTime)} center />
        <Cell label="Satisfactory test button operation" value={S(circuit.rcdButton)} center />
      </GridRow>
      </CertPart>

      <SectionBar title="Part 5: Declaration" />
      <Declaration>
        I certify that the work covered by this certificate does not impair the safety of the existing installation and
        the work has been designed, constructed, inspected and tested in accordance with BS 7671:2018 (IET Wiring
        Regulations) amended to ____ (date) and that to the best of my knowledge and belief, at the time of my inspection,
        complied with BS 7671 except as detailed in Part 1 above.
      </Declaration>
      <div className="mt-1 flex divide-x divide-gray-400 border border-gray-400">
        <SignatoryColumn
          role="Certified by"
          name={S(r.inspector_name)}
          company={S(r.contractor_name)}
          position={S(r.inspector_position)}
          address=""
          date={inspectorSignedOn(r)}
          signature={signatureOf(r, "installer") ?? signatureOf(r, "inspector")}
        />
      </div>
    </FormSheet>
  );
}

/* ----------------------------------------------------------------------------
 * PAT — IET Code of Practice for In-Service Inspection & Testing of Electrical
 * Equipment. Printed to the Form V.1 (equipment register) + Form V.2 (equipment
 * formal visual and combined inspection and test record) structure & headings.
 * Driven off type_data.details + type_data.tables.appliances.
 * ------------------------------------------------------------------------- */
function PatForm({ r, biz, brand }: FormProps) {
  const td = (r.type_data as SpecialistTypeData) ?? {};
  const details = td.details ?? {};
  const appliances = (td.tables?.appliances ?? []) as Row[];

  const registerCols: Col[] = [
    { key: "asset_id", label: "Equipment ID no.", w: "12%" },
    { key: "location", label: "Location", w: "16%" },
    { key: "appliance", label: "Equipment description", w: "26%" },
    { key: "serial", label: "Serial no.", w: "14%" },
    { key: "freq_fvi", label: "Frequency of formal visual inspection", group: "Frequency of", center: true },
    { key: "freq_cit", label: "Frequency of combined inspection and test", group: "Frequency of", center: true },
  ];

  const recordCols: Col[] = [
    { key: "asset_id", label: "Equipment ID No.", w: "8%" },
    { key: "appliance", label: "Description", w: "15%" },
    { key: "class", label: "Construction Class", w: "8%", center: true },
    { key: "type", label: "Type (S, IT, M, P, H, F)", w: "8%", center: true },
    { key: "location", label: "Location", w: "12%" },
    { key: "visual", label: "Condition (✓ or ✗)", w: "7%", center: true },
    { key: "earth", label: "Continuity (Ω)", w: "8%", center: true },
    { key: "insulation", label: "Insulation Resistance (MΩ)", w: "8%", center: true },
    { key: "polarity", label: "Polarity (✓ or ✗)", w: "6%", center: true },
    { key: "functional", label: "Function (✓ or ✗)", w: "6%", center: true },
    { key: "result", label: "Suitable for continued use (Y or N)", w: "8%", center: true },
    { key: "comments", label: "Comments", w: "10%" },
  ];

  return (
    <>
      <FormSheet first landscape>
        <Header r={r} biz={biz} brand={brand} type="pat" />

        <SectionBar title="Form V.1 — Equipment register" />
        <GridRow top>
          <Cell label="Organization" value={r.contractor_name ?? biz?.business_name} grow={1.6} />
          <Cell label="Address" value={r.installation_address} grow={2} />
          <Cell label="Responsible person" value={r.client_name} grow={1.4} />
          <Cell label="Date" value={fmtDate(r.date_of_inspection)} grow={1} />
        </GridRow>
        <div className="mt-1">
          <ScheduleTable columns={registerCols} rows={appliances} minRows={appliances.length ? 0 : 8} />
        </div>

        <SectionBar title="Form V.2 — Equipment formal visual and combined inspection and test record" />
        <GridRow top>
          <Cell label="Inspector — Name" value={r.inspector_name} grow={1.4} />
          <Cell label="Organization" value={r.contractor_name ?? biz?.business_name} grow={1.6} />
          <Cell label="Client" value={r.client_name} grow={1.4} />
          <Cell label="Date" value={fmtDate(r.date_of_inspection)} grow={1} />
        </GridRow>
        <GridRow>
          <Cell label="Activity" value={details.activity} grow={1.4} />
          <Cell label="Test instrument / serial" value={details.test_instrument} grow={1.4} />
          <Cell label="Overall result" value={details.overall_result} grow={1} />
          <Cell label="Recommended retest date" value={fmtDate(details.next_test_date)} grow={1} />
        </GridRow>
        <div className="mt-1">
          <ScheduleTable
            columns={recordCols}
            rows={appliances}
            minRows={appliances.length ? 0 : 8}
            cellRender={(row, col) => {
              if (col.key === "polarity") return row.polarity === "" || row.polarity == null ? "" : S(row.polarity);
              return S(row[col.key]);
            }}
          />
        </div>
        <p className="mt-1 text-[8px] text-gray-600">
          Note: (✓) indicates pass, (✗) indicates fail, (N/A) not applicable, (N/C) not checked. Earth continuity (Class
          I) recorded as value less the supply cable, with the total (incl. lead) in brackets. Insulation resistance at
          500 V d.c.
        </p>

        <SectionBar title="Declaration" />
        <Declaration>{specialistSpec("pat").declaration}</Declaration>
        {S(r.overall_comments).trim() ? (
          <div className="mt-1">
            <TextBlock label="Comments / limitations" value={r.overall_comments} />
          </div>
        ) : null}
        <div className="mt-1 flex divide-x divide-gray-400 border border-gray-400">
          <SignatureBlock
            role="Inspected & tested by"
            name={S(r.inspector_name)}
            position={S(r.inspector_position)}
            date={inspectorSignedOn(r)}
            signature={signatureOf(r, "inspector")}
          />
          <SignatureBlock
            role="For / on behalf of (duty-holder)"
            name={S(r.contractor_name)}
            company={S(r.contractor_registration)}
            date={fmtDate(r.date_of_inspection)}
          />
        </div>
      </FormSheet>
    </>
  );
}

/* ----------------------------------------------------------------------------
 * Specialist forms (fire alarm, emergency lighting, EV, solar PV, battery, DNO)
 * — faithful boxed form driven by the specialist spec + type_data. Priority-2:
 * left as-is pending the founder's official source forms.
 * ------------------------------------------------------------------------- */
function SpecialistForm({ r, biz, brand, type }: FormProps & { type: SpecialistCertType }) {
  const spec = specialistSpec(type);
  const td = (r.type_data as SpecialistTypeData) ?? {};
  const details = td.details ?? {};
  const tables = td.tables ?? {};

  // Chunk the spec's detail fields into rows of up to 3 boxed cells.
  const detailRows: (typeof spec.details)[] = [];
  for (let i = 0; i < spec.details.length; i += 3) detailRows.push(spec.details.slice(i, i + 3));

  return (
    <FormSheet first>
      <Header r={r} biz={biz} brand={brand} type={type} />

      <SectionBar title="Client & installation" />
      <GridRow top>
        <Cell label="Client" value={r.client_name} grow={1.3} />
        <Cell label="Client address" value={r.client_address} grow={2} />
      </GridRow>
      <GridRow>
        <Cell label="Occupier" value={r.installation_occupier} grow={1.2} />
        <Cell label="Installation address" value={r.installation_address} grow={2.2} />
      </GridRow>
      <GridRow>
        <Cell label="Description of the installation / system" value={r.installation_description} grow={2.4} />
        <Cell label="Date of inspection / test" value={fmtDate(r.date_of_inspection)} grow={1} />
        <Cell label="Retest / next due" value={fmtDate(r.date_of_next_inspection)} grow={1} />
      </GridRow>

      <SectionBar title="Contractor & inspector" />
      <GridRow top>
        <Cell label="Contractor" value={r.contractor_name} grow={1.4} />
        <Cell label="Registration / scheme" value={r.contractor_registration} grow={1.4} />
        <Cell label="Inspector / tester" value={r.inspector_name} grow={1.4} />
        <Cell label="Position" value={r.inspector_position} grow={1} />
      </GridRow>

      {spec.details.length ? (
        <>
          <SectionBar title="System details" />
          {detailRows.map((group, gi) => (
            <GridRow key={gi} top={gi === 0}>
              {group.map((f) => (
                <Cell key={f.key} label={f.label} value={details[f.key]} />
              ))}
              {group.length < 3 && gi === detailRows.length - 1
                ? Array.from({ length: 3 - group.length }, (_, k) => <Cell key={`pad-${k}`} label="" value="" />)
                : null}
            </GridRow>
          ))}
        </>
      ) : null}

      {spec.tables.map((tbl) => {
        const rows = (tables[tbl.key] ?? []) as Row[];
        const cols: Col[] = tbl.columns.map((c) => ({ key: c.key, label: c.label }));
        return (
          <div key={tbl.key}>
            <SectionBar title={tbl.label} />
            <ScheduleTable columns={cols} rows={rows} minRows={rows.length ? 0 : 4} />
          </div>
        );
      })}

      <SectionBar title="Declaration" />
      <Declaration>{spec.declaration}</Declaration>
      {S(r.overall_comments).trim() ? (
        <div className="mt-1">
          <TextBlock label="Comments / limitations" value={r.overall_comments} />
        </div>
      ) : null}
      <div className="mt-1 flex divide-x divide-gray-400 border border-gray-400">
        <SignatureBlock
          role="Inspected & tested by"
          name={S(r.inspector_name)}
          position={S(r.inspector_position)}
          date={inspectorSignedOn(r)}
          signature={signatureOf(r, "inspector")}
        />
        <SignatureBlock
          role="For / on behalf of"
          name={S(r.contractor_name)}
          company={S(r.contractor_registration)}
          date={fmtDate(r.date_of_inspection)}
        />
      </div>
    </FormSheet>
  );
}

/** Dispatch a certificate row to its faithful per-type document. */
export function CertForm({ type, r, biz, brand }: { type: CertType } & FormProps) {
  if (type === "eicr") return <EicrForm r={r} biz={biz} brand={brand} />;
  if (type === "eic") return <EicForm r={r} biz={biz} brand={brand} />;
  if (type === "meiwc") return <MeiwcForm r={r} biz={biz} brand={brand} />;
  if (type === "pat") return <PatForm r={r} biz={biz} brand={brand} />;
  if (isSpecialistType(type)) return <SpecialistForm r={r} biz={biz} brand={brand} type={type} />;
  // Fallback (should be unreachable — every CertType is handled above).
  return <EicrForm r={r} biz={biz} brand={brand} />;
}
