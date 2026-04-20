import { supabase } from './supabase';
import { Job, QuoteStage, InvoiceStatus } from '../types/job';
import { Quote, PartsAllocation } from '../types/quote';

type DbJob = {
  id: string;
  electrician_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  source: 'live' | 'manual' | 'voice';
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
  quote_stage: string | null;
  invoice_amount: number | null;
  invoice_sent_at: string | null;
  invoice_paid_at: string | null;
  invoice_status: string | null;
  official_quote: Quote | null;
  parts_allocation: Record<string, string> | null;
  customer_photos: string[] | null;
  customer_push_token: string | null;
  referred_by: string | null;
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
    quoteStage: (row.quote_stage as QuoteStage) ?? 'estimate',
    invoiceAmount: row.invoice_amount ?? undefined,
    invoiceSentAt: row.invoice_sent_at ? new Date(row.invoice_sent_at).getTime() : undefined,
    invoicePaidAt: row.invoice_paid_at ? new Date(row.invoice_paid_at).getTime() : undefined,
    invoiceStatus: (row.invoice_status as InvoiceStatus) ?? 'none',
    officialQuote: row.official_quote ?? undefined,
    partsAllocation: (row.parts_allocation as PartsAllocation) ?? undefined,
    customerPhotos: row.customer_photos ?? undefined,
    customerPushToken: row.customer_push_token ?? undefined,
    referredBy: row.referred_by ?? undefined,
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

export async function saveJob(job: Job, electricianId: string): Promise<boolean> {
  console.log('[saveJob] Saving job:', job.id, 'for electrician:', electricianId);

  // Use RPC function (SECURITY DEFINER) to bypass RLS — works for both
  // authenticated electricians and anonymous guest customers
  const { error } = await supabase.rpc('create_guest_job', {
    p_id: job.id,
    p_electrician_id: electricianId,
    p_customer_name: job.quote.customer_name || null,
    p_customer_phone: job.customerPhone ?? null,
    p_customer_email: job.customerEmail ?? null,
    p_source: job.source,
    p_quote: job.quote,
    p_equipment: job.equipment,
    p_conversation: job.conversation,
    p_payment_status: job.paymentStatus,
    p_amount_held: job.amountPaid ?? null,
    p_urgency: job.quote.urgency || null,
    p_created_at: new Date(job.createdAt).toISOString(),
    p_completed_at: job.completedAt ? new Date(job.completedAt).toISOString() : null,
  });

  if (error) {
    console.error('[saveJob] RPC error:', error.code, error.message);
    return false;
  }

  console.log('[saveJob] Job saved:', job.id);
  return true;
}

/**
 * Load jobs for a customer by their push token (guest inbox).
 */
export async function loadCustomerJobs(pushToken: string): Promise<Job[]> {
  const { data, error } = await supabase
    .from('jobs')
    .select('*')
    .eq('customer_push_token', pushToken)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to load customer jobs:', error.message);
    return [];
  }

  return (data ?? []).map(dbToJob);
}

/**
 * Save the customer's push token on a job.
 */
export async function saveCustomerPushToken(
  jobId: string,
  pushToken: string,
): Promise<void> {
  const { error } = await supabase
    .from('jobs')
    .update({ customer_push_token: pushToken })
    .eq('id', jobId);

  if (error) {
    console.error('Failed to save customer push token:', error.message);
  }
}

export async function deleteJob(id: string, electricianId?: string): Promise<boolean> {
  let query = supabase
    .from('jobs')
    .delete()
    .eq('id', id);

  if (electricianId) {
    query = query.eq('electrician_id', electricianId);
  }

  // Use .select() to get back deleted rows — if RLS blocks it, data is empty but error is null
  const { data, error } = await query.select('id');

  if (error) {
    console.error('[deleteJob] Supabase error:', error.message);
    return false;
  }

  if (!data || data.length === 0) {
    console.warn('[deleteJob] No rows deleted — RLS policy may be blocking. Job ID:', id);
    // Fall back: try without electrician_id filter in case of mismatch
    if (electricianId) {
      const retry = await supabase.from('jobs').delete().eq('id', id).select('id');
      if (retry.data && retry.data.length > 0) {
        console.log('[deleteJob] Retry without electrician_id succeeded');
        return true;
      }
    }
    console.error('[deleteJob] Delete failed — check RLS policies on jobs table');
    return false;
  }

  console.log('[deleteJob] Successfully deleted job:', id);
  return true;
}

