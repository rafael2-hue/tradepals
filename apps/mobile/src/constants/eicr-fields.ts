// Shared certificate field definitions used by EICRSessionScreen, EICRFieldFillScreen,
// useEICRSession, and useVoiceFill.

import { CertificateType } from '../types/eicr';

export type EICRSection =
  | 'installation'
  | 'client'
  | 'contractor'
  | 'supply'
  | 'earthing'
  | 'consumer_unit'
  | 'main_switch'
  | 'circuit'
  | 'inspection_schedule'
  | 'observation'
  | 'declaration'
  | 'overall'
  | 'design'
  | 'work_description';

// ── Section order per certificate type ────────────────────────────────

export const EICR_SECTION_ORDER: EICRSection[] = [
  'installation',
  'client',
  'contractor',
  'supply',
  'earthing',
  'main_switch',
  'consumer_unit',
  'circuit',
  'inspection_schedule',
  'observation',
  'declaration',
  'overall',
];

export const EIC_SECTION_ORDER: EICRSection[] = [
  'installation',
  'client',
  'contractor',
  'design',
  'supply',
  'earthing',
  'main_switch',
  'consumer_unit',
  'circuit',
  'declaration',
  'overall',
];

export const MEIWC_SECTION_ORDER: EICRSection[] = [
  'work_description',
  'client',
  'contractor',
  'supply',
  'earthing',
  'circuit',
  'declaration',
  'overall',
];

/** Default section order (EICR) — used when certificate type is unknown */
export const SECTION_ORDER: EICRSection[] = EICR_SECTION_ORDER;

/** Get section order for a given certificate type */
export function getSectionOrder(certType: CertificateType): EICRSection[] {
  if (certType === 'eic') return EIC_SECTION_ORDER;
  if (certType === 'meiwc') return MEIWC_SECTION_ORDER;
  return EICR_SECTION_ORDER;
}

export const SECTION_LABELS: Record<string, string> = {
  installation: 'Installation Details',
  client: 'Client Details',
  contractor: 'Contractor Details',
  supply: 'Supply Characteristics',
  earthing: 'Earthing & Bonding',
  main_switch: 'Main Switch / RCD',
  consumer_unit: 'Consumer Unit',
  circuit: 'Circuits',
  inspection_schedule: 'Inspection Schedule',
  observation: 'Observations',
  declaration: 'Declaration',
  overall: 'Overall Assessment',
  design: 'Design & Construction',
  work_description: 'Description of Minor Works',
};

export type FieldDef = { label: string; field: string };

// ── EICR field definitions ────────────────────────────────────────────

