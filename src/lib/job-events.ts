// SPT-86 — client-side reader for job_events. Most writes happen from
// edge functions (service role); user-initiated events (invoice sent,
// future certificate-linked / manual completes) go through the
// append_job_event RPC added in SPT-116 / migration 023. Clients still
// can't insert directly into the table — RLS has no INSERT policy — so
// this module only exposes reads.

import { supabase } from './supabase';
import { JobEvent, JobEventRow, jobEventFromRow } from '../types/job-event';

// SPT-189 — operator-only event types. The SPT-181 FA push diagnostic
// breadcrumbs (freeagent_*) are persisted in job_events for debug but
// shouldn't appear in the user-facing JobDetail Activity timeline. They
// stay readable via push-to-freeagent's `recent_events` operator mode.
const OPERATOR_ONLY_EVENT_TYPES = new Set<string>([
  'freeagent_invoke_attempt',
  'freeagent_invoke_response',
  'freeagent_invoke_threw',
  'freeagent_push_attempt',
  'freeagent_push_skipped',
  'freeagent_push_succeeded',
  'freeagent_push_failed',
]);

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

  return ((data as JobEventRow[]) || [])
    .filter((row) => !OPERATOR_ONLY_EVENT_TYPES.has(row.type))
    .map(jobEventFromRow);
}
