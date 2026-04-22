/**
 * SPT-79 — Stripe Custom Connect client helpers.
 *
 * Thin wrappers over the `create-connect-account` edge function. All Stripe
 * API calls happen server-side; the app only ever sends form data + reads
 * the result.
 */

import { supabase } from './supabase';

export type ConnectOnboardingPayload = {
  firstName: string;
  lastName: string;
  dob: { day: number; month: number; year: number };
  address: { line1: string; line2?: string; city: string; postalCode: string };
  phone: string;
  email: string;
  sortCode: string;
  accountNumber: string;
  accountHolderName: string;
};

export type ConnectStatus = {
  ok: true;
  stripeAccountId: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  requirementsDue: string[];
  bankLast4: string;
  sortCodeLast2: string;
};

export type ConnectError = { ok: false; error: string; stripeCode?: string };

export async function submitConnectOnboarding(
  p: ConnectOnboardingPayload,
): Promise<ConnectStatus | ConnectError> {
  // Direct fetch instead of supabase.functions.invoke so we can read the raw
  // response body on failure without fighting the SDK's error wrapping.
  const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  const ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) {
    return { ok: false, error: 'Not signed in' };
  }

  const body = JSON.stringify({
    first_name: p.firstName,
    last_name: p.lastName,
    dob: p.dob,
    address: {
      line1: p.address.line1,
      line2: p.address.line2 ?? '',
      city: p.address.city,
      postal_code: p.address.postalCode,
    },
    phone: p.phone,
    email: p.email,
    sort_code: p.sortCode,
    account_number: p.accountNumber,
    account_holder_name: p.accountHolderName,
  });

  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/create-connect-account`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
      body,
    });
  } catch (netErr: any) {
    console.error('[connect] network error:', netErr?.message);
    return { ok: false, error: `Network error: ${netErr?.message ?? 'unknown'}` };
  }

  const raw = await res.text();
  console.log('[connect] status:', res.status, 'body:', raw);

  let parsed: any = null;
  try { parsed = JSON.parse(raw); } catch {}

  if (!res.ok) {
    const detail = parsed?.error ?? raw ?? `HTTP ${res.status}`;
    console.error('[connect] submitConnectOnboarding failed:', detail);
    return { ok: false, error: detail, stripeCode: parsed?.stripe_code };
  }

  if (!parsed?.ok) {
    return { ok: false, error: parsed?.error ?? 'unknown error', stripeCode: parsed?.stripe_code };
  }

  return {
    ok: true,
    stripeAccountId: parsed.stripe_account_id,
    chargesEnabled: !!parsed.charges_enabled,
    payoutsEnabled: !!parsed.payouts_enabled,
    requirementsDue: parsed.requirements_due ?? [],
    bankLast4: parsed.bank_last4 ?? '',
    sortCodeLast2: parsed.sort_code_last2 ?? '',
  };
}

/** Pulls the current electrician row's Connect flags. Cheap; call on mount. */
export async function getConnectStatus(electricianId: string) {
  const { data, error } = await supabase
    .from('electricians')
    .select(
      'stripe_account_id, stripe_charges_enabled, stripe_payouts_enabled, stripe_requirements_due, bank_last4, bank_sort_code_last2',
    )
    .eq('id', electricianId)
    .single();
  if (error) {
    console.error('[connect] getConnectStatus failed:', error.message);
    return null;
  }
  return {
    stripeAccountId: data.stripe_account_id as string | null,
    chargesEnabled: !!data.stripe_charges_enabled,
    payoutsEnabled: !!data.stripe_payouts_enabled,
    requirementsDue: (data.stripe_requirements_due ?? []) as string[],
    bankLast4: data.bank_last4 as string | null,
    sortCodeLast2: data.bank_sort_code_last2 as string | null,
  };
}
