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
  payment_url: string | null;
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
    paymentUrl: row.payment_url ?? undefined,
    // SPT-120 — verified address coords from the AddressAutocomplete picker
    customerLat: (row as any).customer_lat ?? undefined,
    customerLng: (row as any).customer_lng ?? undefined,
    customerAddressVerified: (row as any).customer_address_verified ?? undefined,
  };
}

export async function loadJobs(electricianId: string): Promise<Job[]> {
  // SPT-91 defensive filter: we also fetch every referrals row where this
  // electrician is the referrer with an active/paid claim, and strip those
  // job IDs out of the result set. In theory `jobs.electrician_id` is
  // already flipped by the claim_referral RPC — but if that ever diverges
  // (manual DB patches, failed migrations, historical rows), we still
  // guarantee the old owner doesn't see a lead they've passed away.
  const [jobsResult, referralsResult] = await Promise.all([
    supabase
      .from('jobs')
      .select('*')
      .eq('electrician_id', electricianId)
      .order('created_at', { ascending: false }),
    supabase
      .from('referrals')
      .select('job_id')
      .eq('referrer_id', electricianId)
      .in('status', ['active', 'paid']),
  ]);

  if (jobsResult.error) {
    console.error('Failed to load jobs:', jobsResult.error.message);
    return [];
  }

  const passedAwayJobIds = new Set(
    (referralsResult.data ?? []).map((r: { job_id: string }) => r.job_id),
  );

  return (jobsResult.data ?? [])
    .filter((row: { id: string }) => !passedAwayJobIds.has(row.id))
    .map(dbToJob);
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

  // SPT-120 — if the customer picked an address suggestion, persist
  // the coords + verified flag via the dedicated RPC (anon-callable so
  // the guest customer flow works without a session). Fire-and-forget;
  // the underlying job already saved successfully and a missing pin
  // just falls back to the runtime-geocode path on JobDetail.
  if (
    job.customerLat != null &&
    job.customerLng != null
  ) {
    try {
      const { error: coordError } = await supabase.rpc('set_job_coords', {
        p_job_id: job.id,
        p_lat: job.customerLat,
        p_lng: job.customerLng,
        p_verified: !!job.customerAddressVerified,
      });
      if (coordError) {
        console.warn('[saveJob] set_job_coords failed:', coordError.message);
      }
    } catch (e) {
      console.warn('[saveJob] set_job_coords threw:', (e as Error).message);
    }
  }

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
 * Mark an invoice as actually dispatched — flips the job to invoiced,
 * writes the SPT-86 timeline event, and fires the "invoice sent" pushes.
 * SPT-76: only called AFTER the compose sheet confirms the user tapped
 * Send, or after the user explicitly confirms via the "Did you send it?"
 * prompt. Do NOT call this just because a Stripe session was created.
 */
export async function sendJobInvoice(
  jobId: string,
  amount: number,
  paymentIntentId?: string,
): Promise<boolean> {
  // SPT-185 — sendJobInvoice is reachable from multiple code paths
  // (Apple Pay confirm, payment-link confirm, resend), and a user can
  // double-tap the 'Yes, sent' alert. Dedup: if the row is already
  // 'sent' within the last 5 minutes, treat as a no-op so we don't
  // emit a duplicate invoice_sent timeline event.
  // SPT-201 — also read payment_status. If the customer paid via
  // the Stripe link BEFORE the electrician tapped 'Yes, sent', the
  // webhook will have already flipped payment_status to 'paid'.
  // We must NOT downgrade that to 'invoiced' just because the user
  // pressed the confirm button afterwards — that's how the 'app
  // doesn't recognise the payment' bug shipped.
  const { data: existing } = await supabase
    .from('jobs')
    .select('invoice_status, invoice_sent_at, payment_status')
    .eq('id', jobId)
    .maybeSingle();
  if (existing?.invoice_status === 'sent' && existing?.invoice_sent_at) {
    const ms = Date.now() - new Date(existing.invoice_sent_at).getTime();
    if (ms < 5 * 60 * 1000) {
      return true;
    }
  }

  const alreadyPaid = existing?.payment_status === 'paid';
  const sentAt = new Date().toISOString();
  const updates: Record<string, any> = {
    invoice_amount: amount,
    invoice_sent_at: sentAt,
    // If already paid, keep invoice_status as 'paid' too — flipping
    // it to 'sent' would unwind the SPT-177 mark-as-paid state.
    invoice_status: alreadyPaid ? 'paid' : 'sent',
  };
  // Preserve payment_status when already paid; otherwise mark
  // 'invoiced' as before.
  if (!alreadyPaid) {
    updates.payment_status = 'invoiced';
  }
  if (paymentIntentId) updates.payment_intent_id = paymentIntentId;

  const { error } = await supabase
    .from('jobs')
    .update(updates)
    .eq('id', jobId);

  if (error) {
    console.error('Failed to send invoice:', error.message);
    return false;
  }

  // SPT-86 — timeline event (moved from the edge fn per SPT-76).
  // SPT-116 — write through the append_job_event RPC. Direct inserts
  // were silently failing because job_events has no INSERT RLS policy
  // (timeline writes are service-role-only by design); the RPC is a
  // SECURITY DEFINER bridge that verifies the caller owns the job
  // before writing.
  //
  // SPT-203 — when the customer paid BEFORE the electrician tapped
  // "Yes, sent" (the SPT-201 race), we used to still emit an
  // `invoice_sent` event timestamped *after* `payment_succeeded`,
  // which made the activity feed read out of order ("invoice sent…
  // but already paid?"). Skip the event + push when alreadyPaid;
  // payment_succeeded already tells the user everything they need.
  if (!alreadyPaid) {
    try {
      const { error: eventError } = await supabase.rpc('append_job_event', {
        p_job_id: jobId,
        p_type: 'invoice_sent',
        p_title: 'Invoice sent',
        p_body: `£${amount.toLocaleString()} invoice dispatched`,
        p_metadata: { amount_pence: Math.round(amount * 100) },
        p_occurred_at: sentAt,
      });
      if (eventError) {
        console.warn('[job_events] invoice_sent rpc failed:', eventError.message);
      }
    } catch (e) {
      console.warn('[job_events] invoice_sent rpc threw:', (e as Error).message);
    }
  }

  // SPT-76 — "Invoice Sent" pushes were moved out of the send-invoice
  // edge fn because they used to fire on session creation (before the
  // user actually sent anything). Fire them here instead.
  // SPT-203 — same-reason skip when already paid (no point pushing
  // "Invoice Sent" after the customer has already paid).
  let electricianIdForFanOut: string | null = null;
  try {
    const { data: jobRow } = await supabase
      .from('jobs')
      .select('electrician_id')
      .eq('id', jobId)
      .maybeSingle();
    electricianIdForFanOut = jobRow?.electrician_id ?? null;
    if (electricianIdForFanOut && !alreadyPaid) {
      const { sendPushNotification } = await import('./notifications');
      await sendPushNotification(
        electricianIdForFanOut,
        'Invoice Sent',
        `Invoice for £${amount.toLocaleString()} marked as sent.`,
        { jobId, type: 'invoice_sent' },
      );
    }
  } catch (e) {
    console.warn('[notifications] invoice_sent push failed:', (e as Error).message);
  }

  // SPT-178 — fan out to connected accounting providers so the invoice
  // lands in FreeAgent / Xero / QuickBooks the moment the electrician
  // confirms "Yes, sent", not only when payment lands. The pipeline is
  // fully idempotent on the provider's invoice_id, so when the eventual
  // Stripe webhook fires its own kind='paid' fan-out, it picks up the
  // same invoice ID and only adds the payment record + fee bills.
  //
  // Fire-and-forget: don't block the user's "Yes, sent" UX. If the
  // push fails the invoice is still marked sent locally; ops can
  // replay via push-to-{provider} mode='list_unpushed'. If payment_status
  // is already 'paid' (rare race — payment landed before the user
  // tapped Send), skip: the webhook's paid-fan-out is about to do the
  // same work.
  if (!alreadyPaid && electricianIdForFanOut) {
    const electricianId = electricianIdForFanOut;
    void (async () => {
      try {
        const { data: connected } = await supabase
          .from('integrations')
          .select('provider')
          .eq('electrician_id', electricianId)
          .eq('status', 'connected');
        const providers = (connected ?? [])
          .map((r) => r.provider as string)
          .filter((p): p is 'freeagent' | 'xero' | 'quickbooks' =>
            ['freeagent', 'xero', 'quickbooks'].includes(p),
          );
        await Promise.all(
          providers.map(async (provider) => {
            try {
              const { error: invokeError } = await supabase.functions.invoke(
                `push-to-${provider}`,
                { body: { job_id: jobId, kind: 'sent' } },
              );
              if (invokeError) {
                console.warn(
                  `[sendJobInvoice] push-to-${provider} (kind=sent) failed:`,
                  invokeError.message,
                );
              }
            } catch (e) {
              console.warn(
                `[sendJobInvoice] push-to-${provider} (kind=sent) threw:`,
                (e as Error).message,
              );
            }
          }),
        );
      } catch (e) {
        console.warn('[sendJobInvoice] kind=sent fan-out threw:', (e as Error).message);
      }
    })();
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
