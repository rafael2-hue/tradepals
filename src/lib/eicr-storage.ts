import { supabase } from './supabase';
import { EICRCertificate, EICRInspectionOutcome, CertificateType, CertificationBody } from '../types/eicr';

type DbEICR = {
  id: string;
  electrician_id: string;
  job_id: string | null;
  status: string;
  certificate_number: string | null;
  contractor_name: string | null;
  contractor_address: string | null;
  contractor_phone: string | null;
  contractor_email: string | null;
  contractor_registration: string | null;
  client_name: string | null;
  client_address: string | null;
  client_phone: string | null;
  client_email: string | null;
  installation_address: string;
  installation_description: string | null;
  installation_occupier: string | null;
  date_of_inspection: string | null;
  date_of_next_inspection: string | null;
  reason_for_inspection: string | null;
  // Extent & Limitations
  extent_of_installation: string | null;
  agreed_limitations: string | null;
  operational_limitations: string | null;
  // Installation History
  estimated_age_of_wiring: string | null;
  evidence_of_alterations: boolean | null;
  alterations_age: string | null;
  date_of_last_inspection: string | null;
  previous_certificate_number: string | null;
  installation_records_available: boolean | null;
  records_held_by: string | null;
  // Supply
  supply_type: string | null;
  supply_voltage: number | null;
  supply_frequency: number | null;
  supply_phases: number | null;
  supply_protective_device: string | null;
  supply_nominal_current: number | null;
  external_loop_impedance: number | null;
  prospective_fault_current: number | null;
  means_of_earthing: string | null;
  method_of_fault_protection: string | null;
  maximum_demand: string | null;
  // Earthing
  earthing_type: string | null;
  main_earth_conductor_size: string | null;
  main_bonding_conductor_size: string | null;
  water_bonded: boolean | null;
  gas_bonded: boolean | null;
  oil_bonded: boolean | null;
  other_bonding: string | null;
  earthing_conductor_material: string | null;
  earthing_conductor_csa: string | null;
  earthing_conductor_continuity: string | null;
  bonding_conductor_material: string | null;
  bonding_conductor_csa: string | null;
  bonding_conductor_continuity: string | null;
  structural_steel_bonded: boolean | null;
  lightning_protection_bonded: boolean | null;
  additional_bonding_other_services: string | null;
  // Consumer unit
  consumer_unit_location: string | null;
  consumer_unit_type: string | null;
  consumer_unit_condition: string | null;
  // Main Switch
  main_switch_location: string | null;
  main_switch_bs_standard: string | null;
  main_switch_number_of_poles: number | null;
  main_switch_rated_voltage: number | null;
  main_switch_rated_current: number | null;
  main_switch_fuse_rating: number | null;
  main_switch_conductor_material: string | null;
  main_switch_conductor_csa: string | null;
  // Front End RCD
  front_end_rcd_present: boolean | null;
  front_end_rcd_type: string | null;
  front_end_rcd_rated_current: number | null;
  front_end_rcd_operating_time: number | null;
  front_end_rcd_s_type: boolean | null;
  // Confirmation flags
  supply_polarity_confirmed: boolean | null;
  phase_sequence_confirmed: boolean | null;
  // Data
  circuits: any[];
  observations: any[];
  overall_condition: string | null;
  overall_comments: string | null;
  // Declaration
  inspector_name: string | null;
  inspector_position: string | null;
  inspector_signature_date: string | null;
  authoriser_name: string | null;
  authoriser_position: string | null;
  authoriser_signature_date: string | null;
  // SPT-292 — captured signature data URLs (base64 PNG) per role.
  signatures: Record<string, string> | null;
  // Inspection schedule
  inspection_outcomes: Record<string, string> | null;
  // Certificate type
  certificate_type: string | null;
  certification_body: string | null;
  // EIC fields
  designer_name: string | null;
  designer_position: string | null;
  designer_signature_date: string | null;
  installer_name: string | null;
  installer_position: string | null;
  installer_signature_date: string | null;
  bs_edition: string | null;
  // MEIWC fields
  description_of_work: string | null;
  meiwc_circuit_designation: string | null;
  meiwc_circuit_type: string | null;
  meiwc_circuit_rating: number | null;
  meiwc_rcd_present: boolean | null;
  meiwc_rcd_rating: number | null;
  meiwc_rcd_trip_time: number | null;
  meiwc_insulation_resistance: number | null;
  meiwc_continuity: number | null;
  meiwc_polarity: boolean | null;
  meiwc_earth_fault_loop: number | null;
  // Meta
  transcript: any[];
  created_at: string;
  completed_at: string | null;
};

