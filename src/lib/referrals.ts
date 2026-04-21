import { supabase } from './supabase';
import type { Referral, PendingInvite } from '../types/referral';

/**
 * SPT-41 — client-side CRUD helpers for the Everyone Earns feature.
 *
 * The heavy lifting (email lookup, invite token minting, push + email fan-out)
 * happens server-side in the `send-referral` edge function because it needs
 * the service role to insert into pending_invites and to look up electrician
 * accounts by email without exposing the whole directory to the client. This
 * file owns the read queries the app uses for the referral ledger and the
 * "referred-to-you" context card.
 */

/** List every outgoing referral this electrician has sent, newest first. */
export async function listOutgoingReferrals(
  electricianId: string,
): Promise<Referral[]> {
  const { data, error } = await supabase
    .from('referrals')
    .select('*')
    .eq('referrer_id', electricianId)
    .order('created_at', { ascending: false });
  if (error) {
    console.error('[referrals] listOutgoing failed:', error.message);
    return [];
  }
  return (data ?? []) as Referral[];
}

/** List every incoming referral this electrician has received. */
export async function listIncomingReferrals(
  electricianId: string,
): Promise<Referral[]> {
  const { data, error } = await supabase
    .from('referrals')
    .select('*')
    .eq('referee_id', electricianId)
    .order('created_at', { ascending: false });
  if (error) {
    console.error('[referrals] listIncoming failed:', error.message);
    return [];
  }
  return (data ?? []) as Referral[];
}

/** The single referral record for a given job, if any. */
export async function getReferralForJob(jobId: string): Promise<Referral | null> {
  const { data, error } = await supabase
    .from('referrals')
    .select('*')
    .eq('job_id', jobId)
    .maybeSingle();
  if (error) {
    console.error('[referrals] getReferralForJob failed:', error.message);
    return null;
  }
  return (data as Referral) ?? null;
}

/**
 * Send a referral to another electrician by email. Goes through the
 * `send-referral` edge function so the server-side logic can:
 * - look up the electrician by email (service role)
 * - reassign jobs.electrician_id (if match)
 * - create a pending_invites row + invite email (if no match)
 * - push-notify + email the target
 *
 * Returns a summary so the UI can show "Sent to Dave Sparks" vs
 * "Invite sent — they'll claim the lead when they join TradePals".
 */
export type SendReferralResult =
  | { ok: true; kind: 'assigned'; referee_name: string; referral_id: string }
  | { ok: true; kind: 'invited'; email: string; invite_id: string }
  | { ok: false; error: string };

export async function sendReferral(params: {
  jobId: string;
  refereeEmail: string;
  note?: string;
}): Promise<SendReferralResult> {
  const { data, error } = await supabase.functions.invoke('send-referral', {
    body: {
      job_id: params.jobId,
      referee_email: params.refereeEmail.trim().toLowerCase(),
      note: params.note?.trim() || null,
    },
  });
  if (error) {
    let serverMsg = error.message;
    try {
      const resp = (error as any)?.context?.response;
      if (resp && typeof resp.text === 'function') {
        const raw = await resp.text();
        console.error('[referrals] sendReferral server body:', raw);
        try {
          const parsed = JSON.parse(raw);
          if (parsed?.error) serverMsg = parsed.error;
        } catch { serverMsg = raw || serverMsg; }
      }
    } catch (e) {
      console.error('[referrals] failed to read error body:', (e as Error).message);
    }
    console.error('[referrals] sendReferral failed:', serverMsg);
    return { ok: false, error: serverMsg };
  }
  return data as SendReferralResult;
}

/** Cancel an outgoing referral or pending invite the electrician owns. */
export async function cancelReferral(referralId: string): Promise<boolean> {
  const { error } = await supabase
    .from('referrals')
    .update({ status: 'cancelled' })
    .eq('id', referralId);
  if (error) {
    console.error('[referrals] cancel failed:', error.message);
    return false;
  }
  return true;
}

/** Aggregate referrer earnings across all paid referrals. */
export async function getReferralEarnings(
  electricianId: string,
): Promise<{ total: number; pending: number; paid: number }> {
  const { data, error } = await supabase
    .from('referrals')
    .select('status, payout_amount')
    .eq('referrer_id', electricianId);
  if (error) {
    console.error('[referrals] earnings failed:', error.message);
    return { total: 0, pending: 0, paid: 0 };
  }
  let paid = 0;
  let pending = 0;
  for (const row of data ?? []) {
    const amount = Number(row.payout_amount ?? 0);
    if (row.status === 'paid') paid += amount;
    else if (row.status === 'active' || row.status === 'pending') pending += amount;
  }
  return { total: paid + pending, pending, paid };
}

/** List pending invites the electrician has sent that haven't been claimed. */
export async function listPendingInvites(
  electricianId: string,
): Promise<PendingInvite[]> {
  const { data, error } = await supabase
    .from('pending_invites')
    .select('*')
    .eq('referrer_id', electricianId)
    .is('claimed_at', null)
    .order('created_at', { ascending: false });
  if (error) {
    console.error('[referrals] listPendingInvites failed:', error.message);
    return [];
  }
  return (data ?? []) as PendingInvite[];
}
