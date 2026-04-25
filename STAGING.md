# Staging — TradePals

This is the runbook for spinning up the dedicated **staging** Supabase project (SPT-97). Today the project at `rlvypiebdocvcqitdcmf` is shared across dev and (future) prod. This document gets us to a separate staging project bound to Stripe **test** keys, so dev/QA touches isolated data.

> **Why this is a runbook, not a script:** creating a Supabase project, registering a Stripe webhook endpoint, and binding edge function secrets each require either dashboard interactions or human-supplied credentials. The script in `scripts/setup-staging.sh` automates everything that *can* be automated; the rest is listed below.

---

## One-time bootstrap

### 1. Create the Supabase project

1. https://supabase.com/dashboard → **New project**.
2. Name: `tradepals-staging`. Region: same as prod (London / `eu-west-2`). Free tier is fine to start.
3. Note the **project ref** (the slug in the URL, e.g. `xyz1234567abcdef`).
4. From the project's API settings, copy:
   - `Project URL` → `STAGING_SUPABASE_URL`
   - `anon (public) key` → `STAGING_SUPABASE_ANON_KEY`
   - `service_role key` → `STAGING_SUPABASE_SERVICE_KEY` (keep secret — used only by the script)

### 2. Fill in `.env.staging`

```bash
cp .env.staging.example .env.staging
# Edit .env.staging — paste in the Supabase URL/anon key + Stripe TEST keys.
```

### 3. Run the bootstrap script

```bash
./scripts/setup-staging.sh
```

The script will:
- Apply every migration in `supabase/migrations/` to the staging project (in order).
- Deploy every function in `supabase/functions/` to the staging project.
- Set the edge function secrets from `.env.staging` (Stripe test keys, Resend, Gemini).

### 4. Register the Stripe test-mode webhook

1. https://dashboard.stripe.com → **Developers → Webhooks** → **Add endpoint**.
2. URL: `https://<staging-project-ref>.supabase.co/functions/v1/stripe-webhook`
3. Events to listen for: `payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.refunded`, `checkout.session.completed`.
4. Copy the signing secret (`whsec_...`) → set as `STRIPE_WEBHOOK_SECRET_TEST` in the staging project's edge function secrets:
   ```
   supabase secrets set STRIPE_WEBHOOK_SECRET_TEST=whsec_... --project-ref <staging-ref>
   ```

### 5. Build the app pointing at staging

```bash
EXPO_PUBLIC_ENV=staging npx expo run:ios
```

The `EnvBanner` component should render a **STAGING** strip across the top of the app so anyone testing knows they aren't on prod.

### 6. Smoke test

```bash
SUPABASE_URL=$STAGING_SUPABASE_URL ./scripts/smoke-test.sh
```

Must exit 0 against both the prod URL *and* the staging URL.

---

## Acceptance (per ticket)

- [ ] `tradepals-staging` Supabase project exists with the full schema.
- [ ] Every edge function deployed and returning non-404 on staging.
- [ ] A staging build of the app points to it, shows the `STAGING` banner, and completes a full signup → quote → invoice → payment (test card) → refund loop without touching prod data.
- [ ] Smoke test exits 0 on both prod and staging URLs.

---

## Ongoing operations

- **Adding a new migration:** `supabase db push --project-ref <staging-ref>` — apply to staging first, then prod after at least one full QA pass.
- **Editing an edge function:** `supabase functions deploy <fn> --project-ref <staging-ref>` — same staging-first rule.
- **Rotating secrets:** edit `.env.staging`, re-run the secrets-only step from `setup-staging.sh`.

## Related

- SPT-80 — code-side env-aware Stripe webhook (already shipped).
- SPT-98 — Terraform replacement for steps 1, 4, and the secret-set commands (in progress).