function dbToEICR(row: DbEICR): EICRCertificate {
  return {
    id: row.id,
    electricianId: row.electrician_id,
    jobId: row.job_id ?? undefined,
    status: row.status as EICRCertificate['status'],
    createdAt: new Date(row.created_at).getTime(),
    completedAt: row.completed_at ? new Date(row.completed_at).getTime() : undefined,
    certificateNumber: row.certificate_number ?? undefined,
    contractorName: row.contractor_name ?? '',
    contractorAddress: row.contractor_address ?? undefined,
    contractorPhone: row.contractor_phone ?? undefined,
    contractorEmail: row.contractor_email ?? undefined,
    contractorRegistration: row.contractor_registration ?? undefined,
    clientName: row.client_name ?? '',
    clientAddress: row.client_address ?? undefined,
    clientPhone: row.client_phone ?? undefined,
    clientEmail: row.client_email ?? undefined,
    installationAddress: row.installation_address,
    installationDescription: row.installation_description ?? undefined,
    installationOccupier: row.installation_occupier ?? undefined,
    dateOfInspection: row.date_of_inspection ?? '',
    dateOfNextInspection: row.date_of_next_inspection ?? undefined,
    reasonForInspection: row.reason_for_inspection ?? '',
    // Extent & Limitations
    extentOfInstallation: row.extent_of_installation ?? undefined,
    agreedLimitations: row.agreed_limitations ?? undefined,
    operationalLimitations: row.operational_limitations ?? undefined,
    // Installation History
    estimatedAgeOfWiring: row.estimated_age_of_wiring ?? undefined,
    evidenceOfAlterations: row.evidence_of_alterations ?? undefined,
    alterationsAge: row.alterations_age ?? undefined,
    dateOfLastInspection: row.date_of_last_inspection ?? undefined,
    previousCertificateNumber: row.previous_certificate_number ?? undefined,
    installationRecordsAvailable: row.installation_records_available ?? undefined,
    recordsHeldBy: row.records_held_by ?? undefined,
    // Supply
    supplyType: row.supply_type ?? undefined,
    supplyVoltage: row.supply_voltage ?? undefined,
    supplyFrequency: row.supply_frequency ?? undefined,
    supplyPhases: row.supply_phases ?? undefined,
    supplyProtectiveDevice: row.supply_protective_device ?? undefined,
    supplyNominalCurrent: row.supply_nominal_current ?? undefined,
    externalLoopImpedance: row.external_loop_impedance ?? undefined,
    prospectiveFaultCurrent: row.prospective_fault_current ?? undefined,
    meansOfEarthing: row.means_of_earthing ?? undefined,
    methodOfFaultProtection: row.method_of_fault_protection ?? undefined,
    maximumDemand: row.maximum_demand ?? undefined,
    // Earthing
    earthingType: row.earthing_type ?? undefined,
    mainEarthConductorSize: row.main_earth_conductor_size ?? undefined,
    mainBondingConductorSize: row.main_bonding_conductor_size ?? undefined,
    waterBonded: row.water_bonded ?? undefined,
    gasBonded: row.gas_bonded ?? undefined,
    oilBonded: row.oil_bonded ?? undefined,
    otherBonding: row.other_bonding ?? undefined,
    earthingConductorMaterial: row.earthing_conductor_material ?? undefined,
    earthingConductorCsa: row.earthing_conductor_csa ?? undefined,
    earthingConductorContinuity: row.earthing_conductor_continuity ?? undefined,
    bondingConductorMaterial: row.bonding_conductor_material ?? undefined,
    bondingConductorCsa: row.bonding_conductor_csa ?? undefined,
    bondingConductorContinuity: row.bonding_conductor_continuity ?? undefined,
    structuralSteelBonded: row.structural_steel_bonded ?? undefined,
    lightningProtectionBonded: row.lightning_protection_bonded ?? undefined,
    additionalBondingOtherServices: row.additional_bonding_other_services ?? undefined,
    // Consumer unit
    consumerUnitLocation: row.consumer_unit_location ?? undefined,
    consumerUnitType: row.consumer_unit_type ?? undefined,
    consumerUnitCondition: row.consumer_unit_condition ?? undefined,
    // Main Switch
    mainSwitchLocation: row.main_switch_location ?? undefined,
    mainSwitchBsStandard: row.main_switch_bs_standard ?? undefined,
    mainSwitchNumberOfPoles: row.main_switch_number_of_poles ?? undefined,
    mainSwitchRatedVoltage: row.main_switch_rated_voltage ?? undefined,
    mainSwitchRatedCurrent: row.main_switch_rated_current ?? undefined,
    mainSwitchFuseRating: row.main_switch_fuse_rating ?? undefined,
    mainSwitchConductorMaterial: row.main_switch_conductor_material ?? undefined,
    mainSwitchConductorCsa: row.main_switch_conductor_csa ?? undefined,
    // Front End RCD
    frontEndRcdPresent: row.front_end_rcd_present ?? undefined,
    frontEndRcdType: row.front_end_rcd_type ?? undefined,
    frontEndRcdRatedCurrent: row.front_end_rcd_rated_current ?? undefined,
    frontEndRcdOperatingTime: row.front_end_rcd_operating_time ?? undefined,
    frontEndRcdSType: row.front_end_rcd_s_type ?? undefined,
    // Confirmation flags
    supplyPolarityConfirmed: row.supply_polarity_confirmed ?? undefined,
    phaseSequenceConfirmed: row.phase_sequence_confirmed ?? undefined,
    // Data
    circuits: row.circuits ?? [],
    observations: row.observations ?? [],
    overallCondition: (row.overall_condition as EICRCertificate['overallCondition']) ?? undefined,
    overallComments: row.overall_comments ?? undefined,
    // Declaration
    inspectorName: row.inspector_name ?? undefined,
    inspectorPosition: row.inspector_position ?? undefined,
    inspectorSignatureDate: row.inspector_signature_date ?? undefined,
    signatures: row.signatures ?? undefined,
    authoriserName: row.authoriser_name ?? undefined,
    authoriserPosition: row.authoriser_position ?? undefined,
    authoriserSignatureDate: row.authoriser_signature_date ?? undefined,
    // Inspection schedule
    inspectionOutcomes: (row.inspection_outcomes as Record<string, EICRInspectionOutcome> | null) ?? undefined,
    // Certificate type
    certificateType: (row.certificate_type as CertificateType) ?? 'eicr',
    certificationBody: (row.certification_body as CertificationBody) ?? undefined,
    // EIC fields
    designerName: row.designer_name ?? undefined,
    designerPosition: row.designer_position ?? undefined,
    designerSignatureDate: row.designer_signature_date ?? undefined,
    installerName: row.installer_name ?? undefined,
    installerPosition: row.installer_position ?? undefined,
    installerSignatureDate: row.installer_signature_date ?? undefined,
    bsEdition: row.bs_edition ?? undefined,
    // MEIWC fields
    descriptionOfWork: row.description_of_work ?? undefined,
    meiwcCircuitDesignation: row.meiwc_circuit_designation ?? undefined,
    meiwcCircuitType: row.meiwc_circuit_type ?? undefined,
    meiwcCircuitRating: row.meiwc_circuit_rating ?? undefined,
    meiwcRcdPresent: row.meiwc_rcd_present ?? undefined,
    meiwcRcdRating: row.meiwc_rcd_rating ?? undefined,
    meiwcRcdTripTime: row.meiwc_rcd_trip_time ?? undefined,
    meiwcInsulationResistance: row.meiwc_insulation_resistance ?? undefined,
    meiwcContinuity: row.meiwc_continuity ?? undefined,
    meiwcPolarity: row.meiwc_polarity ?? undefined,
    meiwcEarthFaultLoop: row.meiwc_earth_fault_loop ?? undefined,
    // Meta
    transcript: row.transcript ?? [],
  };
}

