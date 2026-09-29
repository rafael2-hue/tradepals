-- Add certificate type and certification body to eicr_certificates
ALTER TABLE eicr_certificates
  ADD COLUMN IF NOT EXISTS certificate_type text DEFAULT 'eicr',
  ADD COLUMN IF NOT EXISTS certification_body text DEFAULT NULL;

-- EIC-specific fields (designer/installer)
ALTER TABLE eicr_certificates
  ADD COLUMN IF NOT EXISTS designer_name text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS designer_position text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS designer_signature_date text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS installer_name text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS installer_position text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS installer_signature_date text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS bs_edition text DEFAULT NULL;

-- MEIWC-specific fields
ALTER TABLE eicr_certificates
  ADD COLUMN IF NOT EXISTS description_of_work text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS meiwc_circuit_designation text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS meiwc_circuit_type text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS meiwc_circuit_rating numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS meiwc_rcd_present boolean DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS meiwc_rcd_rating numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS meiwc_rcd_trip_time numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS meiwc_insulation_resistance numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS meiwc_continuity numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS meiwc_polarity boolean DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS meiwc_earth_fault_loop numeric DEFAULT NULL;

COMMENT ON COLUMN eicr_certificates.certificate_type IS 'eicr, eic, or meiwc';
COMMENT ON COLUMN eicr_certificates.certification_body IS 'NAPIT, NICEIC, ELECSA, or other';
