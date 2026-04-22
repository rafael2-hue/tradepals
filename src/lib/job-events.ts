// SPT-86 — client-side reader for job_events. Writes happen from edge
// functions (service role) or an authenticated RPC — clients don't insert
// directly, so this module only exposes reads.

import { supabase } from './supabase';
import { JobEvent, JobEventRow, jobEventFromRow } from '../types/job-event';

export async function loadJobEvents(jobId: string): Promise<JobEvent[]> {
  const { data, error } = await supabase
    .from('job_events')
    .select('*')
    .eq('job_id', jobId)
    .order('occurred_at', { ascending: false });

  if (error) {
    console.warn('[job-events] loadJobEvents failed:', error.message);
    return [];
  }

  return ((data as JobEventRow[]) || []).map(jobEventFromRow);
}
