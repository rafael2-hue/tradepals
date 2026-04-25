# SPT-98 — staging environment composition.
#
# Bootstrap with: make bootstrap ENV=staging
# Day-2 changes: terraform -chdir=terraform/envs/staging plan / apply

terraform {
  required_version = ">= 1.7.0"

  required_providers {
    supabase = {
      source  = "supabase/supabase"
      version = "~> 1.4"
    }
    stripe = {
      source  = "lukasaron/stripe"
      version = "~> 1.9"
    }
  }

  # Backend is the prod Supabase Postgres — see terraform/README.md
  # for the trade-offs. Override conn_str via TF_VAR_* / -backend-config.
  backend "pg" {
    schema_name = "tf_state_staging"
  }
}

variable "supabase_org_id" {
  type        = string
  description = "Supabase organization ref"
}

variable "db_password" {
  type        = string
  sensitive   = true
}

variable "stripe_secret_key" {
  type        = string
  sensitive   = true
  description = "Stripe TEST secret key for staging"
}

variable "resend_api_key" {
  type        = string
  sensitive   = true
}

variable "gemini_api_key" {
  type        = string
  sensitive   = true
}

variable "payouts_cron_secret" {
  type        = string
  sensitive   = true
}

provider "stripe" {
  api_key = var.stripe_secret_key
}

# 1. Create the Supabase staging project (without the webhook secret —
#    Stripe issues that AFTER we know the project URL).
module "supabase" {
  source = "../../modules/supabase-project"

  name             = "tradepals-staging"
  organization_id  = var.supabase_org_id
  region           = "eu-west-2"
  db_password      = var.db_password

  edge_function_secrets = {
    stripe_secret_key     = var.stripe_secret_key
    # Bootstrapped to empty — overwritten by the second apply once the
    # Stripe webhook resource has been created.
    stripe_webhook_secret = ""
    resend_api_key        = var.resend_api_key
    gemini_api_key        = var.gemini_api_key
    payouts_cron_secret   = var.payouts_cron_secret
  }
}

# 2. Register the Stripe webhook — depends on the Supabase project URL.
module "stripe_webhook" {
  source = "../../modules/stripe-webhook"

  supabase_project_url = module.supabase.project_url
  description          = "tradepals-staging — Supabase stripe-webhook fn"
}

# 3. Re-write the secret with the actual webhook signing secret. This is
#    the chicken-and-egg dance: the project must exist to give Stripe a
#    URL, and then the webhook secret must flow back into the project.
#    `apply` twice cleanly — provider 1.5+ exposes a separate
#    `supabase_secret` resource that makes this single-pass.
resource "supabase_settings" "webhook_secret" {
  project_ref = module.supabase.project_ref
  api = jsonencode({
    STRIPE_WEBHOOK_SECRET = module.stripe_webhook.webhook_secret
  })
  depends_on = [module.stripe_webhook]
}

output "supabase_url" {
  value = module.supabase.project_url
}

output "supabase_project_ref" {
  value = module.supabase.project_ref
}

output "supabase_anon_key" {
  value     = module.supabase.anon_key
  sensitive = true
}

output "stripe_webhook_id" {
  value = module.stripe_webhook.webhook_id
}
