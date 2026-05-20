/**
 * send-referral (SPT-41) — pass a lead to another electrician by email.
 *
 * Two paths:
 * 1. MATCH — referee_email belongs to an existing electrician. The job is
 *    reassigned (jobs.electrician_id ← referee, jobs.referred_by ← referrer)
 *    and a referrals row is inserted with status='active'. Push + email
 *    notify the target.
 * 2. INVITE — no account yet for referee_email. We mint an unguessable
 *    invite_token, store a pending_invites row, and email the target a
 *    magic link (https://tradepals.co/invite/<token>). When they sign up
 *    through that link, the post-signup hook claims the invite: the lead
 *    attaches and a referrals row is created.
 *
 * Body: {
 *   job_id: string,
 *   referee_email: string,
 *   note?: string | null,
 *   commission_rate?: number  // SPT-293 — decimal 0.01–0.30; clamped server-side
 * }
 *
 * Response:
 *   MATCH   → { ok:true, kind:'assigned', referee_name, referral_id }
 *   INVITE  → { ok:true, kind:'invited', email, invite_id }
 *   ERROR   → { ok:false, error }
 */

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const INVITE_BASE_URL = Deno.env.get('INVITE_BASE_URL') ?? 'https://tradepals.co/invite';
const DEFAULT_RATE = 0.10;
const MIN_RATE = 0.01;
const MAX_RATE = 0.30;

// SPT-293 — sender now picks the referrer commission % on the Send Lead
// screen. Clamp + sanitise here so a tampered client can't push absurd
// rates through. Always returns a value in [MIN_RATE, MAX_RATE].
function clampCommissionRate(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw));
  if (!Number.isFinite(n)) return DEFAULT_RATE;
  return Math.min(MAX_RATE, Math.max(MIN_RATE, n));
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function generateInviteToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sendInviteEmail(params: {
  to: string;
  referrerName: string;
  jobSummary: string;
  customerName: string;
  note: string | null;
  inviteUrl: string;
  // SPT-293 — dynamic rate so the email tells the receiver the actual
  // % they agreed to, not a hardcoded 10.
  commissionRate: number;
}) {
  const pct = Math.round(params.commissionRate * 100);
  if (!RESEND_API_KEY) {
    console.warn('[send-referral] RESEND_API_KEY unset; skipping invite email');
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'TradePals <noreply@tradepals.co>',
      to: [params.to],
      subject: `${params.referrerName} just referred a job to you on TradePals`,
      html: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:520px;margin:0 auto;padding:40px 24px;">
          <h1 style="font-size:24px;font-weight:700;color:#0D0D0D;margin:0 0 8px;">A lead's been passed to you</h1>
          <p style="font-size:16px;color:#525252;line-height:24px;margin:0 0 20px;">
            <strong>${params.referrerName}</strong> referred a job to you through TradePals. Sign up to claim it — the full customer quote will be waiting in your Jobs list.
          </p>
          <div style="background:#F2F2F7;border-radius:12px;padding:20px;margin:0 0 24px;">
            <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#8E8E93;">Customer</p>
            <p style="margin:0 0 12px;font-size:16px;font-weight:600;color:#0D0D0D;">${params.customerName}</p>
            <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#8E8E93;">Job</p>
            <p style="margin:0;font-size:14px;color:#3A3A3C;line-height:20px;">${params.jobSummary}</p>
          </div>
          ${params.note ? `<p style="font-size:14px;color:#525252;font-style:italic;margin:0 0 24px;">"${params.note}"</p>` : ''}
          <a href="${params.inviteUrl}" style="display:inline-block;background:#007AFF;color:#fff;text-decoration:none;padding:14px 28px;border-radius:12px;font-size:16px;font-weight:600;">Claim this lead</a>

          <div style="margin:32px 0 0;">
            <p style="margin:0 0 12px;font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#8E8E93;">How to claim</p>
            <ol style="margin:0;padding:0 0 0 20px;font-size:14px;color:#525252;line-height:22px;">
              <li style="margin:0 0 6px;">Tap the blue <strong>Claim this lead</strong> button above.</li>
              <li style="margin:0 0 6px;">If you don't already have TradePals, install it when prompted.</li>
              <li style="margin:0 0 6px;">Open the app — your invite is auto-claimed and the lead from ${params.referrerName} lands on your home screen.</li>
              <li style="margin:0;">Quote, visit, and invoice as normal — TradePals deducts the ${pct}% referral fee automatically when the customer pays.</li>
            </ol>
          </div>

          <p style="font-size:12px;color:#8E8E93;margin:24px 0 0;line-height:18px;">
            TradePals is the workflow tool for tradesmen — quote, invoice, and certify by voice. When the customer pays, ${params.referrerName} earns a ${pct}% referral fee and you keep the rest after the standard platform commission.
          </p>
        </div>
      `,
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    console.error('[send-referral] invite email failed:', res.status, text);
  }
}

async function sendAssignmentEmail(params: {
  to: string;
  refereeName: string;
  referrerName: string;
  jobSummary: string;
  customerName: string;
  note: string | null;
  commissionRate: number;
}) {
  if (!RESEND_API_KEY) return;
  const pct = Math.round(params.commissionRate * 100);
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'TradePals <noreply@tradepals.co>',
      to: [params.to],
      subject: `${params.referrerName} just referred a job to you`,
      html: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:520px;margin:0 auto;padding:40px 24px;">
          <h1 style="font-size:24px;font-weight:700;color:#0D0D0D;margin:0 0 8px;">${params.refereeName}, you've got a new lead</h1>
          <p style="font-size:16px;color:#525252;line-height:24px;margin:0 0 20px;">
            <strong>${params.referrerName}</strong> referred a job to you. It's now in your Jobs list — take a look when you're ready.
          </p>
          <div style="background:#F2F2F7;border-radius:12px;padding:20px;margin:0 0 24px;">
            <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#8E8E93;">Customer</p>
            <p style="margin:0 0 12px;font-size:16px;font-weight:600;color:#0D0D0D;">${params.customerName}</p>
            <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#8E8E93;">Job</p>
            <p style="margin:0;font-size:14px;color:#3A3A3C;line-height:20px;">${params.jobSummary}</p>
          </div>
          ${params.note ? `<p style="font-size:14px;color:#525252;font-style:italic;margin:0 0 24px;">"${params.note}"</p>` : ''}
          <p style="font-size:12px;color:#8E8E93;margin:0;line-height:18px;">When the customer pays, ${params.referrerName} earns a ${pct}% referral fee and you keep the rest after the standard platform commission.</p>
        </div>
      `,
    }),
  });
}

