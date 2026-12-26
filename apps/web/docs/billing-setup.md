# The TradePals subscription

One plan, **£19 a month**, with a 14-day trial and a card up front (founder decision, 26 December 2026). There's no VAT on top while TradePals isn't registered. It replaces the September packages, which never went live.

Everything ships **switched off**. Until `billing_settings.paywall_on` is true, nobody sees a paywall.

## How it works

1. Someone signs up and opens the dashboard. The paywall (`src/proxy.ts`) sends them to `/subscribe`.
2. **Start free trial** opens Stripe Checkout. Stripe sends them back and the app unlocks.
3. Stripe tells `billing-webhook` about every change after that. It re-reads the subscription from Stripe and saves it in `account_subscriptions`.
4. Card, invoices and cancelling are all in Stripe's customer portal: **Settings → Payments → Manage subscription**.

One subscription covers the whole account. Owners and admins manage it; everyone else is told to ask the owner.

| Stripe status | What they get |
|---|---|
| `trialing`, `active` | Everything |
| `past_due` | Everything for 7 days, with a banner to update the card. Then locked |
| `canceled`, `unpaid`, `incomplete`, `incomplete_expired`, `paused`, none | Locked, except Settings |

Good to know:

- Cancelling in the portal keeps access until the period they've paid for ends, if the portal is set that way.
- If the subscription can't be read (a database fault, or the migration isn't applied), the app stays **open** rather than locking out people who pay.
- **The phone app isn't locked.** Apple lets an app used by sole traders rely on a website subscription only if it is also sold in the app (guideline 3.1.3(b)). `block_certificates_in_db` is the switch that would reach it; leave it off until that's solved.
- Customers paying electricians' invoices is separate: other functions, another webhook endpoint.

## Settings

One row in `billing_settings`, changed in the Supabase SQL editor.

| Column | Default | |
|---|---|---|
| `paywall_on` | `false` | The master switch |
| `stripe_price_id` | empty | The £19 price. The page reads the amount from Stripe |
| `trial_days` | 14 | 0 = no trial. One trial per account |
| `trial_needs_card` | `true` | |
| `charge_vat` | `false` | Turn on only once TradePals is VAT registered |
| `grace_days` | 7 | Days of access after a failed payment |
| `block_certificates_in_db` | `false` | See the phone app note above |

## Set it up

There are two ways to test. **Live, with a real card** (quickest): the 14-day trial means nothing is charged, so subscribe, check, then cancel. **Stripe test mode** first: do the Stripe steps in test mode, then again in live mode ("Going live" below).

### 1. Stripe

- **Product:** "TradePals", £19.00 GBP, monthly. Copy the `price_...` id.
- **VAT:** nothing to do while TradePals isn't registered. Once it is: add the UK registration under Tax, set `charge_vat = true`, and decide whether £19 includes VAT (the price's tax behaviour).
- **Name:** Settings → Business → Public details. This is what people see on the payment page and their bank statement, so it should say TradePals.
- **Customer portal:** allow updating the card, viewing invoices and cancelling.
- **Failed payments** (Billing → Revenue recovery): after the last retry, cancel the subscription or mark it unpaid.
- **Webhook endpoint:** `https://rlvypiebdocvcqitdcmf.supabase.co/functions/v1/billing-webhook`, with exactly these events:
  `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`.
  Its `whsec_...` secret is optional (step 2). Leave the existing `stripe-webhook` endpoint alone.

### 2. Supabase, in this order

1. Apply `20261226120000_subscription_paywall.sql`.
2. Set the secrets:

   | Secret | Value |
   |---|---|
   | `STRIPE_BILLING_WEBHOOK_SECRET` | Optional: the new endpoint's `whsec_...`. Unset, each event is read back from Stripe to prove it's real. Set, its signature is checked instead |
   | `STRIPE_BILLING_SECRET_KEY` | Test mode only: a test key. Unset = the live `STRIPE_SECRET_KEY` is used |
   | `BILLING_APP_ORIGIN` | Optional. Defaults to `https://app.tradepals.co` |

3. Deploy `billing` (JWT check on), `billing-webhook` (JWT check **off**, it checks every event itself) and `delete-account` (JWT check on; it now cancels the subscription first).
4. `UPDATE billing_settings SET stripe_price_id = 'price_...';`
5. Deploy `send-invoice`, `mint-payment-link`, `create-payment-intent` and `stripe-webhook` with the new `_shared/fees.ts`, at the same time as the web app goes out. **The repo copies of the first three are older than what's live:** take the live source and change only `_shared/fees.ts`.

## Sign-off test

`paywall_on` applies to every account on the database. To test on production data without locking anyone out, give existing accounts free access first (below), then switch on, then test with a new account.

1. New account → dashboard sends you to `/subscribe`.
2. Subscribe (test mode: `4242 4242 4242 4242`) → the dashboard opens.
3. Failed payment, test mode only: in Stripe, switch the customer to `4000 0000 0000 0341` and end the trial → the banner appears, still open.
4. Cancel → locked. A portal cancellation at period end only locks when the period ends, so for this test cancel **immediately** from the Stripe dashboard.

## The card fee on invoices

While TradePals is a subscription, invoices paid by card carry only Stripe's cost, 1.5% + 20p. The 3.9% commission is paused: `COMMISSION_ON` in `src/lib/fees.ts` and in the edge functions' `_shared/fees.ts` brings it back. Change both, release both together. Links already sent keep the fee they were made with.

## Existing accounts

`free_until` gives an account free access until a date, or for good with `'infinity'`:

```sql
-- Every current owner account, for good. Use a date instead for a notice period.
INSERT INTO account_subscriptions (account_id, free_until)
SELECT id, 'infinity' FROM electricians WHERE account_owner_id IS NULL OR account_owner_id = id
ON CONFLICT (account_id) DO UPDATE SET free_until = EXCLUDED.free_until;
```

## Going live after testing in test mode

1. Repeat step 1 in live mode.
2. Remove `STRIPE_BILLING_SECRET_KEY`. If you set `STRIPE_BILLING_WEBHOOK_SECRET`, replace it with the live endpoint's or remove it.
3. Clear what the test left behind:
   `UPDATE account_subscriptions SET stripe_customer_id = NULL, stripe_subscription_id = NULL, status = NULL, trial_ends_at = NULL, period_ends_at = NULL, cancels_at_period_end = false, past_due_since = NULL, trial_used = false, stripe_read_at = NULL;`
   Only before the first real subscriber.
4. Set the live `stripe_price_id`.
5. `UPDATE billing_settings SET paywall_on = true;`

To undo: `UPDATE billing_settings SET paywall_on = false;`. Everyone is let back in at once. Subscriptions keep charging until cancelled in Stripe.