function eicrToDb(cert: Partial<EICRCertificate>, electricianId: string): Record<string, any> {
  const row: Record<string, any> = {
    electrician_id: electricianId,
  };
  if (cert.id) row.id = cert.id;
  if (cert.jobId !== undefined) row.job_id = cert.jobId || null;
  if (cert.status) row.status = cert.status;
  if (cert.certificateNumber !== undefined) row.certificate_number = cert.certificateNumber || null;
  if (cert.contractorName !== undefined) row.contractor_name = cert.contractorName || null;
  if (cert.contractorAddress !== undefined) row.contractor_address = cert.contractorAddress || null;
  if (cert.contractorPhone !== undefined) row.contractor_phone = cert.contractorPhone || null;
  if (cert.contractorEmail !== undefined) row.contractor_email = cert.contractorEmail || null;
  if (cert.contractorRegistration !== undefined) row.contractor_registration = cert.contractorRegistration || null;
  if (cert.clientName !== undefined) row.client_name = cert.clientName || null;
  if (cert.clientAddress !== undefined) row.client_address = cert.clientAddress || null;
  if (cert.clientPhone !== undefined) row.client_phone = cert.clientPhone || null;
  if (cert.clientEmail !== undefined) row.client_email = cert.clientEmail || null;
  if (cert.installationAddress !== undefined) row.installation_address = cert.installationAddress;
  if (cert.installationDescription !== undefined) row.installation_description = cert.installationDescription || null;
  if (cert.installationOccupier !== undefined) row.installation_occupier = cert.installationOccupier || null;
  if (cert.dateOfInspection !== undefined) row.date_of_inspection = cert.dateOfInspection || null;
  if (cert.dateOfNextInspection !== undefined) row.date_of_next_inspection = cert.dateOfNextInspection || null;
  if (cert.reasonForInspection !== undefined) row.reason_for_inspection = cert.reasonForInspection || null;
  // Extent & Limitations
  if (cert.extentOfInstallation !== undefined) row.extent_of_installation = cert.extentOfInstallation || null;
  if (cert.agreedLimitations !== undefined) row.agreed_limitations = cert.agreedLimitations || null;
  if (cert.operationalLimitations !== undefined) row.operational_limitations = cert.operationalLimitations || null;
  // Installation History
  if (cert.estimatedAgeOfWiring !== undefined) row.estimated_age_of_wiring = cert.estimatedAgeOfWiring || null;
  if (cert.evidenceOfAlterations !== undefined) row.evidence_of_alterations = cert.evidenceOfAlterations ?? null;
  if (cert.alterationsAge !== undefined) row.alterations_age = cert.alterationsAge || null;
  if (cert.dateOfLastInspection !== undefined) row.date_of_last_inspection = cert.dateOfLastInspection || null;
  if (cert.previousCertificateNumber !== undefined) row.previous_certificate_number = cert.previousCertificateNumber || null;
  if (cert.installationRecordsAvailable !== undefined) row.installation_records_available = cert.installationRecordsAvailable ?? null;
  if (cert.recordsHeldBy !== undefined) row.records_held_by = cert.recordsHeldBy || null;
  // Supply
  if (cert.supplyType !== undefined) row.supply_type = cert.supplyType || null;
  if (cert.supplyVoltage !== undefined) row.supply_voltage = cert.supplyVoltage ?? null;
  if (cert.supplyFrequency !== undefined) row.supply_frequency = cert.supplyFrequency ?? null;
  if (cert.supplyPhases !== undefined) row.supply_phases = cert.supplyPhases ?? null;
  if (cert.supplyProtectiveDevice !== undefined) row.supply_protective_device = cert.supplyProtectiveDevice || null;
  if (cert.supplyNominalCurrent !== undefined) row.supply_nominal_current = cert.supplyNominalCurrent ?? null;
  if (cert.externalLoopImpedance !== undefined) row.external_loop_impedance = cert.externalLoopImpedance ?? null;
  if (cert.prospectiveFaultCurrent !== undefined) row.prospective_fault_current = cert.prospectiveFaultCurrent ?? null;
  if (cert.meansOfEarthing !== undefined) row.means_of_earthing = cert.meansOfEarthing || null;
  if (cert.methodOfFaultProtection !== undefined) row.method_of_fault_protection = cert.methodOfFaultProtection || null;
  if (cert.maximumDemand !== undefined) row.maximum_demand = cert.maximumDemand || null;
  // Earthing
  if (cert.earthingType !== undefined) row.earthing_type = cert.earthingType || null;
  if (cert.mainEarthConductorSize !== undefined) row.main_earth_conductor_size = cert.mainEarthConductorSize || null;
  if (cert.mainBondingConductorSize !== undefined) row.main_bonding_conductor_size = cert.mainBondingConductorSize || null;
  if (cert.waterBonded !== undefined) row.water_bonded = cert.waterBonded ?? null;
  if (cert.gasBonded !== undefined) row.gas_bonded = cert.gasBonded ?? null;
  if (cert.oilBonded !== undefined) row.oil_bonded = cert.oilBonded ?? null;
  if (cert.otherBonding !== undefined) row.other_bonding = cert.otherBonding || null;
  if (cert.earthingConductorMaterial !== undefined) row.earthing_conductor_material = cert.earthingConductorMaterial || null;
  if (cert.earthingConductorCsa !== undefined) row.earthing_conductor_csa = cert.earthingConductorCsa || null;
  if (cert.earthingConductorContinuity !== undefined) row.earthing_conductor_continuity = cert.earthingConductorContinuity || null;
  if (cert.bondingConductorMaterial !== undefined) row.bonding_conductor_material = cert.bondingConductorMaterial || null;
  if (cert.bondingConductorCsa !== undefined) row.bonding_conductor_csa = cert.bondingConductorCsa || null;
  if (cert.bondingConductorContinuity !== undefined) row.bonding_conductor_continuity = cert.bondingConductorContinuity || null;
  if (cert.structuralSteelBonded !== undefined) row.structural_steel_bonded = cert.structuralSteelBonded ?? null;
  if (cert.lightningProtectionBonded !== undefined) row.lightning_protection_bonded = cert.lightningProtectionBonded ?? null;
  if (cert.additionalBondingOtherServices !== undefined) row.additional_bonding_other_services = cert.additionalBondingOtherServices || null;
  // Consumer unit
  if (cert.consumerUnitLocation !== undefined) row.consumer_unit_location = cert.consumerUnitLocation || null;
  if (cert.consumerUnitType !== undefined) row.consumer_unit_type = cert.consumerUnitType || null;
  if (cert.consumerUnitCondition !== undefined) row.consumer_unit_condition = cert.consumerUnitCondition || null;
  // Main Switch
  if (cert.mainSwitchLocation !== undefined) row.main_switch_location = cert.mainSwitchLocation || null;
  if (cert.mainSwitchBsStandard !== undefined) row.main_switch_bs_standard = cert.mainSwitchBsStandard || null;
  if (cert.mainSwitchNumberOfPoles !== undefined) row.main_switch_number_of_poles = cert.mainSwitchNumberOfPoles ?? null;
  if (cert.mainSwitchRatedVoltage !== undefined) row.main_switch_rated_voltage = cert.mainSwitchRatedVoltage ?? null;
  if (cert.mainSwitchRatedCurrent !== undefined) row.main_switch_rated_current = cert.mainSwitchRatedCurrent ?? null;
  if (cert.mainSwitchFuseRating !== undefined) row.main_switch_fuse_rating = cert.mainSwitchFuseRating ?? null;
  if (cert.mainSwitchConductorMaterial !== undefined) row.main_switch_conductor_material = cert.mainSwitchConductorMaterial || null;
  if (cert.mainSwitchConductorCsa !== undefined) row.main_switch_conductor_csa = cert.mainSwitchConductorCsa || null;
  // Front End RCD
  if (cert.frontEndRcdPresent !== undefined) row.front_end_rcd_present = cert.frontEndRcdPresent ?? null;
  if (cert.frontEndRcdType !== undefined) row.front_end_rcd_type = cert.frontEndRcdType || null;
  if (cert.frontEndRcdRatedCurrent !== undefined) row.front_end_rcd_rated_current = cert.frontEndRcdRatedCurrent ?? null;
  if (cert.frontEndRcdOperatingTime !== undefined) row.front_end_rcd_operating_time = cert.frontEndRcdOperatingTime ?? null;
  if (cert.frontEndRcdSType !== undefined) row.front_end_rcd_s_type = cert.frontEndRcdSType ?? null;
  // Confirmation flags
  if (cert.supplyPolarityConfirmed !== undefined) row.supply_polarity_confirmed = cert.supplyPolarityConfirmed ?? null;
  if (cert.phaseSequenceConfirmed !== undefined) row.phase_sequence_confirmed = cert.phaseSequenceConfirmed ?? null;
  // Data
  if (cert.circuits !== undefined) row.circuits = cert.circuits;
  if (cert.observations !== undefined) row.observations = cert.observations;
  if (cert.overallCondition !== undefined) row.overall_condition = cert.overallCondition || null;
  if (cert.overallComments !== undefined) row.overall_comments = cert.overallComments || null;
  // Declaration
  if (cert.inspectorName !== undefined) row.inspector_name = cert.inspectorName || null;
  if (cert.inspectorPosition !== undefined) row.inspector_position = cert.inspectorPosition || null;
  if (cert.inspectorSignatureDate !== undefined) row.inspector_signature_date = cert.inspectorSignatureDate || null;
  if (cert.signatures !== undefined) row.signatures = cert.signatures && Object.keys(cert.signatures).length ? cert.signatures : null;
  if (cert.authoriserName !== undefined) row.authoriser_name = cert.authoriserName || null;
  if (cert.authoriserPosition !== undefined) row.authoriser_position = cert.authoriserPosition || null;
  if (cert.authoriserSignatureDate !== undefined) row.authoriser_signature_date = cert.authoriserSignatureDate || null;
  // Inspection schedule
  if (cert.inspectionOutcomes !== undefined) row.inspection_outcomes = cert.inspectionOutcomes ?? {};
  // Certificate type
  if (cert.certificateType !== undefined) row.certificate_type = cert.certificateType;
  if (cert.certificationBody !== undefined) row.certification_body = cert.certificationBody || null;
  // EIC fields
  if (cert.designerName !== undefined) row.designer_name = cert.designerName || null;
  if (cert.designerPosition !== undefined) row.designer_position = cert.designerPosition || null;
  if (cert.designerSignatureDate !== undefined) row.designer_signature_date = cert.designerSignatureDate || null;
  if (cert.installerName !== undefined) row.installer_name = cert.installerName || null;
  if (cert.installerPosition !== undefined) row.installer_position = cert.installerPosition || null;
  if (cert.installerSignatureDate !== undefined) row.installer_signature_date = cert.installerSignatureDate || null;
  if (cert.bsEdition !== undefined) row.bs_edition = cert.bsEdition || null;
  // MEIWC fields
  if (cert.descriptionOfWork !== undefined) row.description_of_work = cert.descriptionOfWork || null;
  if (cert.meiwcCircuitDesignation !== undefined) row.meiwc_circuit_designation = cert.meiwcCircuitDesignation || null;
  if (cert.meiwcCircuitType !== undefined) row.meiwc_circuit_type = cert.meiwcCircuitType || null;
  if (cert.meiwcCircuitRating !== undefined) row.meiwc_circuit_rating = cert.meiwcCircuitRating ?? null;
  if (cert.meiwcRcdPresent !== undefined) row.meiwc_rcd_present = cert.meiwcRcdPresent ?? null;
  if (cert.meiwcRcdRating !== undefined) row.meiwc_rcd_rating = cert.meiwcRcdRating ?? null;
  if (cert.meiwcRcdTripTime !== undefined) row.meiwc_rcd_trip_time = cert.meiwcRcdTripTime ?? null;
  if (cert.meiwcInsulationResistance !== undefined) row.meiwc_insulation_resistance = cert.meiwcInsulationResistance ?? null;
  if (cert.meiwcContinuity !== undefined) row.meiwc_continuity = cert.meiwcContinuity ?? null;
  if (cert.meiwcPolarity !== undefined) row.meiwc_polarity = cert.meiwcPolarity ?? null;
  if (cert.meiwcEarthFaultLoop !== undefined) row.meiwc_earth_fault_loop = cert.meiwcEarthFaultLoop ?? null;
  // Meta
  if (cert.transcript !== undefined) row.transcript = cert.transcript;
  if (cert.completedAt) row.completed_at = new Date(cert.completedAt).toISOString();
  return row;
}

