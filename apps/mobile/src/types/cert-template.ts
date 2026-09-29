// SPT-323 — types for the scanned-cert pivot.

export type CertFieldType = 'text' | 'date' | 'number' | 'checkbox' | 'signature';

// Position is normalised 0..1 relative to the source image (x,y from
// top-left; w,h as fractions). Drives the overlay input rendering so
// the typed value appears in the right spot on the rendered cert.
export type CertPosition = { x: number; y: number; w: number; h: number };

export type CertField = {
  key: string;
  label: string;
  hint?: string | null;
  type: CertFieldType;
  position?: CertPosition | null;
  // SPT-338 — index into the cert's source_paths array. 0 = first page,
  // omitted = back-compat for single-page templates that pre-date the
  // multi-page upgrade.
  pageIndex?: number;
};

export type CertTable = {
  key: string;
  label: string;
  columns: CertField[];
  maxRows?: number;
  // One position rect per visible empty data row. Inputs for that row
  // are derived by dividing the rect equally across columns.length.
  rowPositions?: CertPosition[];
};

// The shape stored on cert_templates.fields after extraction.
export type CertTemplateSchema = {
  fields: CertField[];
  tables: CertTable[];
  // SPT-340 — per-page rotation in degrees (0, 90, 180, 270). Empty /
  // missing entries default to 0. Applied to both the editor preview
  // and the exported PDF page.
  pageRotations?: number[];
};

// Scalar value the electrician types into a single input cell.
export type CertScalarValue = string | number | boolean | null;

// One row of a table — keyed by column.key.
export type CertTableRow = Record<string, CertScalarValue>;

// Full filled-values payload stored on cert_template_fills.values.
export type CertFillValues = {
  fields: Record<string, CertScalarValue>;
  tables: Record<string, CertTableRow[]>;
};

export const emptyFillValues = (): CertFillValues => ({ fields: {}, tables: {} });
