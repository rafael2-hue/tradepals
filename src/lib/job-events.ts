// SPT-86 — client-side reader for job_events. Most writes happen from
// edge functions (service role); user-initiated events (invoice sent,
// future certificate-linked / manual completes) go through the
// append_job_event RPC added in SPT-116 / migration 023. Clients still
// can't insert directly into the table — RLS has no INSERT policy — so
// this module only exposes reads.

import { supabase } from './supabase';
import { JobEvent, JobEventRow, jobEventFromRow } from '../types/job-event';

// SPT-189 / SPT-191 / SPT-192 — operator-only event types. Per-provider
// push diagnostic breadcrumbs are persisted in job_events for debug but
// shouldn't appear in the user-facing JobDetail Activity timeline. They
// stay readable via the provider's `recent_events` operator diag mode.
const OPERATOR_ONLY_EVENT_TYPES = new Set<string>([
  'freeagent_invoke_attempt',
  'freeagent_invoke_response',
  'freeagent_invoke_threw',
  'freeagent_push_attempt',
  'freeagent_push_skipped',
  'freeagent_push_succeeded',
  'freeagent_push_failed',
  'xero_push_attempt',
  'xero_push_skipped',
  'xero_push_succeeded',
  'xero_push_failed',
  'sage_push_attempt',
  'sage_push_skipped',
  'sage_push_succeeded',
  'sage_push_failed',
  'quickbooks_push_attempt',
  'quickbooks_push_skipped',
  'quickbooks_push_succeeded',
  'quickbooks_push_failed',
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
