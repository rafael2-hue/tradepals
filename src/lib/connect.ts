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
  const { data, error } = await supabase.functions.invoke('create-connect-account', {
    body: {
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
    },
  });

  if (error) {
    // Dig out the real server error body — Supabase wraps non-2xx responses.
    let detail = error.message;
    let stripeCode: string | undefined;
    try {
      const resp = (error as any)?.context?.response;
      if (resp && typeof resp.text === 'function') {
        const raw = await resp.text();
        try {
          const parsed = JSON.parse(raw);
          detail = parsed?.error ?? detail;
          stripeCode = parsed?.stripe_code;
        } catch {
          detail = raw || detail;
        }
      }
    } catch {}
    console.error('[connect] submitConnectOnboarding failed:', detail, stripeCode);
    return { ok: false, error: detail, stripeCode };
  }

  if (!data?.ok) {
    return { ok: false, error: data?.error ?? 'unknown error', stripeCode: data?.stripe_code };
  }

  return {
    ok: true,
    stripeAccountId: data.stripe_account_id,
    chargesEnabled: !!data.charges_enabled,
    payoutsEnabled: !!data.payouts_enabled,
    requirementsDue: data.requirements_due ?? [],
    bankLast4: data.bank_last4 ?? '',
    sortCodeLast2: data.sort_code_last2 ?? '',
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
