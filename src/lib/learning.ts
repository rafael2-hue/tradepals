import { supabase } from './supabase';
import { Job } from '../types/job';

/**
 * AI Learning System
 *
 * Tracks patterns from completed quotes to improve future AI sessions:
 * - Equipment patterns: what equipment was seen/confirmed/dismissed
 * - Pricing history: what was quoted and at what ranges
 * - Common jobs: most frequent job types for this electrician
 *
 * This data feeds back into the system prompt so the AI gets smarter
 * over time for each electrician.
 */

export type EquipmentPattern = {
  seen: number;
  confirmed: number;
  dismissed: number;
};

export type PricingRecord = {
  job_type: string;
  quoted_low: number;
  quoted_high: number;
  feedback_accuracy?: string;

  // SPT-84 — calibration fields. Present when the electrician tapped
  // "calibrate this quote" on JobDetail to bias future quotes toward
  // their real price. Absent for historical records auto-written on
  // job completion.
  job_id?: string;
  ai_estimate_low_pence?: number;
  ai_estimate_high_pence?: number;
  electrician_adjustment_pence?: number; // signed: negative = AI too high
  adjustment_reason?: string;
  equipment_tags?: string[];
  calibrated_at?: string; // ISO
};

export type CommonJob = {
  job_type: string;
  count: number;
  avg_price: number;
  typical_duration: number;
};

export type AILearningData = {
  equipment_patterns: Record<string, EquipmentPattern>;
  pricing_history: PricingRecord[];
  common_jobs: CommonJob[];
  total_completed_quotes: number;
};

/**
 * Update the ai_learning table after a job is completed.
 * Called after job completion in JobDetailScreen.
 */
export async function updateLearningFromJob(
  electricianId: string,
  job: Job,
): Promise<void> {
  // Fetch existing learning data
  const { data: existing } = await supabase
    .from('ai_learning')
    .select('*')
    .eq('electrician_id', electricianId)
    .single();

  const equipmentPatterns: Record<string, EquipmentPattern> =
    existing?.equipment_patterns ?? {};
  const pricingHistory: PricingRecord[] = existing?.pricing_history ?? [];
  const commonJobs: CommonJob[] = existing?.common_jobs ?? [];
  const totalCompleted = (existing?.total_completed_quotes ?? 0) + 1;

  // Update equipment patterns from this job
  for (const eq of job.equipment) {
    const name = eq.equipment_name;
    if (!equipmentPatterns[name]) {
      equipmentPatterns[name] = { seen: 0, confirmed: 0, dismissed: 0 };
    }
    equipmentPatterns[name].seen += 1;
    if (eq.confirmed) {
      equipmentPatterns[name].confirmed += 1;
    } else {
      equipmentPatterns[name].dismissed += 1;
    }
  }

  // Add pricing record
  const jobType = inferJobType(job.quote.job_summary);
  pricingHistory.push({
    job_type: jobType,
    quoted_low: job.quote.total_estimate_low,
    quoted_high: job.quote.total_estimate_high,
  });

  // Keep only the last 100 pricing records
  if (pricingHistory.length > 100) {
    pricingHistory.splice(0, pricingHistory.length - 100);
  }

  // Update common jobs
  const existingJob = commonJobs.find((j) => j.job_type === jobType);
  const totalHours = job.quote.line_items.reduce(
    (sum, item) => sum + item.estimated_hours,
    0,
  );
  const avgPrice =
    (job.quote.total_estimate_low + job.quote.total_estimate_high) / 2;

  if (existingJob) {
    existingJob.count += 1;
    existingJob.avg_price = Math.round(
      (existingJob.avg_price * (existingJob.count - 1) + avgPrice) /
        existingJob.count,
    );
    existingJob.typical_duration = Math.round(
      ((existingJob.typical_duration * (existingJob.count - 1) + totalHours) /
        existingJob.count) *
        10,
    ) / 10;
  } else {
    commonJobs.push({
      job_type: jobType,
      count: 1,
      avg_price: Math.round(avgPrice),
      typical_duration: Math.round(totalHours * 10) / 10,
    });
  }

  // Sort common jobs by count (most frequent first), keep top 20
  commonJobs.sort((a, b) => b.count - a.count);
  if (commonJobs.length > 20) commonJobs.length = 20;

  // Upsert to ai_learning table
  const { error } = await supabase.from('ai_learning').upsert(
    {
      electrician_id: electricianId,
      equipment_patterns: equipmentPatterns,
      pricing_history: pricingHistory,
      common_jobs: commonJobs,
      total_completed_quotes: totalCompleted,
      last_updated: new Date().toISOString(),
    },
    { onConflict: 'electrician_id' },
  );

  if (error) {
    console.error('Failed to update AI learning:', error.message);
  }
}

