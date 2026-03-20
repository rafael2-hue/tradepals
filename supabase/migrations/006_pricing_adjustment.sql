-- Add pricing adjustment slider (-20 to +20 percent) to ai_training
ALTER TABLE ai_training
  ADD COLUMN IF NOT EXISTS pricing_adjustment integer DEFAULT 0;

-- Add certification body preference
ALTER TABLE ai_training
  ADD COLUMN IF NOT EXISTS certification_body text DEFAULT NULL;

COMMENT ON COLUMN ai_training.pricing_adjustment IS 'Percentage adjustment applied to all AI-generated prices (-20 to +20)';
COMMENT ON COLUMN ai_training.certification_body IS 'Preferred certification body: NAPIT, NICEIC, ELECSA, or other';