export const EICR_SECTION_FIELDS: Record<string, FieldDef[]> = {
  installation: [
    { label: 'Address', field: 'installationAddress' },
    { label: 'Description of Premises', field: 'installationDescription' },
    { label: 'Occupier', field: 'installationOccupier' },
    { label: 'Inspection Date', field: 'dateOfInspection' },
    { label: 'Next Inspection Date', field: 'dateOfNextInspection' },
    { label: 'Reason for Inspection', field: 'reasonForInspection' },
    { label: 'Extent of Installation', field: 'extentOfInstallation' },
    { label: 'Agreed Limitations', field: 'agreedLimitations' },
    { label: 'Operational Limitations', field: 'operationalLimitations' },
    { label: 'Estimated Age of Wiring (years)', field: 'estimatedAgeOfWiring' },
    { label: 'Evidence of Alterations', field: 'evidenceOfAlterations' },
    { label: 'Age of Alterations', field: 'alterationsAge' },
    { label: 'Date of Last Inspection', field: 'dateOfLastInspection' },
    { label: 'Previous Certificate No.', field: 'previousCertificateNumber' },
    { label: 'Installation Records Available', field: 'installationRecordsAvailable' },
  ],
  client: [
    { label: 'Name', field: 'clientName' },
    { label: 'Address', field: 'clientAddress' },
    { label: 'Phone', field: 'clientPhone' },
    { label: 'Email', field: 'clientEmail' },
  ],
  contractor: [
    { label: 'Trading Title', field: 'contractorName' },
    { label: 'Address', field: 'contractorAddress' },
    { label: 'Phone', field: 'contractorPhone' },
    { label: 'Email', field: 'contractorEmail' },
    { label: 'Registration No.', field: 'contractorRegistration' },
  ],
  supply: [
    { label: 'Earthing System (TN-S, TN-C-S, TT, etc.)', field: 'supplyType' },
    { label: 'Nominal Voltage (V)', field: 'supplyVoltage' },
    { label: 'Nominal Frequency (Hz)', field: 'supplyFrequency' },
    { label: 'Number of Phases', field: 'supplyPhases' },
    { label: 'Supply Protective Device (BS/EN)', field: 'supplyProtectiveDevice' },
    { label: 'Rated Current (A)', field: 'supplyNominalCurrent' },
    { label: 'Ze — External Loop Impedance (Ω)', field: 'externalLoopImpedance' },
    { label: 'Ipf — Prospective Fault Current (kA)', field: 'prospectiveFaultCurrent' },
    { label: 'Means of Earthing', field: 'meansOfEarthing' },
    { label: 'Maximum Demand (kVA/A)', field: 'maximumDemand' },
    { label: 'Supply Polarity Confirmed', field: 'supplyPolarityConfirmed' },
  ],
  earthing: [
    { label: 'Earthing Conductor Material', field: 'earthingConductorMaterial' },
    { label: 'Earthing Conductor CSA (mm²)', field: 'earthingConductorCsa' },
    { label: 'Bonding Conductor Material', field: 'bondingConductorMaterial' },
    { label: 'Bonding Conductor CSA (mm²)', field: 'bondingConductorCsa' },
    { label: 'Connection/Continuity Verified (Earth)', field: 'earthingContinuityVerified' },
    { label: 'Connection/Continuity Verified (Bond)', field: 'bondingContinuityVerified' },
    { label: 'Bonded to Water', field: 'waterBonded' },
    { label: 'Bonded to Gas', field: 'gasBonded' },
    { label: 'Bonded to Oil', field: 'oilBonded' },
    { label: 'Bonded to Structural Steel', field: 'structuralSteelBonded' },
    { label: 'Bonded to Lightning Protection', field: 'lightningProtectionBonded' },
    { label: 'Other Bonding', field: 'otherBonding' },
  ],
  consumer_unit: [
    { label: 'Location', field: 'consumerUnitLocation' },
    { label: 'Type / Designation', field: 'consumerUnitType' },
    { label: 'Condition', field: 'consumerUnitCondition' },
  ],
  main_switch: [
    { label: 'Location', field: 'mainSwitchLocation' },
    { label: 'BS (EN) Standard', field: 'mainSwitchBsStandard' },
    { label: 'Number of Poles', field: 'mainSwitchNumberOfPoles' },
    { label: 'Rated Current (A)', field: 'mainSwitchRatedCurrent' },
    { label: 'Fuse / Device Rating (A)', field: 'mainSwitchFuseRating' },
    { label: 'Rated Voltage (V)', field: 'mainSwitchRatedVoltage' },
    { label: 'RCD Present', field: 'frontEndRcdPresent' },
    { label: 'RCD Type', field: 'frontEndRcdType' },
    { label: 'RCD Rated Residual Current (mA)', field: 'frontEndRcdRatedCurrent' },
    { label: 'RCD Rated Time Delay (ms)', field: 'frontEndRcdSType' },
    { label: 'RCD Measured Operating Time (ms)', field: 'frontEndRcdOperatingTime' },
  ],
  declaration: [
    { label: 'Inspector Name', field: 'inspectorName' },
    { label: 'Inspector Position', field: 'inspectorPosition' },
    { label: 'Inspector Signature Date', field: 'inspectorSignatureDate' },
    { label: 'Authoriser Name', field: 'authoriserName' },
    { label: 'Authoriser Position', field: 'authoriserPosition' },
    { label: 'Authoriser Signature Date', field: 'authoriserSignatureDate' },
  ],
  overall: [
    { label: 'Overall Condition (satisfactory/unsatisfactory)', field: 'overallCondition' },
    { label: 'Comments', field: 'overallComments' },
  ],
};

// ── EIC-specific field definitions ────────────────────────────────────

