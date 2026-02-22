-- EICR v2: BS 7671 compliant fields
-- All columns are nullable for backward compatibility with existing certificates

-- Certificate ID
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS certificate_number text;

-- Extent & Limitations
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS extent_of_installation text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS agreed_limitations text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS operational_limitations text;

-- Installation History
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS estimated_age_of_wiring text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS evidence_of_alterations boolean;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS alterations_age text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS date_of_last_inspection text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS previous_certificate_number text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS installation_records_available boolean;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS records_held_by text;

-- Enhanced Supply
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS means_of_earthing text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS method_of_fault_protection text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS maximum_demand text;

-- Enhanced Earthing Conductors
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS earthing_conductor_material text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS earthing_conductor_csa text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS earthing_conductor_continuity text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS bonding_conductor_material text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS bonding_conductor_csa text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS bonding_conductor_continuity text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS structural_steel_bonded boolean;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS lightning_protection_bonded boolean;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS additional_bonding_other_services text;

-- Main Switch
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS main_switch_location text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS main_switch_bs_standard text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS main_switch_number_of_poles integer;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS main_switch_rated_voltage integer;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS main_switch_rated_current integer;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS main_switch_fuse_rating integer;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS main_switch_conductor_material text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS main_switch_conductor_csa text;

-- Front End RCD
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS front_end_rcd_present boolean;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS front_end_rcd_type text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS front_end_rcd_rated_current integer;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS front_end_rcd_operating_time integer;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS front_end_rcd_s_type boolean;

-- Confirmation Flags
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS supply_polarity_confirmed boolean;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS phase_sequence_confirmed boolean;

-- Declaration
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS inspector_name text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS inspector_position text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS inspector_signature_date text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS authoriser_name text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS authoriser_position text;
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS authoriser_signature_date text;

-- Inspection Schedule (sparse outcomes map)
ALTER TABLE eicr_certificates ADD COLUMN IF NOT EXISTS inspection_outcomes jsonb DEFAULT '{}';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_eicr_inspection_outcomes ON eicr_certificates USING gin (inspection_outcomes);

-- Unique partial index on certificate_number (only for non-null values)
CREATE UNIQUE INDEX IF NOT EXISTS idx_eicr_certificate_number_unique
  ON eicr_certificates (certificate_number)
  WHERE certificate_number IS NOT NULL;
