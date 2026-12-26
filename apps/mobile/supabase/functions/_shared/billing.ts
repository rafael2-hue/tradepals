import Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

/**
 * The TradePals subscription (Stripe Billing): shared by `billing` (checkout + portal),
 * `billing-webhook` and `delete-account`. Kept apart from the invoice-payment functions,
 * so nothing here can change how customers' invoice payments work.
 *
 * STRIPE_BILLING_SECRET_KEY is optional: point it at a test key to try the whole flow
 * in Stripe test mode while invoice payments stay live. Otherwise STRIPE_SECRET_KEY.
 */
export const secretKey =
  Deno.env.get('STRIPE_BILLING_SECRET_KEY') || Deno.env.get('STRIPE_SECRET_KEY') || '';
export const keyIsLive = /^(sk|rk)_live_/.test(secretKey);

export const stripe = new Stripe(secretKey || 'missing', {
  apiVersion: '2024-04-10',
  httpClient: Stripe.createFetchHttpClient(),
});

export const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

/** Subscriptions that must not be doubled up: they are charging, or about to. */
export const OPEN_STATUSES = new Set(['active', 'trialing', 'past_due', 'unpaid', 'paused']);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const iso = (seconds: number | null | undefined) => (seconds ? new Date(seconds * 1000).toISOString() : null);
export const idOf = (v: string | { id: string } | null | undefined) => (typeof v === 'string' ? v : v?.id) ?? null;

export function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** The account a subscription belongs to: stamped on it at checkout, else already linked. */
async function accountOf(sub: Stripe.Subscription, hint?: string | null): Promise<string | null> {
  for (const id of [sub.metadata?.account_id, hint]) if (id && UUID.test(id)) return id;
  const { data, error } = await admin
    .from('account_subscriptions')
    .select('account_id')
    .eq('stripe_subscription_id', sub.id)
    .maybeSingle();
  if (error) throw new Error(`account lookup failed: ${error.message}`);
  return (data?.account_id as string | undefined) ?? null;
}

/**
 * Read a subscription's CURRENT state from Stripe and save it. Every event goes through
 * here, so repeated, late or out-of-order events all settle on the truth. Throws on a
 * failure worth retrying.
 */
export async function syncSubscription(subscriptionId: string, accountHint?: string | null) {
  const readAt = new Date().toISOString();
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  const account = await accountOf(sub, accountHint);
  if (!account) return { result: 'no_account', status: sub.status, account: null };

  const { data, error } = await admin.rpc('apply_stripe_subscription', {
    p_account: account,
    p_customer: idOf(sub.customer),
    p_subscription: sub.id,
    p_status: sub.status,
    p_trial_end: iso(sub.trial_end),
    p_period_end: iso(sub.current_period_end),
    // The portal cancels with either field, depending on the Stripe account's version.
    p_cancels: sub.cancel_at_period_end || !!sub.cancel_at,
    p_read_at: readAt,
  });
  if (error) throw new Error(`could not save ${sub.id}: ${error.message}`);
  return { result: data as string, status: sub.status as string, account };
}