export const EIC_SECTION_FIELDS: Record<string, FieldDef[]> = {
  ...EICR_SECTION_FIELDS,
  installation: [
    { label: 'Installation Address', field: 'installationAddress' },
    { label: 'Description of Installation', field: 'installationDescription' },
    { label: 'Extent Covered by this Certificate', field: 'extentOfInstallation' },
    { label: 'Installation Type (new/addition/alteration)', field: 'installationType' },
    { label: 'Date of Inspection', field: 'dateOfInspection' },
  ],
  design: [
    { label: 'Designer Name', field: 'designerName' },
    { label: 'Designer Position', field: 'designerPosition' },
    { label: 'Designer Signature Date', field: 'designerSignatureDate' },
    { label: 'Designer Company', field: 'designerCompany' },
    { label: 'Installer / Constructor Name', field: 'installerName' },
    { label: 'Installer Position', field: 'installerPosition' },
    { label: 'Installer Signature Date', field: 'installerSignatureDate' },
    { label: 'Installer Company', field: 'installerCompany' },
    { label: 'Design Departures from BS 7671', field: 'designDepartures' },
    { label: 'Next Inspection Interval (years)', field: 'nextInspectionInterval' },
  ],
  declaration: [
    { label: 'Inspector Name', field: 'inspectorName' },
    { label: 'Inspector Position', field: 'inspectorPosition' },
    { label: 'Inspector Signature Date', field: 'inspectorSignatureDate' },
  ],
};

// ── MEIWC-specific field definitions ──────────────────────────────────

export const MEIWC_SECTION_FIELDS: Record<string, FieldDef[]> = {
  work_description: [
    { label: 'Description of the Minor Works', field: 'descriptionOfWork' },
    { label: 'Date Minor Works Completed', field: 'dateOfInspection' },
    { label: 'Installation Location / Address', field: 'installationAddress' },
    { label: 'Departures from BS 7671', field: 'meiwcDepartures' },
    { label: 'Comments on Existing Installation', field: 'meiwcComments' },
  ],
  client: EICR_SECTION_FIELDS.client,
  contractor: EICR_SECTION_FIELDS.contractor,
  supply: [
    { label: 'Earthing System (TN-S, TN-C-S, TT)', field: 'supplyType' },
    { label: 'Zdb — Loop Impedance at DB (Ω)', field: 'meiwcZdb' },
    { label: 'Earthing Conductor Present', field: 'earthingConductorPresent' },
    { label: 'Bonded to Water', field: 'waterBonded' },
    { label: 'Bonded to Gas', field: 'gasBonded' },
    { label: 'Bonded to Oil', field: 'oilBonded' },
    { label: 'Bonded to Structural Steel', field: 'structuralSteelBonded' },
  ],
  earthing: [],
  circuit: [
    { label: 'DB Reference No.', field: 'meiwcDbReference' },
    { label: 'DB Location and Type', field: 'meiwcDbLocation' },
    { label: 'Circuit No.', field: 'meiwcCircuitDesignation' },
    { label: 'Circuit Description', field: 'meiwcCircuitDescription' },
    { label: 'Installation Reference Method', field: 'meiwcReferenceMethod' },
    { label: 'Conductor Size — Live (mm²)', field: 'meiwcConductorLive' },
    { label: 'Conductor Size — CPC (mm²)', field: 'meiwcConductorCpc' },
    { label: 'Overcurrent Device BS (EN)', field: 'meiwcOvercurrentBs' },
    { label: 'Overcurrent Device Type', field: 'meiwcCircuitType' },
    { label: 'Overcurrent Device Rating (A)', field: 'meiwcCircuitRating' },
    { label: 'RCD BS (EN)', field: 'meiwcRcdBs' },
    { label: 'RCD Type', field: 'meiwcRcdType' },
    { label: 'RCD Rating (A)', field: 'meiwcRcdRatingA' },
    { label: 'RCD IΔn (mA)', field: 'meiwcRcdRating' },
    { label: 'R₁+R₂ Continuity (Ω)', field: 'meiwcContinuity' },
    { label: 'R₂ Continuity (Ω)', field: 'meiwcR2' },
    { label: 'Insulation Test Voltage (V)', field: 'meiwcTestVoltage' },
    { label: 'Insulation Resistance Live-Live (MΩ)', field: 'meiwcInsulationResistance' },
    { label: 'Insulation Resistance Live-Earth (MΩ)', field: 'meiwcInsulationResistanceLE' },
    { label: 'Polarity Satisfactory', field: 'meiwcPolarity' },
    { label: 'Zs — Earth Fault Loop Impedance (Ω)', field: 'meiwcEarthFaultLoop' },
    { label: 'RCD Trip Time (ms)', field: 'meiwcRcdTripTime' },
    { label: 'RCD Test Button OK', field: 'meiwcRcdTestButton' },
  ],
  declaration: [
    { label: 'Name', field: 'inspectorName' },
    { label: 'For and On Behalf Of', field: 'contractorName' },
    { label: 'Position', field: 'inspectorPosition' },
    { label: 'Date', field: 'inspectorSignatureDate' },
  ],
  overall: [
    { label: 'Certificate Complete', field: 'overallCondition' },
    { label: 'Comments', field: 'overallComments' },
  ],
};

