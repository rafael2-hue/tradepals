// SPT-86 — client-side reader for job_events. Most writes happen from
// edge functions (service role); user-initiated events (invoice sent,
// future certificate-linked / manual completes) go through the
// append_job_event RPC added in SPT-116 / migration 023. Clients still
// can't insert directly into the table — RLS has no INSERT policy — so
// this module only exposes reads.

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
