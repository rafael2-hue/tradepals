import Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

/**
 * billing-webhook — the TradePals packages (Certify / Business) paid through Stripe
 * Billing. Keeps electricians.subscription_tier in step with the account's Stripe
 * subscription. Kept apart from stripe-webhook (customer invoice payments + Connect)
 * so deploying this can't change how invoices are handled.
 *
 * Events, on their own Stripe webhook endpoint:
 *   checkout.session.completed     a package's Payment Link was paid. Links the Stripe
 *                                  customer + subscription to the account, found by
 *                                  client_reference_id (the app adds the user id to
 *                                  the link) or else by the email they paid with.
 *   customer.subscription.updated  switched package in the portal, a payment failed,
 *   customer.subscription.deleted  cancelled...
 *
 * Every event re-reads the subscription from Stripe and applies its CURRENT state, so
 * a late or out-of-order event can't roll a package back.
 *
 * Tier literals: 'starter' = Certify, 'pro' = Business, 'free' = no package
 * (apps/web/src/lib/packages.ts). The package lives on the account owner's row;
 * staff read it through account_subscription_tier().
 *
 * Secrets:
 *   STRIPE_BILLING_WEBHOOK_SECRET  this endpoint's signing secret (whsec_...)
 *   STRIPE_PRICE_CERTIFY           Certify's price id(s), comma-separated
 *   STRIPE_PRICE_BUSINESS          Business's price id(s), comma-separated
 *   STRIPE_BILLING_SECRET_KEY      optional; defaults to STRIPE_SECRET_KEY. Point it
 *                                  at a test key to try the flow in test mode without
 *                                  touching invoice payments.
 * Setup: apps/web/docs/billing-setup.md. Needs migration 20260930120000_packages_billing.
 */

type Tier = 'free' | 'starter' | 'pro';

