/**
 * create-connect-account (SPT-79) — set up a Stripe Custom Connect account
 * on behalf of the calling electrician so customer payments can later be
 * transferred to them.
 *
 * eBay-style holding model: electrician never visits Stripe. We collect bank
 * + personal details in-app, post them here, and this function creates the
 * account, adds the representative person, accepts the Services Agreement on
 * their behalf (IP + timestamp captured), and stores the resulting
 * `stripe_account_id` + KYC flags on the electricians row.
 *
 * Re-runnable: if `stripe_account_id` already exists, this updates the
 * account + bank details instead of creating a new one.
 *
 * Body: {
 *   first_name, last_name, dob: { day, month, year },
 *   address: { line1, line2?, city, postal_code },
 *   phone: string,          // E.164, e.g. +447700900123
 *   email: string,
 *   sort_code: string,      // 6 digits, hyphens stripped
 *   account_number: string, // 8 digits
 *   account_holder_name: string,
 * }
 *
 * Response:
 *   { ok:true, stripe_account_id, charges_enabled, payouts_enabled,
 *     requirements_due: string[], bank_last4, sort_code_last2 }
 *   { ok:false, error, stripe_code? }
 */

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const STRIPE_SECRET_KEY = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// Stripe's API expects form-encoded bodies for v1 endpoints.
function encodeForm(params: Record<string, unknown>, prefix = ''): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value == null) continue;
    const fullKey = prefix ? `${prefix}[${key}]` : key;
    if (Array.isArray(value)) {
      value.forEach((v, i) => {
        parts.push(encodeForm({ [i]: v }, fullKey));
      });
    } else if (typeof value === 'object') {
      parts.push(encodeForm(value as Record<string, unknown>, fullKey));
    } else {
      parts.push(`${encodeURIComponent(fullKey)}=${encodeURIComponent(String(value))}`);
    }
  }
  return parts.filter(Boolean).join('&');
}

async function stripe(path: string, body: Record<string, unknown>): Promise<any> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Stripe-Version': '2024-04-10',
    },
    body: encodeForm(body),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data?.error?.message ?? `Stripe ${path} failed (${res.status})`);
    (err as any).stripeCode = data?.error?.code;
    (err as any).status = res.status;
    throw err;
  }
  return data;
}

function cleanDigits(s: string): string {
  return (s ?? '').replace(/\D/g, '');
}

// Stripe requires E.164 (+44…). Accept the common UK local form "07xxx…" and normalise.
function toE164UK(raw: string): string {
  const trimmed = (raw ?? '').trim().replace(/\s|-/g, '');
  if (trimmed.startsWith('+')) return trimmed;
  if (trimmed.startsWith('00')) return '+' + trimmed.slice(2);
  if (trimmed.startsWith('0')) return '+44' + trimmed.slice(1);
  return '+44' + trimmed;
}

