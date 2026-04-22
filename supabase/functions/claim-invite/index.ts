/**
 * claim-invite (SPT-41) — called by the app right after a user signs up
 * through an invite magic-link. Validates the invite_token, reassigns the
 * waiting job to the new electrician, creates a referrals row, and marks
 * the pending_invites row claimed.
 *
 * Body: { invite_token: string }
 *
 * Response:
 *   { ok:true, job_id, referrer_name, referral_id }
 *   { ok:false, error }
 */

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader) return json({ ok: false, error: 'unauthorized' }, 401);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ ok: false, error: 'unauthorized' }, 401);

    const newElectricianId = userData.user.id;

    const { invite_token } = (await req.json()) as { invite_token?: string };
    if (!invite_token) return json({ ok: false, error: 'invite_token required' }, 400);

    const admin = createClient(supabaseUrl, serviceKey);

    const { data: invite, error: inviteErr } = await admin
      .from('pending_invites')
      .select('*')
      .eq('invite_token', invite_token)
      .is('claimed_at', null)
      .maybeSingle();

    if (inviteErr) return json({ ok: false, error: inviteErr.message }, 500);
    if (!invite) return json({ ok: false, error: 'Invite not found or already claimed.' }, 404);

    const now = new Date();
    if (new Date(invite.expires_at).getTime() < now.getTime()) {
      return json({ ok: false, error: 'This invite has expired.' }, 410);
    }

    // Referrer is still valid?
    const { data: referrer } = await admin
      .from('electricians')
      .select('id, business_name, contact_name')
      .eq('id', invite.referrer_id)
      .maybeSingle();
    if (!referrer) return json({ ok: false, error: 'Referrer account no longer exists.' }, 410);

    // Don't let a user claim their own invite.
    if (invite.referrer_id === newElectricianId) {
      return json({ ok: false, error: "You can't claim your own referral." }, 400);
    }

    // Create referral row + reassign job + mark invite claimed, in that order
    // so that if something fails mid-way the invite stays re-runnable.
    const { data: referralRow, error: referralErr } = await admin
      .from('referrals')
      .insert({
        job_id: invite.job_id,
        referrer_id: invite.referrer_id,
        referee_email: invite.email,
        referee_id: newElectricianId,
        status: 'active',
        referrer_commission_rate: invite.referrer_commission_rate,
        note: invite.note,
        claimed_at: now.toISOString(),
      })
      .select('id')
      .single();
    if (referralErr) return json({ ok: false, error: referralErr.message }, 500);

    const { error: jobErr } = await admin
      .from('jobs')
      .update({ electrician_id: newElectricianId, referred_by: invite.referrer_id })
      .eq('id', invite.job_id);
    if (jobErr) return json({ ok: false, error: jobErr.message }, 500);

    const { error: inviteUpdateErr } = await admin
      .from('pending_invites')
      .update({ claimed_at: now.toISOString() })
      .eq('id', invite.id);
    if (inviteUpdateErr) console.warn('[claim-invite] invite update failed:', inviteUpdateErr.message);

    // SPT-86 — timeline event so the new owner sees the lead arrive.
    try {
      await admin.from('job_events').insert({
        job_id: invite.job_id,
        type: 'referral_claimed',
        title: `Referred lead claimed from ${referrer.business_name || referrer.contact_name || 'another electrician'}`,
        body: invite.note ?? null,
        metadata: {
          referrer_id: invite.referrer_id,
          referee_id: newElectricianId,
          referral_id: referralRow.id,
          referrer_commission_rate: invite.referrer_commission_rate,
        },
        occurred_at: now.toISOString(),
      });
    } catch (e) {
      console.warn('[claim-invite] job_events write failed:', (e as Error).message);
    }

    // Ping the original referrer so they know the invite was accepted.
    try {
      await admin.functions.invoke('send-push-notification', {
        body: {
          electrician_id: invite.referrer_id,
          title: 'Your referral was claimed',
          body: `${userData.user.email ?? 'An electrician'} joined QuotePilot and claimed the lead you passed to them.`,
          data: { jobId: invite.job_id, referralId: referralRow.id, kind: 'referral_claimed' },
        },
      });
    } catch (e) {
      console.warn('[claim-invite] push failed:', (e as Error).message);
    }

    return json({
      ok: true,
      job_id: invite.job_id,
      referrer_name: referrer.business_name || referrer.contact_name || 'another electrician',
      referral_id: referralRow.id,
    });
  } catch (err: any) {
    console.error('[claim-invite] fatal:', err);
    return json({ ok: false, error: err.message ?? 'server error' }, 500);
  }
});
