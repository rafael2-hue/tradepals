/**
 * EIC (Electrical Installation Certificate) field definitions.
 * These extend the EICR structure with designer/installer sections.
 */

export type EICFieldDef = {
  key: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'date';
  placeholder?: string;
  section: string;
};

export const EIC_DESIGN_FIELDS: EICFieldDef[] = [
  { key: 'designerName', label: 'Designer Name', type: 'text', section: 'design', placeholder: 'Full name' },
  { key: 'designerPosition', label: 'Designer Position', type: 'text', section: 'design', placeholder: 'e.g. Electrical Designer' },
  { key: 'designerSignatureDate', label: 'Designer Signature Date', type: 'date', section: 'design' },
  { key: 'bsEdition', label: 'BS 7671 Edition', type: 'text', section: 'design', placeholder: 'e.g. 18th Edition Amendment 2' },
];

export const EIC_INSTALLATION_FIELDS: EICFieldDef[] = [
  { key: 'installerName', label: 'Installer Name', type: 'text', section: 'installation_details', placeholder: 'Full name' },
  { key: 'installerPosition', label: 'Installer Position', type: 'text', section: 'installation_details', placeholder: 'e.g. Qualified Electrician' },
  { key: 'installerSignatureDate', label: 'Installer Signature Date', type: 'date', section: 'installation_details' },
];

/** All EIC-specific sections for the section hub */
export const EIC_SECTIONS = [
  { key: 'design', label: 'Design', icon: 'brush' as const, fields: EIC_DESIGN_FIELDS },
  { key: 'installation_details', label: 'Installation', icon: 'build' as const, fields: EIC_INSTALLATION_FIELDS },
];