const secretKey = Deno.env.get('STRIPE_BILLING_SECRET_KEY') || Deno.env.get('STRIPE_SECRET_KEY') || '';
const stripe = new Stripe(secretKey, {
  apiVersion: '2024-04-10',
  httpClient: Stripe.createFetchHttpClient(),
});
const cryptoProvider = Stripe.createSubtleCryptoProvider();
const webhookSecret = Deno.env.get('STRIPE_BILLING_WEBHOOK_SECRET') ?? '';
const keyIsLive = /^(sk|rk)_live_/.test(secretKey);

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const priceIds = (name: string) =>
  (Deno.env.get(name) ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const PRICE_TIER = new Map<string, Tier>([
  ...priceIds('STRIPE_PRICE_CERTIFY').map((id) => [id, 'starter'] as [string, Tier]),
  ...priceIds('STRIPE_PRICE_BUSINESS').map((id) => [id, 'pro'] as [string, Tier]),
]);

// past_due keeps the package while Stripe retries the card; anything else ends it.
const LIVE_STATUSES = new Set(['active', 'trialing', 'past_due']);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** The package a subscription pays for. null = a live subscription on a price we don't know. */
function tierFor(sub: Stripe.Subscription): Tier | null {
  if (!LIVE_STATUSES.has(sub.status)) return 'free';
  let tier: Tier | null = null;
  for (const item of sub.items.data) {
    const t = PRICE_TIER.get(item.price.id);
    if (t === 'pro') return 'pro';
    if (t === 'starter') tier = 'starter';
  }
  return tier;
}

function billingPatch(sub: Stripe.Subscription, tier: Tier) {
  return {
    subscription_tier: tier,
    billing_customer_id: typeof sub.customer === 'string' ? sub.customer : sub.customer.id,
    billing_subscription_id: sub.id,
    billing_status: sub.status,
    billing_updated_at: new Date().toISOString(),
  };
}

/**
 * The account a checkout paid for: the id the app put on the link (a staff admin
 * paying resolves to their account's owner), else the one account owner whose
 * email matches the email paid with — a bare link, e.g. a QR code at a demo.
 */
async function accountFor(session: Stripe.Checkout.Session): Promise<string | null> {
  const ref = session.client_reference_id;
  if (ref && UUID.test(ref)) {
    const { data } = await supabase.from('electricians').select('id, account_owner_id').eq('id', ref).maybeSingle();
    if (data) return (data.account_owner_id as string | null) || (data.id as string);
  }

  const email = (session.customer_details?.email ?? session.customer_email ?? '').trim();
  if (!email) return null;
  const pattern = email.replace(/[\\%_]/g, (c: string) => `\\${c}`); // match the address literally
  const { data } = await supabase.from('electricians').select('id, account_owner_id').ilike('email', pattern).limit(5);
  const owners = (data ?? []).filter((r) => !r.account_owner_id || r.account_owner_id === r.id);
  return owners.length === 1 ? (owners[0].id as string) : null;
}

async function onCheckoutCompleted(session: Stripe.Checkout.Session): Promise<Response> {
  if (session.mode !== 'subscription' || !session.subscription) {
    return json(200, { received: true, ignored: 'not a subscription checkout' });
  }
  const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription.id;
  const sub = await stripe.subscriptions.retrieve(subId);
  const tier = tierFor(sub);
  if (tier === null) {
    // Retryable on purpose: once the price ids are set, Stripe's retry applies it.
    console.error(`[billing-webhook] ${sub.id}: price not recognised — set STRIPE_PRICE_CERTIFY / STRIPE_PRICE_BUSINESS`);
    return json(500, { error: 'Unknown package price' });
  }

  const accountId = await accountFor(session);
  if (!accountId) {
    console.error(
      `[billing-webhook] ${session.id} paid (${sub.id}, ${tier}) but no TradePals account matches ` +
        `ref=${session.client_reference_id ?? '-'} email=${session.customer_details?.email ?? '-'}. ` +
        'Set the package by hand (docs/billing-setup.md).',
    );
    return json(200, { received: true, linked: false });
  }

  const { data: before } = await supabase
    .from('electricians')
    .select('billing_subscription_id, billing_status')
    .eq('id', accountId)
    .maybeSingle();
  if (before?.billing_subscription_id && before.billing_subscription_id !== sub.id && LIVE_STATUSES.has(before.billing_status ?? '')) {
    console.warn(
      `[billing-webhook] account ${accountId} already had live subscription ${before.billing_subscription_id}; ` +
        `now on ${sub.id}. Cancel the old one in Stripe so they aren't billed twice.`,
    );
  }

  const { error } = await supabase.from('electricians').update(billingPatch(sub, tier)).eq('id', accountId);
  if (error) {
    console.error(`[billing-webhook] update failed for ${accountId}:`, error.message);
    return json(500, { error: 'Could not save the package' });
  }
  console.log(`[billing-webhook] account ${accountId} -> ${tier} (${sub.id}, ${sub.status})`);
  return json(200, { received: true, linked: true, tier });
}

async function onSubscriptionChanged(payload: Stripe.Subscription): Promise<Response> {
  // Only subscriptions a checkout linked to an account. One that arrives before its
  // checkout is skipped safely: the checkout handler reads the current state itself.
  const { data: linked } = await supabase
    .from('electricians')
    .select('id')
    .eq('billing_subscription_id', payload.id)
    .limit(1);
  if (!linked?.length) return json(200, { received: true, ignored: 'subscription not linked to an account' });

  const sub = await stripe.subscriptions.retrieve(payload.id);
  const tier = tierFor(sub);
  if (tier === null) {
    console.error(`[billing-webhook] ${sub.id}: price not recognised — set STRIPE_PRICE_CERTIFY / STRIPE_PRICE_BUSINESS`);
    return json(500, { error: 'Unknown package price' });
  }

  const { error } = await supabase.from('electricians').update(billingPatch(sub, tier)).eq('billing_subscription_id', sub.id);
  if (error) {
    console.error(`[billing-webhook] update failed for ${sub.id}:`, error.message);
    return json(500, { error: 'Could not save the package' });
  }
  console.log(`[billing-webhook] ${sub.id} -> ${tier} (${sub.status})`);
  return json(200, { received: true, tier });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  if (!webhookSecret || !secretKey) {
    console.error('[billing-webhook] STRIPE_BILLING_WEBHOOK_SECRET or the Stripe secret key is not set');
    return json(500, { error: 'Billing webhook not configured' });
  }

  const signature = req.headers.get('stripe-signature');
  if (!signature) return json(400, { error: 'Missing stripe-signature header' });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret, undefined, cryptoProvider);
  } catch (err) {
    console.error('[billing-webhook] signature check failed:', (err as Error).message);
    return json(400, { error: 'Invalid signature' });
  }

  if (event.livemode !== keyIsLive) {
    console.error(
      `[billing-webhook] ${event.id} is a ${event.livemode ? 'live' : 'test'}-mode event but the key is ` +
        `${keyIsLive ? 'live' : 'test'}. Use keys, price ids and the endpoint secret from the same mode.`,
    );
    return json(200, { received: true, ignored: 'mode mismatch' });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        return await onCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        return await onSubscriptionChanged(event.data.object as Stripe.Subscription);
      default:
        return json(200, { received: true, ignored: event.type });
    }
  } catch (err) {
    // Stripe retries non-2xx responses, so a passing hiccup heals itself.
    console.error(`[billing-webhook] ${event.type} ${event.id} failed:`, (err as Error).message);
    return json(500, { error: 'Webhook handler failed' });
  }
});
