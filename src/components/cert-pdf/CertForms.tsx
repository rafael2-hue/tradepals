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
import { OBSERVATION_CODES, OBSERVATION_CODE_META, type CertType } from "@/lib/certificates-types";
import { CERT_TYPE_META } from "@/lib/certificates-types";
import { specialistSpec, isSpecialistType, type SpecialistCertType, type SpecialistTypeData } from "@/lib/specialist-certs";
import {
  type Row,
  type Col,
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
  SignatureBlock,
  Declaration,
} from "./primitives";

export type Biz = {
  business_name?: string | null;
  logo_url?: string | null;
  phone?: string | null;
  email?: string | null;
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

function contactLine(biz: Biz): string {
  return [biz?.phone, biz?.email].filter(Boolean).join("  ·  ");
}

function Header({ r, biz, brand, type }: FormProps & { type: CertType }) {
  const meta = CERT_TYPE_META[type];
  return (
    <TitleBlock
      title={meta.full}
      standard={meta.label}
      formRef={FORM_REF[type]}
      business={S(biz?.business_name)}
      logoUrl={biz?.logo_url}
      contact={contactLine(biz)}
      serial={S(r.certificate_number)}
      brand={brand}
    />
  );
}

/* ----------------------------------------------------------------------------
 * Supply characteristics & earthing — shared by EICR / EIC. Faithful to the model
 * form's "Supply characteristics and earthing arrangements" panel; fields we don't
 * store render as empty boxes (correct for a form).
 * ------------------------------------------------------------------------- */
function SupplyPanel({ r }: { r: Row }) {
  return (
    <>
      <SectionBar title="Supply characteristics and earthing arrangements" />
      <GridRow top>
        <Cell label="Earthing arrangement" value={r.earthing_type} grow={1.3} />
        <Cell label="Number & type of live conductors" value={r.supply_type} grow={1.6} />
        <Cell label="Nature of supply parameters" value="" grow={1.4} />
      </GridRow>
      <GridRow>
        <Cell label="Nominal voltage U/U₀ (V)" value="" />
        <Cell label="Nominal frequency f (Hz)" value="" />
        <Cell label="Prospective fault current Ipf (kA)" value="" />
        <Cell label="External earth-fault loop impedance Ze (Ω)" value="" />
      </GridRow>
      <GridRow>
        <Cell label="Main protective device — BS(EN)" value="" />
        <Cell label="Type" value="" />
        <Cell label="Rated current (A)" value="" />
        <Cell label="Supply protective device rating (A)" value="" />
      </GridRow>
    </>
  );
}

function ParticularsPanel({ r }: { r: Row }) {
  return (
    <>
      <SectionBar title="Particulars of the installation at the origin" />
      <GridRow top>
        <Cell label="Means of earthing" value="" />
        <Cell label="Main earthing conductor — csa (mm²)" value="" />
        <Cell label="Main protective bonding — csa (mm²)" value="" />
      </GridRow>
      <GridRow>
        <Cell label="Main switch / switch-fuse — location" value="" />
        <Cell label="BS(EN)" value="" />
        <Cell label="Rated current / voltage" value="" />
        <Cell label="No. of poles" value="" />
      </GridRow>
    </>
  );
}

/* ----------------------------------------------------------------------------
 * Schedule of inspections — a representative BS 7671 outcome checklist. We don't
 * store per-item outcomes, so the Outcome column renders as blank boxes (faithful:
 * a real blank form shows empty outcome cells).
 * ------------------------------------------------------------------------- */
const INSPECTION_ITEMS: string[] = [
  "Condition of service cable & intake equipment",
  "Presence & condition of distributor's / consumer's earthing arrangement",
  "Main protective bonding conductors — presence, size & connections",
  "Consumer unit / distribution board — security & condition",
  "Adequacy of working space / accessibility to equipment",
  "Presence & condition of overcurrent protective devices",
  "Presence & operation of RCD(s) — test button & instrument",
  "Presence of RCD six-monthly test notice / other required notices",
  "Presence of circuit charts / schedules & warning notices",
  "Correct identification of conductors & polarity throughout",
  "Cables correctly supported, protected against mechanical damage",
  "Condition of accessories (switches, socket-outlets, luminaires)",
  "Adequacy of earthing & bonding for special locations",
  "Suitability of accessories for external / hazardous influences",
];

function InspectionSchedule() {
  const cols: Col[] = [
    { key: "no", label: "No.", w: "6%", center: true },
    { key: "item", label: "Item inspected" },
    { key: "outcome", label: "Outcome", w: "18%", center: true },
  ];
  const rows: Row[] = INSPECTION_ITEMS.map((item, i) => ({ no: i + 1, item }));
  return (
    <>
      <SectionBar title="Schedule of inspections" />
      <ScheduleTable columns={cols} rows={rows} />
      <Declaration>
        Outcome codes — ✓ acceptable · C1 danger present · C2 potentially dangerous · C3 improvement recommended · FI
        further investigation · N/A not applicable · LIM limitation. Enter the outcome against each item.
      </Declaration>
    </>
  );
}

/* ----------------------------------------------------------------------------
 * Schedule of circuit details and test results (EICR / EIC) — from `circuits`.
 * ------------------------------------------------------------------------- */
function TestResultsSchedule({ r }: { r: Row }) {
  const circuits = Array.isArray(r.circuits) ? (r.circuits as Row[]) : [];
  const cols: Col[] = [
    { key: "circuitNumber", label: "Ckt no.", w: "4%", center: true },
    { key: "circuitDesignation", label: "Circuit description", w: "14%" },
    { key: "typeOfWiring", label: "Wiring type", w: "7%" },
    { key: "referenceMethod", label: "Ref. method", w: "6%", center: true },
    { key: "conductors", label: "Conductor csa live / cpc (mm²)", w: "8%", center: true },
    { key: "ocpd", label: "OCPD BS(EN) / type / rating (A)", w: "10%" },
    { key: "rcd", label: "RCD BS(EN) / IΔn (mA)", w: "8%" },
    { key: "continuityR1R2", label: "R1+R2 (Ω)", w: "5%", center: true },
    { key: "continuityR2", label: "R2 (Ω)", w: "5%", center: true },
    { key: "insulationResistanceLN", label: "IR L-L/L-N (MΩ)", w: "6%", center: true },
    { key: "insulationResistanceLPE", label: "IR L-E (MΩ)", w: "6%", center: true },
    { key: "polarity", label: "Pol.", w: "4%", center: true },
    { key: "zs", label: "Zs (Ω)", w: "5%", center: true },
    { key: "rcdTripTime", label: "RCD Δt (ms)", w: "6%", center: true },
    { key: "observations", label: "Remarks", w: "8%" },
  ];
  const render = (row: Row, col: Col): string => {
    switch (col.key) {
      case "conductors": {
        const live = S(row.conductorSizeLive);
        const cpc = S(row.conductorSizeCpc);
        return live || cpc ? `${live || "—"} / ${cpc || "—"}` : "";
      }
      case "ocpd": {
        const parts = [S(row.overcurrentDevice), S(row.overcurrentRating) ? `${S(row.overcurrentRating)}A` : ""].filter(Boolean);
        return parts.join(" · ");
      }
      case "rcd":
        return row.rcdPresent ? [S(row.rcdRating) ? `${S(row.rcdRating)}mA` : "RCD"].join(" ") : "";
      case "polarity":
        return row.polarity ? "✓" : "";
      default:
        return S(row[col.key]);
    }
  };
  return (
    <>
      <SectionBar title="Schedule of circuit details and test results" />
      <ScheduleTable columns={cols} rows={circuits} minRows={circuits.length ? 0 : 6} cellRender={render} />
      <Declaration>
        Test instruments used should be recorded with serial numbers. Deviations, limitations and any dangerous or
        potentially dangerous conditions are recorded in the observations / condition report above.
      </Declaration>
    </>
  );
}

/* ----------------------------------------------------------------------------
 * EICR — Electrical Installation Condition Report
 * ------------------------------------------------------------------------- */
function ObservationsPanel({ r }: { r: Row }) {
  const observations = Array.isArray(r.observations) ? (r.observations as Row[]) : [];
  const cols: Col[] = [
    { key: "no", label: "No.", w: "5%", center: true },
    { key: "location", label: "Location", w: "18%" },
    { key: "description", label: "Observation" },
    { key: "recommendation", label: "Recommendation", w: "26%" },
    { key: "code", label: "Class.", w: "8%", center: true },
  ];
  const rows: Row[] = observations.map((o, i) => ({ ...o, no: i + 1 }));
  return (
    <>
      <SectionBar letter="K" title="Observations and recommendations for actions to be taken" />
      <ScheduleTable columns={cols} rows={rows} minRows={rows.length ? 0 : 4} />
      <div className="mt-1.5 border border-gray-400">
        <div className="bg-gray-100 px-1.5 py-[3px] text-[8px] font-bold uppercase tracking-wide text-gray-700">
          Classification codes (IET Guidance Note 3)
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 px-1.5 py-1">
          {OBSERVATION_CODES.map((c) => (
            <p key={c} className="text-[8.5px] leading-snug text-gray-700">
              <span className="mr-1 font-bold">{c}</span>
              {OBSERVATION_CODE_META[c].meaning}
            </p>
          ))}
        </div>
      </div>
    </>
  );
}

function EicrForm({ r, biz, brand }: FormProps) {
  return (
    <>
      <FormSheet first>
        <Header r={r} biz={biz} brand={brand} type="eicr" />

        <SectionBar letter="A" title="Details of the client / person ordering the report" />
        <GridRow top>
          <Cell label="Client" value={r.client_name} grow={1.4} />
          <Cell label="Client address" value={r.client_address} grow={2} />
        </GridRow>

        <SectionBar letter="B" title="Purpose for which this report is required" />
        <GridRow top>
          <Cell label="Reason for producing this report" value={r.reason_for_inspection} grow={2.2} />
          <Cell label="Date(s) of inspection & testing" value={fmtDate(r.date_of_inspection)} grow={1} />
        </GridRow>

        <SectionBar letter="C" title="Details & limitations of the installation which is the subject of this report" />
        <GridRow top>
          <Cell label="Occupier" value={r.installation_occupier} grow={1.2} />
          <Cell label="Installation address" value={r.installation_address} grow={2} />
        </GridRow>
        <GridRow>
          <Cell label="Description of premises" value={r.installation_description} grow={1.6} />
          <Cell label="Estimated age of the installation (years)" value="" grow={1} />
          <Cell label="Evidence of alterations / additions" value="" grow={1} />
        </GridRow>
        <GridRow>
          <Cell label="Installation records available (Reg. 653.1)" value="" grow={1} />
          <Cell label="Date of last inspection" value="" grow={1} />
          <Cell label="Certification body / scheme" value={r.certification_body} grow={1.2} />
        </GridRow>

        <SectionBar letter="D" title="Extent & limitations of the inspection and testing" />
        <TextBlock label="Extent of the electrical installation covered by this report" value={r.installation_description} />
        <TextBlock label="Agreed limitations including the reasons (Reg. 653.2)" value="" />
        <TextBlock label="Operational limitations including the reasons" value="" />

        <SectionBar letter="E" title="Summary of the condition of the installation" />
        <TextBlock
          label="General condition of the installation (in terms of electrical safety)"
          value={r.overall_comments}
          minH={44}
        />
        <AssessmentBox outcome={S(r.overall_condition) || null} />

        <SectionBar letter="F" title="Recommendations & declaration" />
        <GridRow top>
          <Cell
            label="Assessment"
            value={
              S(r.overall_condition) === "unsatisfactory"
                ? "Remedial action required — see observations"
                : S(r.overall_condition) === "satisfactory"
                  ? "Satisfactory for continued use"
                  : ""
            }
            grow={2}
          />
          <Cell label="Recommended date of next inspection" value={fmtDate(r.date_of_next_inspection)} strong grow={1.4} />
        </GridRow>
        <div className="flex divide-x divide-gray-400 border-x border-b border-gray-400">
          <SignatureBlock
            role="Inspected & tested by"
            name={S(r.inspector_name)}
            position={S(r.inspector_position)}
            date={fmtDate(r.date_of_inspection)}
          />
          <SignatureBlock
            role="Report authorised for issue by"
            name={S(r.contractor_name)}
            company={S(r.contractor_registration)}
            date={fmtDate(r.date_of_inspection)}
          />
        </div>

        <SupplyPanel r={r} />
        <ParticularsPanel r={r} />
      </FormSheet>

      <FormSheet>
        <Header r={r} biz={biz} brand={brand} type="eicr" />
        <ObservationsPanel r={r} />
        <div className="mt-3" />
        <InspectionSchedule />
      </FormSheet>

      <FormSheet>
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
  return (
    <>
      <FormSheet first>
        <Header r={r} biz={biz} brand={brand} type="eic" />

        <SectionBar title="Details of the client" />
        <GridRow top>
          <Cell label="Client" value={r.client_name} grow={1.4} />
          <Cell label="Address" value={r.client_address} grow={2} />
        </GridRow>

        <SectionBar title="Installation" />
        <GridRow top>
          <Cell label="Occupier" value={r.installation_occupier} grow={1.2} />
          <Cell label="Installation address" value={r.installation_address} grow={2.2} />
        </GridRow>
        <GridRow>
          <Cell label="Description of the installation" value={r.installation_description} grow={2.4} />
          <Cell label="Certification body / scheme" value={r.certification_body} grow={1.2} />
        </GridRow>
        <div className="flex items-center gap-4 border-x border-b border-gray-400 px-2 py-1.5">
          <span className="text-[8px] font-semibold uppercase text-gray-500">Extent of work covered:</span>
          <Tick label="New installation" />
          <Tick label="Addition to an existing installation" />
          <Tick label="Alteration to an existing installation" />
        </div>

        <SectionBar title="For the design, construction, inspection & testing of the installation" />
        <div className="flex divide-x divide-gray-400 border-x border-b border-t border-gray-400">
          <SignatureBlock role="Designer" name={S(r.inspector_name)} company={S(r.contractor_name)} date={fmtDate(r.date_of_inspection)} />
          <SignatureBlock role="Constructor" name="" company={S(r.contractor_name)} date={fmtDate(r.date_of_inspection)} />
          <SignatureBlock
            role="Inspector & tester"
            name={S(r.inspector_name)}
            position={S(r.inspector_position)}
            date={fmtDate(r.date_of_inspection)}
          />
        </div>
        <GridRow>
          <Cell label="Contractor / registration no." value={[S(r.contractor_name), S(r.contractor_registration)].filter(Boolean).join(" · ")} grow={2.4} />
          <Cell label="Recommended date of next inspection" value={fmtDate(r.date_of_next_inspection)} strong grow={1.4} />
        </GridRow>

        <SupplyPanel r={r} />
        <ParticularsPanel r={r} />

        <SectionBar title="Comments on the existing installation (alterations & additions only)" />
        <TextBlock label="Comments" value={r.overall_comments} minH={40} />
      </FormSheet>

      <FormSheet>
        <Header r={r} biz={biz} brand={brand} type="eic" />
        <InspectionSchedule />
        <div className="mt-3" />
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

      <SectionBar title="Part 1 — Description of the minor works" />
      <GridRow top>
        <Cell label="Description of the minor works" value={r.installation_description} grow={2.4} />
        <Cell label="Date minor works completed" value={fmtDate(r.date_of_inspection)} grow={1} />
      </GridRow>
      <GridRow>
        <Cell label="Client" value={r.client_name} grow={1.4} />
        <Cell label="Installation address" value={r.installation_address} grow={2.2} />
      </GridRow>
      <TextBlock label="Details of departures, if any, from BS 7671 (Reg. 120.3 & 133.5)" value="" />

      <SectionBar title="Part 2 — Installation details" />
      <GridRow top>
        <Cell label="System earthing arrangement" value={r.earthing_type} />
        <Cell label="Method of fault protection" value="" />
        <Cell label="Protective device (BS(EN) / type / rating)" value={[S(circuit.overcurrentDevice), S(circuit.overcurrentRating) ? `${S(circuit.overcurrentRating)}A` : ""].filter(Boolean).join(" · ")} grow={1.4} />
      </GridRow>
      <GridRow>
        <Cell label="Comments on the existing installation (Reg. 644.1.2)" value={r.overall_comments} grow={3} />
      </GridRow>

      <SectionBar title="Part 3 — Essential tests" />
      <GridRow top>
        <Cell label="Earth continuity" value="" center />
        <Cell label="Insulation resistance L-L (MΩ)" value={S(circuit.insulationResistanceLN)} center />
        <Cell label="Insulation resistance L-E (MΩ)" value={S(circuit.insulationResistanceLPE)} center />
        <Cell label="Polarity" value={circuit.polarity ? "✓" : ""} center />
      </GridRow>
      <GridRow>
        <Cell label="Earth-fault loop impedance Zs (Ω)" value={S(circuit.zs)} center />
        <Cell label="RCD BS(EN) & rating IΔn (mA)" value={S(circuit.rcdRating)} center />
        <Cell label="RCD operating time at IΔn (ms)" value={S(circuit.rcdTripTime)} center />
        <Cell label="Test instrument (serial)" value="" center />
      </GridRow>

      <SectionBar title="Part 4 — Declaration" />
      <Declaration>
        I/we certify that the said works do not impair the safety of the existing installation, that the works have been
        designed, constructed, inspected and tested in accordance with BS 7671 (as amended), and that the said works, to
        the best of my/our knowledge and belief, at the time of my/our inspection, complied with BS 7671 except as
        detailed above.
      </Declaration>
      <div className="mt-1 flex divide-x divide-gray-400 border border-gray-400">
        <SignatureBlock
          role="Inspected & tested by"
          name={S(r.inspector_name)}
          position={S(r.inspector_position)}
          date={fmtDate(r.date_of_inspection)}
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

/* ----------------------------------------------------------------------------
 * Specialist forms (PAT, fire alarm, emergency lighting, EV, solar PV, battery,
 * DNO) — faithful boxed form driven by the specialist spec + type_data.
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
          date={fmtDate(r.date_of_inspection)}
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
  if (isSpecialistType(type)) return <SpecialistForm r={r} biz={biz} brand={brand} type={type} />;
  // Fallback (should be unreachable — every CertType is handled above).
  return <EicrForm r={r} biz={biz} brand={brand} />;
}
