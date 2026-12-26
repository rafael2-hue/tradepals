import Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';
import { idOf, json, keyIsLive, secretKey, stripe, syncSubscription } from '../_shared/billing.ts';

/**
 * billing-webhook — keeps account_subscriptions in step with Stripe Billing. On its own
 * Stripe webhook endpoint, apart from stripe-webhook (customers paying invoices).
 *
 *   checkout.session.completed     subscribed: links the subscription to the account
 *   invoice.paid                   trial started, renewed, or a failed payment recovered
 *   customer.subscription.updated  payment failed (past_due), cancelling, trial ended...
 *   customer.subscription.deleted  over
 *
 * Nothing in a request is trusted until Stripe vouches for it. By default only the event id
 * is taken from the body and the event itself is read back from Stripe with our own key, so
 * a forged one finds nothing. Set STRIPE_BILLING_WEBHOOK_SECRET (this endpoint's whsec_...)
 * and signatures are required instead, which saves that extra call.
 * Setup: apps/web/docs/billing-setup.md.
 */
const webhookSecret = Deno.env.get('STRIPE_BILLING_WEBHOOK_SECRET') ?? '';
const cryptoProvider = Stripe.createSubtleCryptoProvider();

/** The subscription an event is about, or null when it isn't about one. */
// deno-lint-ignore no-explicit-any
function subscriptionIn(type: string, o: any): { id: string | null; account?: string | null } | null {
  switch (type) {
    case 'checkout.session.completed':
      return o.mode === 'subscription' ? { id: idOf(o.subscription), account: o.client_reference_id } : null;
    case 'invoice.paid':
      // Moved under `parent` in Stripe's 2025 API versions; the endpoint may send either.
      return { id: idOf(o.subscription ?? o.parent?.subscription_details?.subscription) };
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      return { id: o.id };
    default:
      return null;
  }
}

const EVENT_ID = /^evt_[A-Za-z0-9]{8,64}$/;

/** The event, once proven to come from Stripe. Null when it isn't genuine; throws to retry. */
async function genuineEvent(req: Request): Promise<Stripe.Event | null> {
  const body = await req.text();
  if (webhookSecret) {
    try {
      const signature = req.headers.get('stripe-signature') ?? '';
      return await stripe.webhooks.constructEventAsync(body, signature, webhookSecret, undefined, cryptoProvider);
    } catch (err) {
      console.error('[billing-webhook] signature check failed:', (err as Error).message);
      return null;
    }
  }
  let id: unknown;
  try {
    id = JSON.parse(body)?.id;
  } catch {
    return null;
  }
  if (typeof id !== 'string' || !EVENT_ID.test(id)) return null;
  try {
    return await stripe.events.retrieve(id);
  } catch (err) {
    if ((err as { statusCode?: number }).statusCode === 404) return null;
    throw err;
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  if (!secretKey) {
    console.error('[billing-webhook] the Stripe key is not set');
    return json(500, { error: 'Billing webhook not configured' });
  }

  let event: Stripe.Event | null;
  try {
    event = await genuineEvent(req);
  } catch (err) {
    console.error('[billing-webhook] could not check the event with Stripe:', (err as Error).message);
    return json(500, { error: 'Could not check the event' });
  }
  if (!event) return json(400, { error: 'Not a genuine Stripe event' });
  if (event.livemode !== keyIsLive) {
    console.error(`[billing-webhook] ${event.id}: event and key are from different Stripe modes`);
    return json(200, { received: true, ignored: 'mode mismatch' });
  }

  const about = subscriptionIn(event.type, event.data.object);
  if (!about?.id) return json(200, { received: true, ignored: event.type });
  try {
    const r = await syncSubscription(about.id, about.account);
    if (r.result === 'no_account') console.error(`[billing-webhook] ${about.id} (${r.status}) matches no TradePals account`);
    else console.log(`[billing-webhook] ${event.type} ${about.id} -> ${r.status} (${r.result})`);
    return json(200, { received: true, result: r.result, status: r.status });
  } catch (err) {
    // Stripe retries non-2xx responses, so a passing hiccup heals itself.
    console.error(`[billing-webhook] ${event.type} ${event.id} failed:`, (err as Error).message);
    return json(500, { error: 'Webhook handler failed' });
  }
});
