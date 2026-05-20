export type EICRObservationCode = 'C1' | 'C2' | 'C3' | 'FI' | 'N/A';
// C1 = Danger present (immediate remedial action required)
// C2 = Potentially dangerous (urgent remedial action required)
// C3 = Improvement recommended
// FI = Further investigation required

export type EICROverallCondition = 'satisfactory' | 'unsatisfactory';

export type EICRInspectionOutcome = '\u2713' | 'C1' | 'C2' | 'C3' | 'FI' | 'N/A' | 'LIM' | 'N/V';

export type EICRInspectionItem = {
  id: string;           // e.g. "1.1", "4.7"
  section: number;      // 1-10
  sectionTitle: string;
  description: string;
};

export const INSPECTION_SCHEDULE_ITEMS: EICRInspectionItem[] = [
  // Section 1: Intake equipment (supply intake and meter)
  { id: '1.1', section: 1, sectionTitle: 'Intake Equipment (supply intake and meter)', description: 'Service cable adequacy' },
  { id: '1.2', section: 1, sectionTitle: 'Intake Equipment (supply intake and meter)', description: 'Service head condition' },
  { id: '1.3', section: 1, sectionTitle: 'Intake Equipment (supply intake and meter)', description: 'Meter tails — Loss of neutral protection where required' },
  { id: '1.4', section: 1, sectionTitle: 'Intake Equipment (supply intake and meter)', description: 'Meter tails — adequacy of conductor size' },
  { id: '1.5', section: 1, sectionTitle: 'Intake Equipment (supply intake and meter)', description: 'Meter tails — condition of insulation' },
  { id: '1.6', section: 1, sectionTitle: 'Intake Equipment (supply intake and meter)', description: 'Meter tails — adequacy of connection' },
  { id: '1.7', section: 1, sectionTitle: 'Intake Equipment (supply intake and meter)', description: 'Isolator — suitability' },
  { id: '1.8', section: 1, sectionTitle: 'Intake Equipment (supply intake and meter)', description: 'Isolator — condition' },

  // Section 2: Presence of adequate arrangements for other sources
  { id: '2.1', section: 2, sectionTitle: 'Presence of Adequate Arrangements for Other Sources', description: 'Means of isolating the supply from other sources (e.g. on-site generation, PV, EV)' },
  { id: '2.2', section: 2, sectionTitle: 'Presence of Adequate Arrangements for Other Sources', description: 'Suitability of arrangement for connection of prosumer\'s low voltage installation' },

  // Section 3: Earthing and bonding arrangements
  { id: '3.1', section: 3, sectionTitle: 'Earthing and Bonding Arrangements', description: 'Adequacy of earthing conductor (main protective conductor)' },
  { id: '3.2', section: 3, sectionTitle: 'Earthing and Bonding Arrangements', description: 'Adequacy of means of earthing' },
  { id: '3.3', section: 3, sectionTitle: 'Earthing and Bonding Arrangements', description: 'Adequacy of main protective bonding conductors (to water, gas, oil, structural steel)' },
  { id: '3.4', section: 3, sectionTitle: 'Earthing and Bonding Arrangements', description: 'Accessibility and condition of earthing and bonding connections' },
  { id: '3.5', section: 3, sectionTitle: 'Earthing and Bonding Arrangements', description: 'Presence of earthing/bonding labels at all appropriate locations' },
  { id: '3.6', section: 3, sectionTitle: 'Earthing and Bonding Arrangements', description: 'Adequacy of earthing and bonding arrangements for PME conditions' },
  { id: '3.7', section: 3, sectionTitle: 'Earthing and Bonding Arrangements', description: 'Provision of earthing and bonding arrangements for TT installations' },
  { id: '3.8', section: 3, sectionTitle: 'Earthing and Bonding Arrangements', description: 'Confirmation that all extraneous-conductive-parts are bonded' },

  // Section 4: Consumer unit(s) / distribution board(s)
  { id: '4.1', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Adequacy of working space / accessibility to consumer unit / distribution board' },
  { id: '4.2', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Security of fixing' },
  { id: '4.3', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Condition of enclosure(s) in terms of IP rating, fire resistance (non-combustible material for domestic)' },
  { id: '4.4', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Condition of enclosure(s) — suitability for the environment' },
  { id: '4.5', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Presence and condition of main switch (isolator)' },
  { id: '4.6', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Operation of main switch (isolator)' },
  { id: '4.7', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Adequate arrangements where a single main switch is not provided' },
  { id: '4.8', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Correct identification of circuits and protective devices' },
  { id: '4.9', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Presence of RCD quarterly test notice at or near consumer unit' },
  { id: '4.10', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Selection of protective devices for fault protection' },
  { id: '4.11', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Selection of protective devices for overload protection' },
  { id: '4.12', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Presence of surge protection device (SPD)' },
  { id: '4.13', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Presence of arc fault detection device (AFDD) where specified' },
  { id: '4.14', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Adequacy of supply conductors and connections' },
  { id: '4.15', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Presence of main earthing terminal and connection of protective conductors' },
  { id: '4.16', section: 4, sectionTitle: 'Consumer Unit(s) / Distribution Board(s)', description: 'Condition of consumer unit / distribution board — no signs of overheating, damage, defect' },

  // Section 5: Final circuits
  { id: '5.1', section: 5, sectionTitle: 'Final Circuits', description: 'Identification of conductors' },
  { id: '5.2', section: 5, sectionTitle: 'Final Circuits', description: 'Cables adequately supported throughout their run' },
  { id: '5.3', section: 5, sectionTitle: 'Final Circuits', description: 'Condition of insulation of live parts' },
  { id: '5.4', section: 5, sectionTitle: 'Final Circuits', description: 'Non-sheathed cables protected by enclosure in conduit, ducting or trunking' },
  { id: '5.5', section: 5, sectionTitle: 'Final Circuits', description: 'Suitability of containment systems (conduit, cable tray, trunking, etc.)' },
  { id: '5.6', section: 5, sectionTitle: 'Final Circuits', description: 'Cables correctly routed in prescribed zones or mechanically protected' },
  { id: '5.7', section: 5, sectionTitle: 'Final Circuits', description: 'Cables terminated correctly in accessories, enclosures and equipment' },
  { id: '5.8', section: 5, sectionTitle: 'Final Circuits', description: 'Condition of accessories (sockets, switches, connection units, etc.)' },
  { id: '5.9', section: 5, sectionTitle: 'Final Circuits', description: 'Suitability of accessories for their location and environment' },
  { id: '5.10', section: 5, sectionTitle: 'Final Circuits', description: 'Single-pole switching devices in line conductor only' },
  { id: '5.11', section: 5, sectionTitle: 'Final Circuits', description: 'Adequacy of connections within accessories and fixed equipment' },
  { id: '5.12', section: 5, sectionTitle: 'Final Circuits', description: 'Provision of fire barriers, sealing and protection against thermal effects' },
  { id: '5.13', section: 5, sectionTitle: 'Final Circuits', description: 'Protection against ingress of water (where specified)' },
  { id: '5.14', section: 5, sectionTitle: 'Final Circuits', description: 'Additional protection by 30mA RCD for all socket outlets rated up to 32A' },

  // Section 6: Location(s) containing a bath or shower
  { id: '6.1', section: 6, sectionTitle: 'Location(s) Containing a Bath or Shower', description: 'Suitability of equipment for particular zones' },
  { id: '6.2', section: 6, sectionTitle: 'Location(s) Containing a Bath or Shower', description: 'Suitability of equipment for external influences (IP rating)' },
  { id: '6.3', section: 6, sectionTitle: 'Location(s) Containing a Bath or Shower', description: 'Presence of supplementary bonding (where required)' },
  { id: '6.4', section: 6, sectionTitle: 'Location(s) Containing a Bath or Shower', description: 'Separation of circuits for SELV and PELV' },
  { id: '6.5', section: 6, sectionTitle: 'Location(s) Containing a Bath or Shower', description: 'Suitability of accessories and equipment within zones' },
  { id: '6.6', section: 6, sectionTitle: 'Location(s) Containing a Bath or Shower', description: 'Additional protection by 30mA RCD for all circuits in location' },
  { id: '6.7', section: 6, sectionTitle: 'Location(s) Containing a Bath or Shower', description: 'Provision of shaver socket complying with BS EN 61558-2-5 (isolated supply)' },

  // Section 7: Special installations or locations
  { id: '7.1', section: 7, sectionTitle: 'Special Installations or Locations', description: 'Swimming pools and other basins (Section 702)' },
  { id: '7.2', section: 7, sectionTitle: 'Special Installations or Locations', description: 'Hot tubs (Section 702)' },
  { id: '7.3', section: 7, sectionTitle: 'Special Installations or Locations', description: 'Saunas (Section 703)' },
  { id: '7.4', section: 7, sectionTitle: 'Special Installations or Locations', description: 'Construction and demolition sites (Section 704)' },
  { id: '7.5', section: 7, sectionTitle: 'Special Installations or Locations', description: 'Agricultural and horticultural premises (Section 705)' },
  { id: '7.6', section: 7, sectionTitle: 'Special Installations or Locations', description: 'Conducting locations with restricted movement (Section 706)' },
  { id: '7.7', section: 7, sectionTitle: 'Special Installations or Locations', description: 'Caravan/camping parks and similar (Section 708)' },
  { id: '7.8', section: 7, sectionTitle: 'Special Installations or Locations', description: 'Marinas (Section 709)' },

  // Section 8: Isolation and switching
  { id: '8.1', section: 8, sectionTitle: 'Isolation and Switching', description: 'Presence and adequacy of devices for isolation' },
  { id: '8.2', section: 8, sectionTitle: 'Isolation and Switching', description: 'Condition of devices for isolation' },
  { id: '8.3', section: 8, sectionTitle: 'Isolation and Switching', description: 'Presence and adequacy of devices for switching off for mechanical maintenance' },
  { id: '8.4', section: 8, sectionTitle: 'Isolation and Switching', description: 'Presence and adequacy of devices for emergency switching/stopping' },
  { id: '8.5', section: 8, sectionTitle: 'Isolation and Switching', description: 'Presence and adequacy of devices for functional switching' },

  // Section 9: Current-using equipment
  { id: '9.1', section: 9, sectionTitle: 'Current-Using Equipment', description: 'Suitability of equipment for the environment and its use' },
  { id: '9.2', section: 9, sectionTitle: 'Current-Using Equipment', description: 'Security of equipment fixing' },
  { id: '9.3', section: 9, sectionTitle: 'Current-Using Equipment', description: 'Condition of equipment' },
  { id: '9.4', section: 9, sectionTitle: 'Current-Using Equipment', description: 'Enclosure suitable and secure (where applicable)' },
  { id: '9.5', section: 9, sectionTitle: 'Current-Using Equipment', description: 'Cable entry (where applicable)' },
  { id: '9.6', section: 9, sectionTitle: 'Current-Using Equipment', description: 'Suitability of equipment for its location (external influences)' },

  // Section 10: Prosumer's low voltage installation
  { id: '10.1', section: 10, sectionTitle: 'Prosumer\'s Low Voltage Installation', description: 'Correct type of supply (AC or DC)' },
  { id: '10.2', section: 10, sectionTitle: 'Prosumer\'s Low Voltage Installation', description: 'Correct polarity throughout' },
  { id: '10.3', section: 10, sectionTitle: 'Prosumer\'s Low Voltage Installation', description: 'Correct connection of equipment (PV inverter, battery storage, EV charger)' },
  { id: '10.4', section: 10, sectionTitle: 'Prosumer\'s Low Voltage Installation', description: 'Presence and operation of devices for isolation and switching' },
  { id: '10.5', section: 10, sectionTitle: 'Prosumer\'s Low Voltage Installation', description: 'Condition of prosumer\'s installation equipment' },
];

export type EICRCircuit = {
  circuitNumber: number;
  circuitDesignation: string;       // e.g. "Lighting Ground Floor"
  typeOfWiring: string;             // e.g. "T&E PVC/PVC"
  referenceMethod: string;          // e.g. "C" (clipped direct)
  overcurrentDevice: string;        // e.g. "MCB Type B"
  overcurrentRating: number;        // amps, e.g. 6, 16, 32
  rcdPresent: boolean;
  rcdRating?: number;               // mA, e.g. 30
  rcdTripTime?: number;             // ms
  conductorSizeLive?: string;       // e.g. "2.5mm\u00B2"
  conductorSizeCpc?: string;        // e.g. "1.5mm\u00B2"
  maxDisconnectionTime?: number;    // seconds
  // Test results
  insulationResistanceLN?: number;  // M\u03A9
  insulationResistanceLPE?: number; // M\u03A9
  insulationResistanceNPE?: number; // M\u03A9
  continuityR1R2?: number;          // \u03A9
  continuityR2?: number;            // \u03A9
  zs?: number;                      // \u03A9 (earth fault loop impedance)
  ipf?: number;                     // kA (prospective fault current)
  polarity: boolean;
  observations?: string;
  observationCode?: EICRObservationCode;
};

export type EICRObservation = {
  id: string;
  itemNumber: string;              // e.g. "4.1", "5.3"
  observation: string;
  code: EICRObservationCode;
  location?: string;
  recommendation?: string;
};

export type CertificateType = 'eicr' | 'eic' | 'meiwc';
export type CertificationBody = 'NAPIT' | 'NICEIC' | 'ELECSA' | 'other';

export type EICRCertificate = {
  id: string;
  electricianId: string;
  jobId?: string;
  status: 'in_progress' | 'completed';
  createdAt: number;
  completedAt?: number;

  // Certificate type and body
  certificateType: CertificateType;
  certificationBody?: CertificationBody;

  // Certificate ID
  certificateNumber?: string;

  // Section 1: Details of the contractor
  contractorName: string;
  contractorAddress?: string;
  contractorPhone?: string;
  contractorEmail?: string;
  contractorRegistration?: string;   // e.g. NICEIC, NAPIT number

  // Section 2: Details of the client
  clientName: string;
  clientAddress?: string;
  clientPhone?: string;
  clientEmail?: string;

  // Section 3: Details of the installation
  installationAddress: string;
  installationDescription?: string;  // e.g. "3-bed semi-detached house"
  installationOccupier?: string;
  dateOfInspection: string;          // ISO date
  dateOfNextInspection?: string;     // ISO date
  reasonForInspection: string;       // e.g. "Periodic", "Change of tenancy", "Pre-purchase"

  // Extent & Limitations
  extentOfInstallation?: string;
  agreedLimitations?: string;
  operationalLimitations?: string;

  // Installation History
  estimatedAgeOfWiring?: string;
  evidenceOfAlterations?: boolean;
  alterationsAge?: string;
  dateOfLastInspection?: string;
  previousCertificateNumber?: string;
  installationRecordsAvailable?: boolean;
  recordsHeldBy?: string;

  // Section 4: Supply characteristics
  supplyType?: string;               // e.g. "TN-C-S", "TN-S", "TT"
  supplyVoltage?: number;            // V, usually 230
  supplyFrequency?: number;          // Hz, usually 50
  supplyPhases?: number;             // 1 or 3
  supplyProtectiveDevice?: string;   // e.g. "100A BS 1361 Type II"
  supplyNominalCurrent?: number;     // A
  externalLoopImpedance?: number;    // \u03A9 (Ze)
  prospectiveFaultCurrent?: number;  // kA (Ipf)

  // Enhanced supply fields
  meansOfEarthing?: string;
  methodOfFaultProtection?: string;
  maximumDemand?: string;

  // Section 5: Earthing arrangements
  earthingType?: string;             // e.g. "TN-C-S (PME)"
  mainEarthConductorSize?: string;   // e.g. "16mm\u00B2"
  mainBondingConductorSize?: string; // e.g. "10mm\u00B2"
  waterBonded?: boolean;
  gasBonded?: boolean;
  oilBonded?: boolean;
  otherBonding?: string;

  // Enhanced earthing conductor details
  earthingConductorMaterial?: string;
  earthingConductorCsa?: string;
  earthingConductorContinuity?: string;
  bondingConductorMaterial?: string;
  bondingConductorCsa?: string;
  bondingConductorContinuity?: string;
  structuralSteelBonded?: boolean;
  lightningProtectionBonded?: boolean;
  additionalBondingOtherServices?: string;

  // Section 6: Consumer unit / distribution board
  consumerUnitLocation?: string;
  consumerUnitType?: string;         // e.g. "18th Edition dual RCD"
  consumerUnitCondition?: string;

  // Main Switch details
  mainSwitchLocation?: string;
  mainSwitchBsStandard?: string;
  mainSwitchNumberOfPoles?: number;
  mainSwitchRatedVoltage?: number;
  mainSwitchRatedCurrent?: number;
  mainSwitchFuseRating?: number;
  mainSwitchConductorMaterial?: string;
  mainSwitchConductorCsa?: string;

  // Front End RCD
  frontEndRcdPresent?: boolean;
  frontEndRcdType?: string;
  frontEndRcdRatedCurrent?: number;
  frontEndRcdOperatingTime?: number;
  frontEndRcdSType?: boolean;

  // Confirmation flags
  supplyPolarityConfirmed?: boolean;
  phaseSequenceConfirmed?: boolean;

  // Section 7: Circuits
  circuits: EICRCircuit[];

  // Section 8: Observations
  observations: EICRObservation[];

  // Section 9: Overall assessment
  overallCondition?: EICROverallCondition;
  overallComments?: string;

  // Declaration
  inspectorName?: string;
  inspectorPosition?: string;
  inspectorSignatureDate?: string;
  authoriserName?: string;
  authoriserPosition?: string;
  authoriserSignatureDate?: string;

  // SPT-292 — captured signature data URLs (base64 PNG) keyed by role.
  // Shape varies per cert type:
  //   EICR  -> { inspector }
  //   EIC   -> { designer, installer, inspector }
  //   MEIWC -> { installer }
  // Phase 1 of SPT-292 wires only the `inspector` slot for all cert
  // types; per-cert-type signature blocks are a follow-up.
  signatures?: {
    inspector?: string;
    installer?: string;
    designer?: string;
    authoriser?: string;
  };

  // EIC-specific fields (designer + installer)
  designerName?: string;
  designerPosition?: string;
  designerSignatureDate?: string;
  installerName?: string;
  installerPosition?: string;
  installerSignatureDate?: string;
  bsEdition?: string;

  // MEIWC-specific fields
  descriptionOfWork?: string;
  meiwcCircuitDesignation?: string;
  meiwcCircuitType?: string;
  meiwcCircuitRating?: number;
  meiwcRcdPresent?: boolean;
  meiwcRcdRating?: number;
  meiwcRcdTripTime?: number;
  meiwcInsulationResistance?: number;
  meiwcContinuity?: number;
  meiwcPolarity?: boolean;
  meiwcEarthFaultLoop?: number;

  // Inspection Schedule — sparse map: absence = satisfactory (\u2713)
  inspectionOutcomes?: Record<string, EICRInspectionOutcome>;

  // Transcript from voice session
  transcript?: Array<{
    id: string;
    role: 'user' | 'ai' | 'system';
    text: string;
    timestamp: number;
  }>;
};
