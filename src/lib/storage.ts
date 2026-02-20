import { supabase } from './supabase';
import { Job } from '../types/job';
import { Quote } from '../types/quote';

type DbJob = {
  id: string;
  electrician_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  source: 'live' | 'manual';
  quote: Quote;
  equipment: any[];
  conversation: any[];
  payment_status: string;
  payment_intent_id: string | null;
  amount_held: number | null;
  commission_amount: number | null;
  commission_rate: number | null;
  urgency: string | null;
  created_at: string;
  completed_at: string | null;
};

function dbToJob(row: DbJob): Job {
  return {
    id: row.id,
    conversation: row.conversation ?? [],
    quote: row.quote,
    equipment: row.equipment ?? [],
    paymentStatus: row.payment_status as Job['paymentStatus'],
    paymentIntentId: row.payment_intent_id ?? undefined,
    amountPaid: row.amount_held ?? undefined,
    commissionAmount: row.commission_amount ?? undefined,
    commissionRate: row.commission_rate ?? undefined,
    createdAt: new Date(row.created_at).getTime(),
    completedAt: row.completed_at ? new Date(row.completed_at).getTime() : undefined,
    source: row.source,
    customerPhone: row.customer_phone ?? undefined,
    customerEmail: row.customer_email ?? undefined,
  };
}

export async function loadJobs(electricianId: string): Promise<Job[]> {
  const { data, error } = await supabase
    .from('jobs')
    .select('*')
    .eq('electrician_id', electricianId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to load jobs:', error.message);
    return [];
  }

  return (data ?? []).map(dbToJob);
}

export async function saveJob(job: Job, electricianId: string): Promise<void> {
  const row = {
    id: job.id,
    electrician_id: electricianId,
    customer_name: job.quote.customer_name || null,
    source: job.source,
    quote: job.quote,
    equipment: job.equipment,
    conversation: job.conversation,
    payment_status: job.paymentStatus,
    amount_held: job.amountPaid ?? null,
    urgency: job.quote.urgency || null,
    created_at: new Date(job.createdAt).toISOString(),
    completed_at: job.completedAt ? new Date(job.completedAt).toISOString() : null,
  };

  const { error } = await supabase
    .from('jobs')
    .upsert(row, { onConflict: 'id' });

  if (error) {
    console.error('Failed to save job:', error.message);
  }
}

export async function deleteJob(id: string): Promise<void> {
  const { error } = await supabase
    .from('jobs')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Failed to delete job:', error.message);
  }
}

export async function updateJobPaymentStatus(
  jobId: string,
  status: string,
  paymentIntentId?: string,
  amountHeld?: number,
): Promise<void> {
  const updates: Record<string, any> = { payment_status: status };
  if (paymentIntentId) updates.payment_intent_id = paymentIntentId;
  if (amountHeld !== undefined) updates.amount_held = amountHeld;
  if (status === 'captured') updates.completed_at = new Date().toISOString();

  const { error } = await supabase
    .from('jobs')
    .update(updates)
    .eq('id', jobId);

  if (error) {
    console.error('Failed to update job payment status:', error.message);
  }
}
