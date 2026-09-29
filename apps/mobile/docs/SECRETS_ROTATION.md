# Secrets Rotation Runbook — TradePals

Follow this every time you rotate a secret (JWT, Stripe, Supabase
service-role, Resend, Gemini) or swap between Stripe test and live
modes. Skipping steps has broken prod before (SPT-75 JWT rotation,
Stripe webhook endpoint missing after a key swap) — don't skip.

---

## 1. JWT / Supabase Anon + Service-Role Key Rotation

1. **Rotate in Supabase Dashboard** → Settings → API → "Roll JWT secret".
2. **Update app env** — edit `.env` with the new `EXPO_PUBLIC_SUPABASE_ANON_KEY`, then run a fresh `eas build` (or local rebuild). Old clients will break until updated.
3. **Update edge function secrets** — `SUPABASE_SERVICE_ROLE_KEY` is auto-injected by Supabase, but any hardcoded references in CI or other services need updating.
4. **Force client re-auth** — in the Dashboard → Auth → "Sign out all users". Old refresh tokens become invalid.
5. **Run the smoke test** — `./scripts/smoke-test.sh`. Must exit 0 before you close the rotation ticket.

## 2. Stripe Secret Key Rotation (test ↔ live switch, or rotate in place)

1. **Do NOT delete the old webhook endpoint** in Stripe until the new one is verified working. Parallel endpoints during rotation is safe because SPT-80 lets the edge fn accept multiple signing secrets.
2. **Add the new webhook endpoint** in Stripe Dashboard → Developers → Webhooks → "Add endpoint".
   - URL: `https://rlvypiebdocvcqitdcmf.supabase.co/functions/v1/stripe-webhook`
   - Events: `checkout.session.completed`, `payment_intent.succeeded`, `charge.refunded`, `account.updated`
3. **Copy the new signing secret** (`whsec_...`).
4. **Set the appropriate Supabase secret** based on mode:
   - Live mode → `supabase secrets set STRIPE_WEBHOOK_SECRET_LIVE=whsec_...`
   - Test mode → `supabase secrets set STRIPE_WEBHOOK_SECRET_TEST=whsec_...`
   - (Legacy single-env: `STRIPE_WEBHOOK_SECRET` — still supported as a fallback.)
5. **Update `STRIPE_SECRET_KEY`** — `supabase secrets set STRIPE_SECRET_KEY=sk_live_... | sk_test_...`
6. **Update client publishable key** — edit `.env` with the new `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY`, rebuild.
7. **Smoke test** — `./scripts/smoke-test.sh`. Trigger a test webhook from the Stripe dashboard to confirm signature verification passes.
8. **Remove the old webhook endpoint** in Stripe only after 24h of clean logs on the new one.

## 3. Resend API Key Rotation

1. Revoke old key in Resend → API Keys.
2. Create a new key with **"Sending access"**.
3. `supabase secrets set RESEND_API_KEY=re_...`
4. Smoke test signup — should produce the TradePals branded 6-digit verification email in the inbox, not the in-app fallback.

## 4. PAYOUTS_CRON_SECRET Rotation

The daily payouts cron calls `issue-payouts` with an `x-cron-secret`
header. The secret has **two** places it needs to match:

1. The edge function's secret (`PAYOUTS_CRON_SECRET` env var)
2. The `cron.job` definition stored in Postgres

`alter database postgres set app.payouts_cron_secret = ...` is NOT
permitted on Supabase hosted (42501 permission denied). So the secret
is embedded directly into the cron job body. `cron.job` is not exposed
via PostgREST, so only DB admins can read it — acceptable.

**To rotate:**

```bash
# 1. Generate + set on the edge function side
NEW_SECRET=$(openssl rand -hex 32)
supabase secrets set PAYOUTS_CRON_SECRET=$NEW_SECRET
echo "$NEW_SECRET"   # copy this
```

Then in the Supabase Dashboard → SQL Editor, paste (with the new secret
substituted):

```sql
do $$
begin
  perform cron.unschedule('tradepals-daily-payouts');
exception when others then null;
end $$;

select cron.schedule(
  'tradepals-daily-payouts',
  '0 9 * * *',
  $schedule$
  select net.http_post(
    url := 'https://rlvypiebdocvcqitdcmf.supabase.co/functions/v1/issue-payouts',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', '<PASTE_NEW_SECRET_HERE>'
    ),
    body := '{}'::jsonb
  ) as request_id;
  $schedule$
);

select jobid, schedule, active, jobname
from cron.job where jobname = 'tradepals-daily-payouts';
```

**Verify the next run:** wait until after 09:00 UTC then

```sql
select runid, status, return_message, start_time
from cron.job_run_details
where jobid in (select jobid from cron.job where jobname='tradepals-daily-payouts')
order by start_time desc limit 5;
```

`status` must be `succeeded` and `return_message` must include a 200
response. 401s mean the two secrets don't match.

## 5. Gemini API Key Rotation

1. Revoke old key in Google Cloud Console → Credentials.
2. Generate new key, restrict to the Generative Language API.
3. Edge fn secret: `supabase secrets set GEMINI_API_KEY=...`
4. Client env: `EXPO_PUBLIC_GEMINI_API_KEY=...` (edit `.env`, rebuild).
5. Smoke test: create a Manual Quote. Must produce a valid quote payload, not a 503.

---

## Environments

| Env | Supabase project | Stripe mode | Client env var |
|-----|------------------|-------------|----------------|
| Production | `rlvypiebdocvcqitdcmf` | Live | `EXPO_PUBLIC_ENV=production` |
| Staging | *(to be created — tracked under SPT-80 remaining work)* | Test | `EXPO_PUBLIC_ENV=staging` |
| Dev (local) | same as staging | Test | `EXPO_PUBLIC_ENV=development` |

Non-production builds render the `EnvBanner` across the top of the screen so you can't confuse which dataset you're in.

---

## After-rotation checklist

Always run these against the target environment after any rotation:

- [ ] `./scripts/smoke-test.sh` exits 0
- [ ] Signup with a fresh email → TradePals branded code arrives via Resend
- [ ] Create + send an invoice → Stripe Checkout URL generated, customer push delivered
- [ ] Refer a lead to a new email → magic-link email arrives, deep link opens app, `claim-invite` succeeds
- [ ] Trigger a test Stripe event (Dashboard → Webhooks → "Send test webhook") → signature verified, event logged
- [ ] Edge fn logs show no unexpected errors for 10 minutes

If any check fails, **roll back** before touching prod further — don't stack rotations on a failing base.
