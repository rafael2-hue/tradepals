> **Retired 3 October 2026.** TradePals is pay as you go again (free software, the card fee on invoices paid through the app, and an in-person set-up fee). Nothing below needs setting up; it's kept for reference.

# Taking payment for the packages

Two packages, set in one place: `src/lib/packages.ts`.

| | Certify | Business |
|---|---|---|
| Price | £29 a month + VAT | £59 a month + VAT |
| Certificates | 30 a month | Unlimited |
| What's in it | Capture, every certificate type, tools and calculators, documents. One user. | Everything: Inbox, Schedule, Jobs, Projects, Customers, Quotes, Invoices, Money, Reporting, Team, AI, Integrations. Whole team, no seat fees. |
| Database tier | `starter` | `pro` |

No package (`free`) = a 3-certificate trial of Certify, once packages are switched on.
The 3.9% card fee on invoices paid through the app is unchanged and separate.

## How a sale works

1. The customer signs up at `https://app.tradepals.co/signup`.
2. **Settings → Plan & payments → Choose Certify / Choose Business.**
3. That opens the package's **Stripe Payment Link** with their account id attached. They pay by card, Apple Pay or Google Pay.
4. Stripe sends them back to Plan & payments (`?paid=1`) and tells the `billing-webhook` function, which switches the package on. Usually within seconds.
5. Switching package, updating the card, cancelling and invoices all happen in **Stripe's customer portal** (the **Manage billing** button). Cancelling keeps the package to the end of the month they've paid for.

Nothing to build in between: prices, card details, receipts, VAT, failed-payment retries and emails are Stripe's.

## Selling in person

1. Show them Capture on sample photos: `/demo/capture` needs no account.
2. They sign up on their phone. Takes under a minute.
3. On the same phone: **Settings → Plan & payments → Choose**. Apple Pay makes it two taps.
4. The package is on before you leave. Their first Capture can be the next board you look at together.

A **QR code of the plain Payment Link** works too (Stripe → Payment Link → QR code), for someone who'd rather pay first. The webhook then matches the email they pay with to their account. If they haven't signed up yet, or used a different email, the payment still goes through and you set the package by hand (below).

Tip: turn on **Allow promotion codes** on the Payment Links and make a code (Stripe → Product catalogue → Coupons) for a demo-day discount, e.g. first month half price.

## One-time setup

Do it all in Stripe **test mode** first (step 6), then again in live mode.

### 1. Stripe: two products

Stripe Dashboard → **Product catalogue → Add product**:

- **TradePals Certify**: recurring, monthly, £29.00 GBP.
- **TradePals Business**: recurring, monthly, £59.00 GBP.

**VAT.** If TradePals is VAT registered: set each price's tax behaviour to *exclusive* and switch on Stripe Tax (Settings → Tax), so Stripe adds 20% at checkout and puts it on the receipt. **If it isn't VAT registered, it can't charge VAT:** keep £29 / £59 as the whole price, and take "+ VAT" off the website before selling.

Open each price and copy its id (`price_...`). You'll need both in step 4.

### 2. Stripe: two Payment Links

Each product → **Create payment link**:

- **After payment:** *Don't show confirmation page* → redirect to
  `https://app.tradepals.co/dashboard/settings/billing?paid=1`
- Optional: **Allow promotion codes**.

Copy both links (`https://buy.stripe.com/...`). The app adds `client_reference_id` and the email to them by itself.

### 3. Stripe: the customer portal

Settings → **Billing → Customer portal**:

- Customers can **update payment methods**, **view invoices**, **cancel** (at the end of the billing period).
- **Switch plans:** on, with both products added.
- Under *Customer portal link*, activate it and copy the link (`https://billing.stripe.com/p/login/...`).

### 4. Stripe: the webhook

Developers → **Webhooks → Add endpoint**:

- URL: `https://rlvypiebdocvcqitdcmf.supabase.co/functions/v1/billing-webhook`
- Events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`

Copy its **signing secret** (`whsec_...`). This is a new endpoint. Leave the existing `stripe-webhook` endpoint (invoice payments) as it is.

### 5. Supabase: database, secrets, function

1. **Apply the migration** `apps/mobile/supabase/migrations/20260930120000_packages_billing.sql`: paste it into the SQL editor and run it, or `supabase db push` from the up-to-date mobile repo. It adds the billing columns, stops anyone changing their own package from the app, lets staff see their account's package, and enforces Certify's 30 a month.
2. **Secrets**:
   ```sh
   supabase secrets set \
     STRIPE_BILLING_WEBHOOK_SECRET=whsec_... \
     STRIPE_PRICE_CERTIFY=price_... \
     STRIPE_PRICE_BUSINESS=price_...
   ```
   The function uses the existing `STRIPE_SECRET_KEY`. To test without touching live invoice payments, also set `STRIPE_BILLING_SECRET_KEY=sk_test_...` (remove it when you go live). Several price ids can be listed with commas.
3. **Deploy just this function**:
   ```sh
   supabase functions deploy billing-webhook --no-verify-jwt
   ```
   Don't redeploy the other functions from this monorepo: the copies here are older than the live ones.

### 6. Vercel: the web app

Project → Settings → Environment Variables (Production), then **redeploy**. `NEXT_PUBLIC_*` values are baked in at build time.

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_STRIPE_LINK_CERTIFY` | Certify's Payment Link |
| `NEXT_PUBLIC_STRIPE_LINK_BUSINESS` | Business's Payment Link |
| `NEXT_PUBLIC_STRIPE_BILLING_PORTAL_URL` | The customer portal link |
| `NEXT_PUBLIC_PACKAGES_ENFORCED` | `1`, but only after the test below passes |

Without the links, Plan & payments says online payment isn't switched on yet. Without `NEXT_PUBLIC_PACKAGES_ENFORCED=1`, every account keeps everything, as today.

### 7. Test it (test mode)

1. Sign up a test account. Plan & payments shows **No package yet**.
2. Choose Certify and pay with `4242 4242 4242 4242`, any future date, any CVC.
3. You land back on Plan & payments. Refresh: **Certify**, 0 of 30.
4. Manage billing → switch to Business. Refresh: **Business**, unlimited.
5. Manage billing → cancel → Stripe → the subscription → *Cancel immediately*. Refresh: **No package yet**.
6. In Stripe → Webhooks → the endpoint, every delivery shows `200`. If one shows `500` with "Unknown package price", the price ids in step 5 don't match.

Then repeat steps 1–6 of the setup in live mode and swap in the live values.

### 8. Before switching packages on

Accounts already on `starter` / `pro` (from the old iPhone plans) will keep Certify / Business once packages are enforced. See who they are first:

```sql
select email, subscription_tier, billing_status
from electricians
where subscription_tier <> 'free'
order by email;
```

Everyone else gets the 3-certificate trial and only Capture, Certificates, Tools and Documents until they choose a package.

## Setting a package by hand

For someone paying by bank transfer, a free account you're giving away, or a payment that didn't match an account. In Supabase → **SQL editor**:

```sql
-- 'starter' = Certify, 'pro' = Business, 'free' = no package
update electricians
set subscription_tier = 'pro', billing_status = 'manual'
where email = 'someone@firm.co.uk';
```

Set it on the account **owner**; the team follows. Only the SQL editor (or the webhook) can change it: the app itself is locked out, on purpose.

## What's enforced where

- **Web app** (while `NEXT_PUBLIC_PACKAGES_ENFORCED=1`): the sidebar and pages follow the package; certificates are counted before Capture reads photos and before a certificate is created.
- **Database** (always, once the migration is applied): nobody can change their own package; Certify's 30 a month holds for accounts on the packages (`billing_status` set).
- **Not yet: the iPhone app.** It still has its older plans (Core / Connect / Grow through Apple) and doesn't know about packages. Don't mention buying or prices inside the iPhone app: Apple requires in-app purchase for that. Selling on the web and signing in on the phone is the normal route. If a customer taps *Restore purchases* on the old iPhone paywall, it can reset them to `free`; the next Stripe renewal puts it back, or set it by hand.
