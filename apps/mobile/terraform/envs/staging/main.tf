# SPT-98 — staging environment composition.
#
# Bootstrap with: make bootstrap ENV=staging
# Day-2 changes: terraform -chdir=terraform/envs/staging plan / apply

terraform {
  required_version = ">= 1.7.0"

  required_providers {
    supabase = {
      source  = "supabase/supabase"
      version = "~> 1.9"
    }
    stripe = {
      source  = "lukasaron/stripe"
      version = "~> 1.9"
    }
  }

  # First-pass bootstrap uses local state. Once staging is validated
  # we move to the pg backend (prod Supabase, tf_state_staging schema).
  # See terraform/README.md for the migration steps.
  # backend "pg" {
  #   schema_name = "tf_state_staging"
  # }
}

variable "supabase_org_id" {
  type        = string
  description = "Supabase organization ref"
}

variable "db_password" {
  type      = string
  sensitive = true
}

variable "stripe_secret_key" {
  type        = string
  sensitive   = true
  description = "Stripe TEST secret key for staging"
}

variable "resend_api_key" {
  type      = string
  sensitive = true
}

variable "gemini_api_key" {
  type      = string
  sensitive = true
}

variable "payouts_cron_secret" {
  type      = string
  sensitive = true
}

variable "create_stripe_webhook" {
  type        = bool
  default     = false
  description = "Set true on the SECOND apply, after the Supabase project exists, to register the Stripe webhook against its URL."
}

provider "stripe" {
  api_key = var.stripe_secret_key
}

# 1. Create the Supabase staging project + seed its edge fn secrets.
#    STRIPE_WEBHOOK_SECRET starts as a placeholder; the second apply
#    (with create_stripe_webhook=true) will overwrite it with the real
#    Stripe-issued signing secret.
module "supabase" {
  source = "../../modules/supabase-project"

  name             = "tradepals-staging"
  organization_id  = var.supabase_org_id
  region           = "eu-west-2"
  db_password      = var.db_password

  edge_function_secrets = merge(
    {
      STRIPE_SECRET_KEY   = var.stripe_secret_key
      RESEND_API_KEY      = var.resend_api_key
      GEMINI_API_KEY      = var.gemini_api_key
      PAYOUTS_CRON_SECRET = var.payouts_cron_secret
    },
    var.create_stripe_webhook ? {
      STRIPE_WEBHOOK_SECRET = module.stripe_webhook[0].webhook_secret
    } : {}
  )
}

# 2. Register the Stripe webhook only after the Supabase project ref
#    is known. Toggle on second apply: `-var create_stripe_webhook=true`.
module "stripe_webhook" {
  source = "../../modules/stripe-webhook"
  count  = var.create_stripe_webhook ? 1 : 0

  supabase_project_url = module.supabase.project_url
  description          = "tradepals-staging — Supabase stripe-webhook fn"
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
  value = var.create_stripe_webhook ? module.stripe_webhook[0].webhook_id : null
}
