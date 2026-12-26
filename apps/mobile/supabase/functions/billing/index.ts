import type Stripe from 'https://esm.sh/stripe@14.11.0?target=deno';
import { admin, idOf, json, keyIsLive, OPEN_STATUSES, secretKey, stripe, syncSubscription } from '../_shared/billing.ts';

/**
 * billing — the signed-in side of the TradePals subscription. Called by the web app's
 * server with the person's own session. POST { action }:
 *
 *   plan      the price and trial to show, straight from Stripe so it can't drift
 *   checkout  a Stripe Checkout page for the subscription        -> { url }
 *   confirm   back from Checkout: read the result now, don't wait for the webhook
 *   portal    Stripe's customer portal (card, invoices, cancel)  -> { url }
 *
 * The subscription belongs to the account owner's row; owners and admins manage it.
 */
const APP_ORIGIN = Deno.env.get('BILLING_APP_ORIGIN') ?? 'https://app.tradepals.co';

type Settings = {
  stripe_price_id: string | null;
  trial_days: number;
  trial_needs_card: boolean;
  charge_vat: boolean;
};
type Row = { stripe_customer_id: string | null; trial_used: boolean } | null;

/** Where Stripe sends them back: the live app, or in test mode a preview or local copy. */
function originFrom(raw: unknown): string {
  if (!keyIsLive && typeof raw === 'string' && /^(https:\/\/[a-z0-9-]+\.vercel\.app|http:\/\/localhost:\d+)$/.test(raw)) return raw;
  return APP_ORIGIN;
}

/** A same-site dashboard path, or nothing. */
const safeNext = (raw: unknown) =>
  typeof raw === 'string' && /^\/dashboard(\/|$)/.test(raw) && raw.length < 300 ? raw : null;

/** The account's Stripe customer, made on first use (or remade if Stripe no longer has it). */
async function customerFor(account: string, row: Row): Promise<string> {
  if (row?.stripe_customer_id) {
    try {
      const c = await stripe.customers.retrieve(row.stripe_customer_id);
      if (!c.deleted) return c.id;
    } catch (err) {
      // Also a test-mode customer after going live. Anything else is a real failure.
      if ((err as { code?: string }).code !== 'resource_missing') throw err;
    }
  }
  const { data: owner, error } = await admin
    .from('electricians')
    .select('email, business_name, contact_name')
    .eq('id', account)
    .single();
  if (error) throw new Error(`owner lookup failed: ${error.message}`);
  const customer = await stripe.customers.create({
    email: owner.email ?? undefined,
    name: owner.business_name || owner.contact_name || undefined,
    metadata: { account_id: account },
  });
  const { error: saveError } = await admin
    .from('account_subscriptions')
    .upsert({ account_id: account, stripe_customer_id: customer.id }, { onConflict: 'account_id' });
  if (saveError) throw new Error(`could not save the customer: ${saveError.message}`);
  return customer.id;
}

async function portalUrl(customer: string, origin: string): Promise<string> {
  const s = await stripe.billingPortal.sessions.create({ customer, return_url: `${origin}/dashboard/settings/billing` });
  return s.url;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^bearer\s+/i, '');
    const { data: auth } = await admin.auth.getUser(token);
    if (!auth?.user) return json(401, { error: 'Not signed in' });

    const body = await req.json().catch(() => ({}));
    const { data: me } = await admin
      .from('electricians')
      .select('id, account_owner_id, account_role')
      .eq('id', auth.user.id)
      .maybeSingle();
    if (!me) return json(403, { error: 'Finish setting up your account first.' });
    const account = (me.account_owner_id as string | null) ?? (me.id as string);
    const manages = account === me.id || me.account_role === 'owner' || me.account_role === 'admin';

    const [{ data: settings, error: settingsError }, { data: row, error: rowError }] = await Promise.all([
      admin.from('billing_settings').select('stripe_price_id, trial_days, trial_needs_card, charge_vat').single<Settings>(),
      admin.from('account_subscriptions').select('stripe_customer_id, trial_used').eq('account_id', account).maybeSingle(),
    ]);
    if (settingsError || rowError) throw new Error((settingsError ?? rowError)!.message);
    if (!secretKey || !settings?.stripe_price_id) {
      return json(503, { error: "Subscriptions aren't switched on yet.", code: 'not_configured' });
    }
    const trialDays = (row as Row)?.trial_used ? 0 : settings.trial_days;

    if (body.action === 'plan') {
      const price = await stripe.prices.retrieve(settings.stripe_price_id);
      return json(200, {
        amountPence: price.unit_amount,
        plusVat: settings.charge_vat && price.tax_behavior !== 'inclusive',
        trialDays,
        needsCard: settings.trial_needs_card,
      });
    }

    if (!manages) return json(403, { error: 'Only the account owner or an admin can manage the subscription.' });
    const origin = originFrom(body.origin);

    if (body.action === 'portal') {
      const customer = (row as Row)?.stripe_customer_id;
      if (!customer) return json(404, { error: 'There is no subscription to manage yet.' });
      return json(200, { url: await portalUrl(customer, origin) });
    }

    if (body.action === 'confirm') {
      const session = await stripe.checkout.sessions.retrieve(String(body.sessionId ?? ''));
      const subscription = idOf(session.subscription);
      if (session.client_reference_id !== account) return json(404, { error: 'Not found' });
      if (session.status !== 'complete' || !subscription) return json(200, { complete: false });
      const r = await syncSubscription(subscription, account);
      return json(200, { complete: true, status: r.status });
    }

    if (body.action === 'checkout') {
      const customer = await customerFor(account, row as Row);

      // Never two subscriptions for one account: a second tab, or a webhook we missed.
      const existing = await stripe.subscriptions.list({ customer, status: 'all', limit: 20 });
      const open = existing.data.find((s: Stripe.Subscription) => OPEN_STATUSES.has(s.status));
      if (open) {
        const r = await syncSubscription(open.id, account);
        if (r.status === 'active' || r.status === 'trialing') return json(200, { already: true });
        return json(200, { url: await portalUrl(customer, origin) }); // needs a new card, not a new subscription
      }

      const next = safeNext(body.next);
      const back = next ? `next=${encodeURIComponent(next)}` : '';
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer,
        client_reference_id: account,
        line_items: [{ price: settings.stripe_price_id, quantity: 1 }],
        subscription_data: {
          metadata: { account_id: account },
          ...(trialDays > 0
            ? { trial_period_days: trialDays, trial_settings: { end_behavior: { missing_payment_method: 'cancel' } } }
            : {}),
        },
        payment_method_collection: settings.trial_needs_card ? 'always' : 'if_required',
        // VAT: Stripe Tax works it out from the billing address and puts it on the invoice.
        automatic_tax: { enabled: settings.charge_vat },
        ...(settings.charge_vat
          ? {
              billing_address_collection: 'required' as const,
              customer_update: { address: 'auto' as const, name: 'auto' as const },
              tax_id_collection: { enabled: true },
            }
          : {}),
        allow_promotion_codes: true,
        locale: 'en-GB',
        success_url: `${origin}/subscribe?session_id={CHECKOUT_SESSION_ID}${back ? `&${back}` : ''}`,
        cancel_url: `${origin}/subscribe${back ? `?${back}` : ''}`,
      });
      return json(200, { url: session.url });
    }

    return json(400, { error: 'Unknown action' });
  } catch (err) {
    console.error('[billing] failed:', (err as Error).message);
    return json(500, { error: "Couldn't reach billing just now. Try again in a moment." });
  }
});