/** Default SECTION_FIELDS (EICR) */
export const SECTION_FIELDS: Record<string, FieldDef[]> = EICR_SECTION_FIELDS;

/** Get section fields for a given certificate type */
export function getSectionFields(certType: CertificateType): Record<string, FieldDef[]> {
  if (certType === 'eic') return EIC_SECTION_FIELDS;
  if (certType === 'meiwc') return MEIWC_SECTION_FIELDS;
  return EICR_SECTION_FIELDS;
}

export const DYNAMIC_SECTIONS = new Set<string>(['circuit', 'inspection_schedule', 'observation']);

/** For MEIWC, circuit is NOT dynamic (single circuit, fill field by field) */
export function getDynamicSections(certType: CertificateType): Set<string> {
  if (certType === 'meiwc') return new Set(['observation']);
  if (certType === 'eic') return new Set(['circuit']);
  return DYNAMIC_SECTIONS;
}

export const BOOLEAN_FIELDS = new Set<string>([
  'waterBonded',
  'gasBonded',
  'oilBonded',
  'structuralSteelBonded',
  'evidenceOfAlterations',
  'supplyPolarityConfirmed',
  'phaseSequenceConfirmed',
  'frontEndRcdPresent',
  'installationRecordsAvailable',
  'lightningProtectionBonded',
  'earthingConductorPresent',
  'earthingContinuityVerified',
  'bondingContinuityVerified',
  'meiwcPolarity',
  'meiwcRcdTestButton',
  'meiwcSpdConfirmed',
  'meiwcAfddTestButton',
]);

export const NUMERIC_FIELDS = new Set<string>([
  'supplyVoltage',
  'supplyFrequency',
  'supplyPhases',
  'supplyNominalCurrent',
  'externalLoopImpedance',
  'prospectiveFaultCurrent',
  'mainSwitchNumberOfPoles',
  'mainSwitchRatedVoltage',
  'mainSwitchRatedCurrent',
  'mainSwitchFuseRating',
  'frontEndRcdRatedCurrent',
  'frontEndRcdOperatingTime',
  'meiwcZdb',
  'meiwcCircuitRating',
  'meiwcRcdRating',
  'meiwcContinuity',
  'meiwcR2',
  'meiwcInsulationResistance',
  'meiwcInsulationResistanceLE',
  'meiwcEarthFaultLoop',
  'meiwcRcdTripTime',
  'meiwcTestVoltage',
]);

/** Only these static sections have physical labels/plates worth photographing. */
export const CAMERA_ELIGIBLE_SECTIONS = new Set<string>(['supply', 'earthing', 'consumer_unit', 'main_switch']);

export const CAMERA_INSTRUCTIONS: Record<string, string> = {
  supply: 'Take a photo of the supply intake label showing voltage, phases, protective device type and ratings.',
  earthing: 'Take a photo of the earthing arrangements — main earth terminal, bonding conductors, and any labels.',
  consumer_unit: 'Take a photo of the consumer unit showing its location, type label, and overall condition.',
  main_switch: 'Take a photo of the main switch and any front-end RCD, showing ratings and BS standard markings.',
};
