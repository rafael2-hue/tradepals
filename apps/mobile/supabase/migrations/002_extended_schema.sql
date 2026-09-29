-- QuotePilot Extended Schema
-- Adds: deposit config, AI learning, quote feedback, guest flow support

-- ═══════ Extend ai_training with deposit + training fields ═══════

ALTER TABLE ai_training
  ADD COLUMN IF NOT EXISTS deposit_type text DEFAULT 'percentage' CHECK (deposit_type IN ('fixed', 'percentage')),
  ADD COLUMN IF NOT EXISTS deposit_value numeric DEFAULT 50,
  ADD COLUMN IF NOT EXISTS services_offered jsonb DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS service_area text,
  ADD COLUMN IF NOT EXISTS certifications jsonb DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS vat_registered boolean DEFAULT false;

-- ═══════ AI Learning table (feeds back into AI prompt) ═══════

CREATE TABLE IF NOT EXISTS ai_learning (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  electrician_id uuid UNIQUE NOT NULL REFERENCES electricians(id) ON DELETE CASCADE,
  equipment_patterns jsonb DEFAULT '{}',
  pricing_history jsonb DEFAULT '[]',
  common_jobs jsonb DEFAULT '[]',
  total_completed_quotes integer DEFAULT 0,
  last_updated timestamptz DEFAULT now()
);

-- ═══════ Quote Feedback table (analytics, NOT fed into AI prompt) ═══════

CREATE TABLE IF NOT EXISTS quote_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  electrician_id uuid NOT NULL REFERENCES electricians(id) ON DELETE CASCADE,
  quote_accuracy_rating text CHECK (quote_accuracy_rating IN ('very_accurate', 'somewhat_accurate', 'not_accurate')),
  ai_helpfulness_rating text CHECK (ai_helpfulness_rating IN ('yes', 'partially', 'no')),
  free_text_feedback text,
  created_at timestamptz DEFAULT now()
);

-- ═══════ Add commission tracking to jobs ═══════

ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS commission_amount numeric,
  ADD COLUMN IF NOT EXISTS commission_rate numeric,
  ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS deposit_amount numeric;

-- ═══════ Indexes ═══════

CREATE INDEX IF NOT EXISTS idx_ai_learning_electrician ON ai_learning(electrician_id);
CREATE INDEX IF NOT EXISTS idx_quote_feedback_job ON quote_feedback(job_id);
CREATE INDEX IF NOT EXISTS idx_quote_feedback_electrician ON quote_feedback(electrician_id);

-- ═══════ RLS for new tables ═══════

ALTER TABLE ai_learning ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_feedback ENABLE ROW LEVEL SECURITY;

-- AI Learning: electricians can view their own learning data
CREATE POLICY "Users can view own learning data"
  ON ai_learning FOR SELECT
  USING (electrician_id = auth.uid());

CREATE POLICY "Users can update own learning data"
  ON ai_learning FOR UPDATE
  USING (electrician_id = auth.uid());

CREATE POLICY "System can insert learning data"
  ON ai_learning FOR INSERT
  WITH CHECK (true);

-- Quote Feedback: anyone can insert (customers submit feedback as guests)
CREATE POLICY "Anyone can submit feedback"
  ON quote_feedback FOR INSERT
  WITH CHECK (true);

-- Electricians can view feedback for their jobs
CREATE POLICY "Electricians can view own feedback"
  ON quote_feedback FOR SELECT
  USING (electrician_id = auth.uid());

-- ═══════ Guest flow: allow anonymous reads of electrician public profiles ═══════

CREATE POLICY "Anyone can view electrician public profile"
  ON electricians FOR SELECT
  USING (true);

-- ═══════ Guest flow: allow anonymous reads of ai_training (for quote generation) ═══════

CREATE POLICY "Anyone can view electrician training for quoting"
  ON ai_training FOR SELECT
  USING (true);

-- ═══════ Enable realtime for quote_feedback ═══════

ALTER PUBLICATION supabase_realtime ADD TABLE quote_feedback;