serve(async (req) => {
  console.log('[send-referral] >>> request received', req.method, req.url);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);

  try {
    // Auth — caller's JWT tells us who the referrer is.
    const authHeader = req.headers.get('Authorization') ?? '';
    console.log('[send-referral] authHeader present?', !!authHeader, 'length:', authHeader.length);
    if (!authHeader) {
      console.error('[send-referral] 401: no Authorization header');
      return json({ ok: false, error: 'no authorization header' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    console.log('[send-referral] env check — url?', !!supabaseUrl, 'anon?', !!anonKey, 'service?', !!serviceKey);
    if (!supabaseUrl || !anonKey || !serviceKey) {
      console.error('[send-referral] 500: missing env vars');
      return json({ ok: false, error: 'server misconfigured: missing env vars' }, 500);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    console.log('[send-referral] getUser result — userId?', userData?.user?.id, 'err?', userErr?.message);
    if (userErr || !userData?.user) {
      console.error('[send-referral] 401: getUser failed:', userErr?.message);
      return json({ ok: false, error: `getUser failed: ${userErr?.message ?? 'no user'}` }, 401);
    }

    const referrerId = userData.user.id;

    // Body
    const { job_id, referee_email, note, commission_rate } = (await req.json()) as {
      job_id?: string;
      referee_email?: string;
      note?: string | null;
      commission_rate?: number;
    };
    // SPT-293 — clamp the rate server-side so a tampered client can't
    // push an out-of-range or NaN value through.
    const rate = clampCommissionRate(commission_rate);
    if (!job_id || !referee_email) {
      return json({ ok: false, error: 'job_id and referee_email are required' }, 400);
    }
    const email = referee_email.trim().toLowerCase();

    // Service-role client for cross-account lookups + writes.
    const admin = createClient(supabaseUrl, serviceKey);

    // Referrer profile (for nice names in emails + push).
    const { data: referrer } = await admin
      .from('electricians')
      .select('id, business_name, contact_name, email')
      .eq('id', referrerId)
      .single();
    if (!referrer) return json({ ok: false, error: 'referrer not found' }, 404);

    if (referrer.email?.toLowerCase() === email) {
      return json({ ok: false, error: "You can't refer a job to yourself." }, 400);
    }

    // Job must belong to referrer and not already be referred.
    const { data: job } = await admin
      .from('jobs')
      .select('id, electrician_id, referred_by, quote, invoice_status')
      .eq('id', job_id)
      .single();
    if (!job) return json({ ok: false, error: 'job not found' }, 404);
    if (job.electrician_id !== referrerId) {
      return json({ ok: false, error: "You can only refer your own jobs." }, 403);
    }
    if (job.referred_by) {
      return json({ ok: false, error: 'This job has already been referred.' }, 409);
    }
    if (job.invoice_status === 'paid') {
      return json({ ok: false, error: "Paid jobs can't be referred." }, 400);
    }

    const customerName = job.quote?.customer_name ?? 'Customer';
    const jobSummary = job.quote?.job_summary ?? 'Electrical work';
    const referrerName = referrer.business_name || referrer.contact_name || 'A TradePals user';

    // Look up referee by email.
    const { data: referee } = await admin
      .from('electricians')
      .select('id, business_name, contact_name, email')
      .ilike('email', email)
      .maybeSingle();

    if (referee) {
      // ── MATCH path: reassign the job + create referral row atomically. ──
      // SPT-91: single RPC so the jobs.electrician_id flip can never get
      // orphaned from its referrals row.
      const { data: referralId, error: claimErr } = await admin.rpc('claim_referral', {
        p_job_id: job_id,
        p_referrer_id: referrerId,
        p_referee_id: referee.id,
        p_referee_email: email,
        p_commission_rate: rate,
        p_note: note ?? null,
      });
      if (claimErr) return json({ ok: false, error: claimErr.message }, 500);
      const referralRow = { id: referralId as string };

      // Fire-and-forget notifications.
      try {
        await admin.functions.invoke('send-push-notification', {
          body: {
            electrician_id: referee.id,
            title: 'A lead was referred to you',
            body: `${referrerName} passed a job to you: ${jobSummary.slice(0, 80)}`,
            data: { jobId: job_id, referralId: referralRow.id, kind: 'referral' },
          },
        });
      } catch (e) {
        console.warn('[send-referral] push failed:', (e as Error).message);
      }

      if (referee.email) {
        try {
          await sendAssignmentEmail({
            to: referee.email,
            refereeName: referee.contact_name || referee.business_name || 'there',
            referrerName,
            jobSummary,
            customerName,
            note: note ?? null,
            commissionRate: rate,
          });
        } catch (e) {
          console.warn('[send-referral] email failed:', (e as Error).message);
        }
      }

      return json({
        ok: true,
        kind: 'assigned',
        referee_name: referee.business_name || referee.contact_name || email,
        referral_id: referralRow.id,
      });
    }

    // ── INVITE path: no account yet, send magic link. ──
    // If an unclaimed invite for this (email, job) already exists, rotate the
    // token and re-send the email. This lets the referrer resend when the
    // original email got lost/deleted — no 409 dead-end.
    const inviteToken = generateInviteToken();
    const { data: existing } = await admin
      .from('pending_invites')
      .select('id')
      .eq('job_id', job_id)
      .ilike('email', email)
      .is('claimed_at', null)
      .maybeSingle();

    let inviteRow: { id: string };
    if (existing) {
      const { data: updated, error: updErr } = await admin
        .from('pending_invites')
        .update({
          invite_token: inviteToken,
          note: note ?? null,
          referrer_commission_rate: rate,
        })
        .eq('id', existing.id)
        .select('id')
        .single();
      if (updErr || !updated) return json({ ok: false, error: updErr?.message ?? 'failed to refresh invite' }, 500);
      inviteRow = updated;
    } else {
      const { data: inserted, error: inviteErr } = await admin
        .from('pending_invites')
        .insert({
          email,
          job_id,
          referrer_id: referrerId,
          referrer_commission_rate: rate,
          note: note ?? null,
          invite_token: inviteToken,
        })
        .select('id')
        .single();
      if (inviteErr || !inserted) return json({ ok: false, error: inviteErr?.message ?? 'failed to create invite' }, 500);
      inviteRow = inserted;
    }

    try {
      await sendInviteEmail({
        to: email,
        referrerName,
        jobSummary,
        customerName,
        note: note ?? null,
        inviteUrl: `${INVITE_BASE_URL}/${inviteToken}`,
        commissionRate: rate,
      });
    } catch (e) {
      console.warn('[send-referral] invite email failed:', (e as Error).message);
    }

    return json({ ok: true, kind: 'invited', email, invite_id: inviteRow.id });
  } catch (err: any) {
    console.error('[send-referral] fatal:', err);
    return json({ ok: false, error: err.message ?? 'server error' }, 500);
  }
});