export async function updateJobPaymentStatus(
  jobId: string,
  status: string,
  paymentIntentId?: string,
  amountHeld?: number,
  commissionAmount?: number,
  commissionRate?: number,
): Promise<void> {
  const updates: Record<string, any> = { payment_status: status };
  if (paymentIntentId) updates.payment_intent_id = paymentIntentId;
  if (amountHeld !== undefined) updates.amount_held = amountHeld;
  if (commissionAmount !== undefined) updates.commission_amount = commissionAmount;
  if (commissionRate !== undefined) updates.commission_rate = commissionRate;
  // Only set completed_at when the job is marked complete ('released'), not when paid ('captured')
  if (status === 'released') updates.completed_at = new Date().toISOString();

  const { error } = await supabase
    .from('jobs')
    .update(updates)
    .eq('id', jobId);

  if (error) {
    console.error('Failed to update job payment status:', error.message);
  }
}

/**
 * Mark a job as complete. Sets payment_status to 'paid' and
 * records the completion timestamp.
 */
export async function markJobComplete(jobId: string): Promise<boolean> {
  const { error } = await supabase
    .from('jobs')
    .update({
      payment_status: 'released',
      completed_at: new Date().toISOString(),
    })
    .eq('id', jobId);

  if (error) {
    console.error('Failed to mark job complete:', error.message);
    return false;
  }
  return true;
}

/**
 * Send an invoice for a job — updates invoice fields and payment status.
 */
export async function sendJobInvoice(
  jobId: string,
  amount: number,
  paymentIntentId?: string,
): Promise<boolean> {
  const updates: Record<string, any> = {
    payment_status: 'invoiced',
    invoice_amount: amount,
    invoice_sent_at: new Date().toISOString(),
    invoice_status: 'sent',
  };
  if (paymentIntentId) updates.payment_intent_id = paymentIntentId;

  const { error } = await supabase
    .from('jobs')
    .update(updates)
    .eq('id', jobId);

  if (error) {
    console.error('Failed to send invoice:', error.message);
    return false;
  }
  return true;
}

/**
 * Save the electrician's official quote (stage 2) after site visit.
 */
export async function saveOfficialQuote(
  jobId: string,
  officialQuote: Quote,
  partsAllocation?: PartsAllocation,
): Promise<boolean> {
  const updates: Record<string, any> = {
    official_quote: officialQuote,
    quote_stage: 'final',
  };
  if (partsAllocation) updates.parts_allocation = partsAllocation;

  const { error } = await supabase
    .from('jobs')
    .update(updates)
    .eq('id', jobId);

  if (error) {
    console.error('Failed to save official quote:', error.message);
    return false;
  }
  return true;
}

/**
 * Update parts allocation for a job (who pays for each material).
 */
export async function updatePartsAllocation(
  jobId: string,
  partsAllocation: PartsAllocation,
): Promise<boolean> {
  const { error } = await supabase
    .from('jobs')
    .update({ parts_allocation: partsAllocation })
    .eq('id', jobId);

  if (error) {
    console.error('Failed to update parts allocation:', error.message);
    return false;
  }
  return true;
}

/**
 * Persist the notes string on a job's quote (official or original).
 * The notes field is part of the Quote JSONB, so we read-modify-write the
 * whole column. Notes are stored as a string — the caller is responsible for
 * serialising multiple notes into one string (e.g. joined with the \u241E
 * record-separator delimiter).
 */
export async function updateJobNotes(
  jobId: string,
  notes: string,
  target: 'quote' | 'officialQuote',
): Promise<boolean> {
  const column = target === 'officialQuote' ? 'official_quote' : 'quote';

  // Read current quote JSONB, modify notes, write back.
  const { data, error: readErr } = await supabase
    .from('jobs')
    .select(column)
    .eq('id', jobId)
    .single();

  if (readErr || !data) {
    console.error('[updateJobNotes] Failed to read job:', readErr?.message);
    return false;
  }

  const existingQuote = (data as Record<string, any>)[column];
  if (!existingQuote) {
    console.error(`[updateJobNotes] Job has no ${column} to update`);
    return false;
  }

  const updatedQuote = { ...existingQuote, notes };

  const { error: writeErr } = await supabase
    .from('jobs')
    .update({ [column]: updatedQuote })
    .eq('id', jobId);

  if (writeErr) {
    console.error('[updateJobNotes] Failed to write notes:', writeErr.message);
    return false;
  }
  return true;
}

/**
 * Mark an invoice as paid.
 */
export async function markInvoicePaid(jobId: string): Promise<boolean> {
  const { error } = await supabase
    .from('jobs')
    .update({
      payment_status: 'paid',
      invoice_paid_at: new Date().toISOString(),
      invoice_status: 'paid',
    })
    .eq('id', jobId);

  if (error) {
    console.error('Failed to mark invoice paid:', error.message);
    return false;
  }
  return true;
}
