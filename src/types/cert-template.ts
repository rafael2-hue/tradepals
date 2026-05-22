// SPT-323 — types for the scanned-cert pivot.

export type CertFieldType = 'text' | 'date' | 'number' | 'checkbox' | 'signature';

export type CertField = {
  key: string;
  label: string;
  hint?: string | null;
  type: CertFieldType;
};

export type CertTable = {
  key: string;
  label: string;
  columns: CertField[];
  maxRows?: number;
};

// The shape stored on cert_templates.fields after extraction.
export type CertTemplateSchema = {
  fields: CertField[];
  tables: CertTable[];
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