export async function loadCertificatesForJob(jobId: string): Promise<EICRCertificate[]> {
  const { data, error } = await supabase
    .from('eicr_certificates')
    .select('*')
    .eq('job_id', jobId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to load certificates for job:', error.message);
    return [];
  }

  return (data ?? []).map(dbToEICR);
}

// SPT-291 — single-cert loader. Used by EICRSectionHubScreen on focus
// so the locked pushed page refreshes after the user edits the cert in
// the pageSheet pop-up sitting on top of it.
export async function loadEICRCertificate(certId: string, electricianId: string): Promise<EICRCertificate | null> {
  const { data, error } = await supabase
    .from('eicr_certificates')
    .select('*')
    .eq('id', certId)
    .eq('electrician_id', electricianId)
    .maybeSingle();

  if (error) {
    console.error('Failed to load EICR certificate:', error.message);
    return null;
  }

  return data ? dbToEICR(data) : null;
}

export async function loadEICRCertificates(electricianId: string): Promise<EICRCertificate[]> {
  const { data, error } = await supabase
    .from('eicr_certificates')
    .select('*')
    .eq('electrician_id', electricianId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to load EICR certificates:', error.message);
    return [];
  }

  return (data ?? []).map(dbToEICR);
}

export async function saveEICRCertificate(cert: EICRCertificate, electricianId: string): Promise<void> {
  const row = eicrToDb(cert, electricianId);
  row.id = cert.id;
  row.created_at = new Date(cert.createdAt).toISOString();

  const { error } = await supabase
    .from('eicr_certificates')
    .upsert(row, { onConflict: 'id' });

  if (error) {
    console.error('Failed to save EICR certificate:', error.message);
  }
}