/**
 * Load learning data for an electrician.
 */
export async function loadLearningData(
  electricianId: string,
): Promise<AILearningData | null> {
  const { data, error } = await supabase
    .from('ai_learning')
    .select('*')
    .eq('electrician_id', electricianId)
    .single();

  if (error || !data) return null;

  return {
    equipment_patterns: data.equipment_patterns ?? {},
    pricing_history: data.pricing_history ?? [],
    common_jobs: data.common_jobs ?? [],
    total_completed_quotes: data.total_completed_quotes ?? 0,
  };
}

/**
 * SPT-84 — record a pricing calibration tap. Appends a calibration entry
 * to ai_learning.pricing_history (signed delta in pence + job context +
 * equipment tags) and trims the array to the most recent 100 entries so
 * the jsonb payload doesn't grow unbounded.
 *
 * The same array holds historical records (job_type + range) and
 * calibration records; downstream consumers distinguish by the presence
 * of calibrated_at / electrician_adjustment_pence fields.
 */
export async function recordPricingCalibration(
  electricianId: string,
  args: {
    job: Job;
    adjustmentPence: number; // signed: positive = user would charge more
    reason?: string;
  },
): Promise<void> {
  const { job, adjustmentPence, reason } = args;

  // Equipment tags = confirmed equipment on this job. Falls back to names
  // of any detected equipment if nothing was explicitly confirmed yet.
  const confirmed = job.equipment.filter((e) => e.confirmed);
  const equipmentTags = (confirmed.length > 0 ? confirmed : job.equipment).map(
    (e) => e.equipment_name,
  );

  const jobType = inferJobType(job.quote.job_summary);
  const record: PricingRecord = {
    job_type: jobType,
    quoted_low: job.quote.total_estimate_low,
    quoted_high: job.quote.total_estimate_high,
    job_id: job.id,
    ai_estimate_low_pence: Math.round(job.quote.total_estimate_low * 100),
    ai_estimate_high_pence: Math.round(job.quote.total_estimate_high * 100),
    electrician_adjustment_pence: adjustmentPence,
    adjustment_reason: reason,
    equipment_tags: equipmentTags,
    calibrated_at: new Date().toISOString(),
  };

  const { data: existing } = await supabase
    .from('ai_learning')
    .select('pricing_history')
    .eq('electrician_id', electricianId)
    .maybeSingle();

  const pricingHistory: PricingRecord[] = (existing?.pricing_history ?? []).concat(record);
  if (pricingHistory.length > 100) {
    pricingHistory.splice(0, pricingHistory.length - 100);
  }

  const { error } = await supabase.from('ai_learning').upsert(
    {
      electrician_id: electricianId,
      pricing_history: pricingHistory,
      last_updated: new Date().toISOString(),
    },
    { onConflict: 'electrician_id' },
  );

  if (error) {
    console.error('[learning] recordPricingCalibration failed:', error.message);
    throw error;
  }
}

/**
 * Infer a short job type label from the job summary.
 * Used for categorising jobs in the learning system.
 */
function inferJobType(summary: string): string {
  const lower = summary.toLowerCase();

  const patterns: [RegExp, string][] = [
    [/consumer unit|fuse board|cu replacement/i, 'Consumer Unit'],
    [/rewir/i, 'Rewiring'],
    [/socket|spur/i, 'Socket Installation'],
    [/light|lighting|downlight/i, 'Lighting'],
    [/fault find/i, 'Fault Finding'],
    [/eicr|inspection|condition report/i, 'EICR / Testing'],
    [/ev charger|electric vehicle/i, 'EV Charger'],
    [/smoke|fire alarm|detector/i, 'Fire Safety'],
    [/shower/i, 'Shower Circuit'],
    [/cooker/i, 'Cooker Circuit'],
    [/outdoor|garden|external/i, 'Outdoor Electrics'],
    [/extractor|fan/i, 'Extractor Fan'],
    [/security|cctv|alarm/i, 'Security'],
  ];

  for (const [pattern, label] of patterns) {
    if (pattern.test(lower)) return label;
  }

  return 'General Electrical';
}
