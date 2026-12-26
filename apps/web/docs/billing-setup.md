# The TradePals subscription

One plan, **£19 a month + VAT**, with a 14-day trial and a card up front (founder decision, 26 December 2026). It replaces the September packages, which never went live.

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
| `charge_vat` | `true` | Must be `false` if TradePals isn't VAT registered |
| `grace_days` | 7 | Days of access after a failed payment |
| `block_certificates_in_db` | `false` | See the phone app note above |

## Set it up

Do all of this in Stripe **test mode** first, then again in live mode.

### 1. Stripe

- **Product:** "TradePals", £19.00 GBP, monthly. Tax behaviour *exclusive* if VAT is added on top. Copy the `price_...` id.
- **VAT:** if VAT registered, add the UK registration under Tax. If not, set `charge_vat = false`; an unregistered business can't charge VAT.
- **Customer portal:** allow updating the card, viewing invoices and cancelling.
- **Failed payments** (Billing → Revenue recovery): after the last retry, cancel the subscription or mark it unpaid.
- **Webhook endpoint:** `https://rlvypiebdocvcqitdcmf.supabase.co/functions/v1/billing-webhook`, with exactly these events:
  `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`.
  Copy its `whsec_...` secret. Leave the existing `stripe-webhook` endpoint alone.

### 2. Supabase, in this order

1. Apply `20261226120000_subscription_paywall.sql`.
2. Set the secrets:

   | Secret | Value |
   |---|---|
   | `STRIPE_BILLING_WEBHOOK_SECRET` | The new endpoint's `whsec_...` |
   | `STRIPE_BILLING_SECRET_KEY` | Test mode only: a test key. Unset = the live `STRIPE_SECRET_KEY` is used |
   | `BILLING_APP_ORIGIN` | Optional. Defaults to `https://app.tradepals.co` |

3. Deploy `billing` (JWT check on), `billing-webhook` (JWT check **off**, Stripe signs it) and `delete-account` (JWT check on; it now cancels the subscription first).
4. `UPDATE billing_settings SET stripe_price_id = 'price_...';`

## Sign-off test

`paywall_on` applies to every account on the database. To test on production data without locking anyone out, give existing accounts free access first (below), then switch on, then test with a new account.

1. New account → dashboard sends you to `/subscribe`.
2. Subscribe with `4242 4242 4242 4242` → the dashboard opens.
3. Failed payment: in Stripe, switch the customer to `4000 0000 0000 0341` and end the trial → the banner appears, still open.
4. Cancel → locked. A portal cancellation at period end only locks when the period ends, so for this test cancel **immediately** from the Stripe dashboard.

## Existing accounts

`free_until` gives an account free access until a date, or for good with `'infinity'`:

```sql
-- Every current owner account, for good. Use a date instead for a notice period.
INSERT INTO account_subscriptions (account_id, free_until)
SELECT id, 'infinity' FROM electricians WHERE account_owner_id IS NULL OR account_owner_id = id
ON CONFLICT (account_id) DO UPDATE SET free_until = EXCLUDED.free_until;
```

## Going live

1. Repeat step 1 in live mode.
2. Remove `STRIPE_BILLING_SECRET_KEY`, and put the live endpoint's secret in `STRIPE_BILLING_WEBHOOK_SECRET`.
3. Clear what the test left behind:
   `UPDATE account_subscriptions SET stripe_customer_id = NULL, stripe_subscription_id = NULL, status = NULL, trial_ends_at = NULL, period_ends_at = NULL, cancels_at_period_end = false, past_due_since = NULL, trial_used = false, stripe_read_at = NULL;`
   Only before the first real subscriber.
4. Set the live `stripe_price_id`.
5. Update the website and terms, which still say TradePals is free with no subscription.
6. `UPDATE billing_settings SET paywall_on = true;`

To undo: `UPDATE billing_settings SET paywall_on = false;`. Everyone is let back in at once. Subscriptions keep charging until cancelled in Stripe.
