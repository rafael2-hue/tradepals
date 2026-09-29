import { EICRCertificate, CertificateType, CertificationBody } from './eicr';

/**
 * Certificate type labels and descriptions for UI
 */
export const CERTIFICATE_TYPE_INFO: Record<CertificateType, { label: string; shortLabel: string; description: string }> = {
  eicr: {
    label: 'Electrical Installation Condition Report',
    shortLabel: 'EICR',
    description: 'Full periodic inspection and testing of an existing installation',
  },
  eic: {
    label: 'Electrical Installation Certificate',
    shortLabel: 'EIC',
    description: 'New installation or complete rewire certification',
  },
  meiwc: {
    label: 'Minor Electrical Installation Works Certificate',
    shortLabel: 'MEIWC',
    description: 'Small additions or alterations to an existing circuit',
  },
};

export const CERTIFICATION_BODIES: Array<{ id: CertificationBody; label: string }> = [
  { id: 'NAPIT', label: 'NAPIT' },
  { id: 'NICEIC', label: 'NICEIC' },
  { id: 'ELECSA', label: 'ELECSA' },
  { id: 'other', label: 'Other' },
];

/**
 * Sections applicable to each certificate type.
 * EICR = full set, EIC = EICR + design/install, MEIWC = minimal.
 */
export const CERTIFICATE_SECTIONS: Record<CertificateType, string[]> = {
  eicr: [
    'certificate', 'installation', 'extent', 'history', 'client', 'contractor',
    'supply', 'confirmations', 'earthing', 'consumer_unit', 'main_switch',
    'circuits', 'observations', 'inspection', 'declaration', 'overall',
  ],
  eic: [
    'certificate', 'installation', 'client', 'contractor', 'design',
    'supply', 'confirmations', 'earthing', 'consumer_unit', 'main_switch',
    'circuits', 'declaration', 'overall',
  ],
  meiwc: [
    'certificate', 'work_description', 'client', 'contractor',
    'supply', 'earthing', 'circuit_details', 'test_results',
    'declaration', 'overall',
  ],
};

/** Union type for any certificate */
export type AnyCertificate = EICRCertificate;
