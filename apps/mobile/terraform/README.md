# Terraform — TradePals (SPT-98)

Reproducible environment bootstrap for TradePals. One source of truth for everything that *can* be expressed as code: Supabase project metadata, edge function secrets, Stripe webhook endpoints, DNS.

> **Scope reminder:** Supabase's official Terraform provider does **not** cover RLS policies, edge function code, Auth provider config, or custom email templates. Those live in `supabase/migrations/`, `supabase/functions/`, and the Supabase dashboard respectively. The bootstrap **Makefile** glues Terraform together with the `supabase` CLI so a `make bootstrap ENV=staging` actually leaves you with a working environment.

---

## Layout

```
terraform/
├── README.md                       — this file
├── providers.tf                    — required providers + version pins
├── modules/
│   ├── supabase-project/           — project + edge fn secrets
│   └── stripe-webhook/             — webhook endpoint registration
└── envs/
    ├── staging/
    │   ├── main.tf                 — staging-specific composition
    │   └── terraform.tfvars.example
    └── prod/
        ├── main.tf                 — prod-specific composition
        └── terraform.tfvars.example
```

---

## State storage

Backend: **Supabase-managed Postgres** (we already pay for it). Each environment has its own state, stored in the *prod* Supabase project under a dedicated `terraform_state` schema with row-level locking via the `pg` backend.

> Yes, the prod Supabase project owns the state for *both* envs. Trade-off: bootstrapping prod from scratch is harder, but it removes a separate paid backend (S3 + DynamoDB) and keeps state inside infra you already control. Document this in your DR plan.

`backend.tf` per env:
```hcl
terraform {
  backend "pg" {
    conn_str = "postgres://terraform_user:<pwd>@<prod-ref>.supabase.co:5432/postgres?sslmode=require"
    schema_name = "tf_state_staging"  # or tf_state_prod
  }
}
```

---

## Bootstrap

```bash
# Staging from zero. Requires .env.staging filled in (see ../STAGING.md).
make bootstrap ENV=staging

# Prod (only after staging has been validated).
make bootstrap ENV=prod
```

What `bootstrap` does:
1. `terraform -chdir=terraform/envs/$ENV init`
2. `terraform -chdir=terraform/envs/$ENV apply -auto-approve` — creates the Supabase project, sets secrets, registers the Stripe webhook.
3. `supabase link --project-ref <output from terraform>`
4. `supabase db push --linked` — apply migrations.
5. `for fn in supabase/functions/*; do supabase functions deploy $(basename $fn) ...; done`
6. `SUPABASE_URL=<output> ./scripts/smoke-test.sh`

---

## Required env / credentials

| Variable | Purpose | Where to get it |
|---|---|---|
| `SUPABASE_ACCESS_TOKEN` | Supabase provider auth | https://supabase.com/dashboard/account/tokens |
| `SUPABASE_ORG_ID` | Org ref the new projects belong to | Supabase dashboard URL |
| `STRIPE_API_KEY` | Stripe provider auth (LIVE for prod env, TEST for staging) | https://dashboard.stripe.com/apikeys |
| `CLOUDFLARE_API_TOKEN` | DNS records for custom domains (optional) | https://dash.cloudflare.com/profile/api-tokens |

Plus the per-env `terraform.tfvars` (copy from `.example`) — secrets that get baked into edge functions.

---

## What stays manual (dashboard-only)

- RLS policies → `supabase/migrations/`
- Edge function code → `supabase/functions/` + the `make` step that deploys them
- Auth provider config (Apple/Google sign-in) → Supabase dashboard
- Email templates → Supabase dashboard
- Stripe Connect onboarding flows → Stripe dashboard

Anything *secret-shaped* or *URL-shaped* should go through Terraform.

---

## Day-2 changes

```bash
# Edit modules/ or envs/<env>/main.tf, then:
terraform -chdir=terraform/envs/staging plan
terraform -chdir=terraform/envs/staging apply
```

If a change is to secrets / webhook URLs / DNS, it **must** go through this flow — not the dashboard. The drift detector (`terraform plan` shows non-empty diff) is your alarm bell.

---

## Related

- SPT-80 (parent — code-side env-aware Stripe webhook)
- SPT-97 (staging Supabase project — must be validated manually first; this Terraform replicates it from code)