serve(async (req) => {
  console.log('[create-connect-account] >>>', req.method);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);

  try {
    if (!STRIPE_SECRET_KEY) return json({ ok: false, error: 'server misconfigured: no STRIPE_SECRET_KEY' }, 500);
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
      return json({ ok: false, error: 'server misconfigured: missing Supabase env' }, 500);
    }

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader) return json({ ok: false, error: 'no authorization header' }, 401);
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData?.user) {
      return json({ ok: false, error: `auth: ${userErr?.message ?? 'no user'}` }, 401);
    }
    const electricianId = userData.user.id;
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const body = await req.json() as Record<string, any>;
    const {
      first_name,
      last_name,
      dob,
      address,
      phone,
      email,
      sort_code,
      account_number,
      account_holder_name,
    } = body;

    // Validate required fields up-front with friendly messages.
    const missing: string[] = [];
    if (!first_name) missing.push('first_name');
    if (!last_name) missing.push('last_name');
    if (!dob?.day || !dob?.month || !dob?.year) missing.push('dob');
    if (!address?.line1 || !address?.city || !address?.postal_code) missing.push('address');
    if (!phone) missing.push('phone');
    if (!email) missing.push('email');
    if (!account_holder_name) missing.push('account_holder_name');
    const sortClean = cleanDigits(sort_code ?? '');
    const acctClean = cleanDigits(account_number ?? '');
    if (sortClean.length !== 6) missing.push('sort_code (6 digits)');
    if (acctClean.length !== 8) missing.push('account_number (8 digits)');
    if (missing.length) {
      return json({ ok: false, error: `Missing or invalid: ${missing.join(', ')}` }, 400);
    }

    // Check if this electrician already has a Connect account.
    const { data: existing } = await admin
      .from('electricians')
      .select('stripe_account_id, slug')
      .eq('id', electricianId)
      .single();

    // Pre-populate business_profile so Stripe doesn't list these as "still needed"
    // on the account after onboarding. MCC 1731 = electrical contractors.
    const businessProfile = {
      mcc: '1731',
      url: existing?.slug ? `https://tradepals.co/${existing.slug}` : 'https://tradepals.co',
      product_description: 'Domestic and commercial electrical installation and certification services.',
    };

    const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? 'unknown';
    const nowEpoch = Math.floor(Date.now() / 1000);

    let accountId: string | null = existing?.stripe_account_id ?? null;

    // Create the Custom Connect account if this is the first time.
    if (!accountId) {
      const account = await stripe('accounts', {
        type: 'custom',
        country: 'GB',
        email,
        business_type: 'individual',
        capabilities: {
          transfers: { requested: true },
          card_payments: { requested: true },
        },
        tos_acceptance: {
          date: nowEpoch,
          ip,
          service_agreement: 'full',
        },
        settings: {
          payouts: { schedule: { interval: 'manual' } },
        },
        business_profile: businessProfile,
        metadata: { electrician_id: electricianId },
      });
      accountId = account.id as string;

      // Persist the account id immediately so a later failure in this request doesn't
      // leave a dangling Stripe account on retry (we check `existing.stripe_account_id` above).
      await admin
        .from('electricians')
        .update({ stripe_account_id: accountId })
        .eq('id', electricianId);
    }

    // On re-submissions the account already exists — ensure business_profile is present.
    await stripe(`accounts/${accountId}`, { business_profile: businessProfile });

    // Update the individual record (works on first create and re-runs).
    await stripe(`accounts/${accountId}`, {
      individual: {
        first_name,
        last_name,
        email,
        phone: toE164UK(phone),
        dob: { day: dob.day, month: dob.month, year: dob.year },
        address: {
          line1: address.line1,
          line2: address.line2 ?? '',
          city: address.city,
          postal_code: address.postal_code,
          country: 'GB',
        },
      },
    });

    // Attach the GBP bank account. Stripe requires an "external_account" token
    // or raw bank details; raw form is fine server-side on Custom accounts.
    await stripe(`accounts/${accountId}/external_accounts`, {
      external_account: {
        object: 'bank_account',
        country: 'GB',
        currency: 'gbp',
        account_holder_name,
        account_holder_type: 'individual',
        routing_number: sortClean,
        account_number: acctClean,
      },
      default_for_currency: true,
    });

    // Refetch to see current charges/payouts/requirements state.
    const res = await fetch(`https://api.stripe.com/v1/accounts/${accountId}`, {
      headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` },
    });
    const account = await res.json();

    const chargesEnabled = !!account.charges_enabled;
    const payoutsEnabled = !!account.payouts_enabled;
    const requirementsDue: string[] = [
      ...(account.requirements?.currently_due ?? []),
      ...(account.requirements?.past_due ?? []),
    ];
    const sortLast2 = sortClean.slice(-2);
    const acctLast4 = acctClean.slice(-4);

    const { error: updateErr } = await admin
      .from('electricians')
      .update({
        stripe_account_id: accountId,
        stripe_charges_enabled: chargesEnabled,
        stripe_payouts_enabled: payoutsEnabled,
        stripe_requirements_due: requirementsDue,
        stripe_services_agreement_accepted_at: new Date(nowEpoch * 1000).toISOString(),
        stripe_services_agreement_ip: ip,
        bank_last4: acctLast4,
        bank_sort_code_last2: sortLast2,
      })
      .eq('id', electricianId);
    if (updateErr) return json({ ok: false, error: `db update failed: ${updateErr.message}` }, 500);

    return json({
      ok: true,
      stripe_account_id: accountId,
      charges_enabled: chargesEnabled,
      payouts_enabled: payoutsEnabled,
      requirements_due: requirementsDue,
      bank_last4: acctLast4,
      sort_code_last2: sortLast2,
    });
  } catch (err: any) {
    console.error('[create-connect-account] fatal:', err?.message, err?.stripeCode);
    return json({ ok: false, error: err?.message ?? 'server error', stripe_code: err?.stripeCode }, err?.status ?? 500);
  }
});
