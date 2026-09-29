/**
 * MEIWC (Minor Electrical Installation Works Certificate) field definitions.
 * Minimal certificate — contractor, client, work description, circuit, tests, declaration.
 */

export type MEIWCFieldDef = {
  key: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'date';
  placeholder?: string;
  section: string;
};

export const MEIWC_WORK_DESCRIPTION_FIELDS: MEIWCFieldDef[] = [
  { key: 'descriptionOfWork', label: 'Description of Work', type: 'text', section: 'work_description', placeholder: 'e.g. Addition of double socket in kitchen' },
  { key: 'installationAddress', label: 'Installation Address', type: 'text', section: 'work_description', placeholder: 'Full address' },
];

export const MEIWC_CIRCUIT_FIELDS: MEIWCFieldDef[] = [
  { key: 'meiwcCircuitDesignation', label: 'Circuit Designation', type: 'text', section: 'circuit_details', placeholder: 'e.g. Kitchen ring main' },
  { key: 'meiwcCircuitType', label: 'Circuit Type', type: 'text', section: 'circuit_details', placeholder: 'e.g. Ring, Radial, Lighting' },
  { key: 'meiwcCircuitRating', label: 'Circuit Rating (A)', type: 'number', section: 'circuit_details', placeholder: 'e.g. 32' },
  { key: 'meiwcRcdPresent', label: 'RCD Present', type: 'boolean', section: 'circuit_details' },
  { key: 'meiwcRcdRating', label: 'RCD Rating (mA)', type: 'number', section: 'circuit_details', placeholder: 'e.g. 30' },
  { key: 'meiwcRcdTripTime', label: 'RCD Trip Time (ms)', type: 'number', section: 'circuit_details', placeholder: 'e.g. 20' },
];

export const MEIWC_TEST_FIELDS: MEIWCFieldDef[] = [
  { key: 'meiwcInsulationResistance', label: 'Insulation Resistance (MΩ)', type: 'number', section: 'test_results', placeholder: 'e.g. 200' },
  { key: 'meiwcContinuity', label: 'Continuity R1+R2 (Ω)', type: 'number', section: 'test_results', placeholder: 'e.g. 0.45' },
  { key: 'meiwcPolarity', label: 'Polarity Correct', type: 'boolean', section: 'test_results' },
  { key: 'meiwcEarthFaultLoop', label: 'Earth Fault Loop Zs (Ω)', type: 'number', section: 'test_results', placeholder: 'e.g. 0.8' },
];

/** All MEIWC-specific sections for the section hub */
export const MEIWC_SECTIONS = [
  { key: 'work_description', label: 'Work Description', icon: 'document-text' as const, fields: MEIWC_WORK_DESCRIPTION_FIELDS },
  { key: 'circuit_details', label: 'Circuit Details', icon: 'git-branch' as const, fields: MEIWC_CIRCUIT_FIELDS },
  { key: 'test_results', label: 'Test Results', icon: 'speedometer' as const, fields: MEIWC_TEST_FIELDS },
];
