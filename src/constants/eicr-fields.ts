// Shared EICR field definitions used by EICRSessionScreen, EICRFieldFillScreen,
// useEICRSession, and useVoiceFill.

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
  | 'overall';

export const SECTION_ORDER: EICRSection[] = [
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

export const SECTION_LABELS: Record<string, string> = {
  installation: 'Installation Details',
  client: 'Client Details',
  contractor: 'Contractor Details',
  supply: 'Supply Characteristics',
  earthing: 'Earthing Arrangements',
  main_switch: 'Main Switch & RCD',
  consumer_unit: 'Consumer Unit',
  circuit: 'Circuits',
  inspection_schedule: 'Inspection Schedule',
  observation: 'Observations',
  declaration: 'Declaration',
  overall: 'Overall Assessment',
};

export type FieldDef = { label: string; field: string };

export const SECTION_FIELDS: Record<string, FieldDef[]> = {
  installation: [
    { label: 'Address', field: 'installationAddress' },
    { label: 'Description', field: 'installationDescription' },
    { label: 'Occupier', field: 'installationOccupier' },
    { label: 'Inspection Date', field: 'dateOfInspection' },
    { label: 'Next Inspection', field: 'dateOfNextInspection' },
    { label: 'Reason', field: 'reasonForInspection' },
    { label: 'Extent', field: 'extentOfInstallation' },
    { label: 'Limitations', field: 'agreedLimitations' },
    { label: 'Operational Limitations', field: 'operationalLimitations' },
    { label: 'Age of Wiring', field: 'estimatedAgeOfWiring' },
    { label: 'Alterations', field: 'evidenceOfAlterations' },
    { label: 'Alterations Age', field: 'alterationsAge' },
  ],
  client: [
    { label: 'Name', field: 'clientName' },
    { label: 'Address', field: 'clientAddress' },
    { label: 'Phone', field: 'clientPhone' },
    { label: 'Email', field: 'clientEmail' },
  ],
  contractor: [
    { label: 'Name', field: 'contractorName' },
    { label: 'Address', field: 'contractorAddress' },
    { label: 'Phone', field: 'contractorPhone' },
    { label: 'Email', field: 'contractorEmail' },
    { label: 'Registration No.', field: 'contractorRegistration' },
  ],
  supply: [
    { label: 'Type', field: 'supplyType' },
    { label: 'Voltage', field: 'supplyVoltage' },
    { label: 'Frequency', field: 'supplyFrequency' },
    { label: 'Phases', field: 'supplyPhases' },
    { label: 'Protective Device', field: 'supplyProtectiveDevice' },
    { label: 'Nominal Current', field: 'supplyNominalCurrent' },
    { label: 'Ze', field: 'externalLoopImpedance' },
    { label: 'Ipf', field: 'prospectiveFaultCurrent' },
    { label: 'Means of Earthing', field: 'meansOfEarthing' },
    { label: 'Fault Protection', field: 'methodOfFaultProtection' },
    { label: 'Max Demand', field: 'maximumDemand' },
  ],
  earthing: [
    { label: 'Type', field: 'earthingType' },
    { label: 'Earth Conductor Size', field: 'mainEarthConductorSize' },
    { label: 'Bonding Conductor Size', field: 'mainBondingConductorSize' },
    { label: 'Water Bonded', field: 'waterBonded' },
    { label: 'Gas Bonded', field: 'gasBonded' },
    { label: 'Oil Bonded', field: 'oilBonded' },
    { label: 'Steel Bonded', field: 'structuralSteelBonded' },
    { label: 'Other Bonding', field: 'otherBonding' },
  ],
  consumer_unit: [
    { label: 'Location', field: 'consumerUnitLocation' },
    { label: 'Type', field: 'consumerUnitType' },
    { label: 'Condition', field: 'consumerUnitCondition' },
  ],
  main_switch: [
    { label: 'Location', field: 'mainSwitchLocation' },
    { label: 'BS Standard', field: 'mainSwitchBsStandard' },
    { label: 'Poles', field: 'mainSwitchNumberOfPoles' },
    { label: 'Voltage', field: 'mainSwitchRatedVoltage' },
    { label: 'Current', field: 'mainSwitchRatedCurrent' },
    { label: 'Fuse Rating', field: 'mainSwitchFuseRating' },
    { label: 'RCD Type', field: 'frontEndRcdType' },
    { label: 'RCD Rating', field: 'frontEndRcdRatedCurrent' },
  ],
  declaration: [
    { label: 'Inspector Name', field: 'inspectorName' },
    { label: 'Inspector Position', field: 'inspectorPosition' },
    { label: 'Authoriser Name', field: 'authoriserName' },
    { label: 'Authoriser Position', field: 'authoriserPosition' },
  ],
  overall: [
    { label: 'Condition', field: 'overallCondition' },
    { label: 'Comments', field: 'overallComments' },
  ],
};

export const DYNAMIC_SECTIONS = new Set<string>(['circuit', 'inspection_schedule', 'observation']);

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
]);

/** Only these 4 static sections have physical labels/plates worth photographing. */
export const CAMERA_ELIGIBLE_SECTIONS = new Set<string>(['supply', 'earthing', 'consumer_unit', 'main_switch']);

export const CAMERA_INSTRUCTIONS: Record<string, string> = {
  supply: 'Take a photo of the supply intake label showing voltage, phases, protective device type and ratings.',
  earthing: 'Take a photo of the earthing arrangements — main earth terminal, bonding conductors, and any labels.',
  consumer_unit: 'Take a photo of the consumer unit showing its location, type label, and overall condition.',
  main_switch: 'Take a photo of the main switch and any front-end RCD, showing ratings and BS standard markings.',
};