export async function updateEICRCertificate(certId: string, updates: Partial<EICRCertificate>): Promise<void> {
  const row: Record<string, any> = {};
  // Map only the fields that are being updated
  if (updates.status) row.status = updates.status;
  if (updates.contractorName !== undefined) row.contractor_name = updates.contractorName || null;
  if (updates.clientName !== undefined) row.client_name = updates.clientName || null;
  if (updates.installationAddress !== undefined) row.installation_address = updates.installationAddress;
  if (updates.overallCondition !== undefined) row.overall_condition = updates.overallCondition || null;
  if (updates.overallComments !== undefined) row.overall_comments = updates.overallComments || null;
  if (updates.circuits !== undefined) row.circuits = updates.circuits;
  if (updates.observations !== undefined) row.observations = updates.observations;
  if (updates.inspectionOutcomes !== undefined) row.inspection_outcomes = updates.inspectionOutcomes ?? {};
  if (updates.completedAt) row.completed_at = new Date(updates.completedAt).toISOString();

  const { error } = await supabase
    .from('eicr_certificates')
    .update(row)
    .eq('id', certId);

  if (error) {
    console.error('Failed to update EICR certificate:', error.message);
  }
}

export async function deleteEICRCertificate(certId: string, electricianId?: string): Promise<boolean> {
  let query = supabase
    .from('eicr_certificates')
    .delete()
    .eq('id', certId);

  if (electricianId) {
    query = query.eq('electrician_id', electricianId);
  }

  // Use .select() to verify rows were actually deleted (RLS can silently block)
  const { data, error } = await query.select('id');

  if (error) {
    console.error('[deleteEICR] Supabase error:', error.message);
    return false;
  }

  if (!data || data.length === 0) {
    console.warn('[deleteEICR] No rows deleted — RLS policy may be blocking. Cert ID:', certId);
    // Retry without electrician_id filter
    if (electricianId) {
      const retry = await supabase.from('eicr_certificates').delete().eq('id', certId).select('id');
      if (retry.data && retry.data.length > 0) {
        console.log('[deleteEICR] Retry without electrician_id succeeded');
        return true;
      }
    }
    console.error('[deleteEICR] Delete failed — check RLS policies on eicr_certificates table');
    return false;
  }

  console.log('[deleteEICR] Successfully deleted certificate:', certId);
  return true;
}
