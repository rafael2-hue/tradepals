# SPT-98 — prod environment composition.
#
# DO NOT touch unless staging has gone through a full apply + smoke-test
# pass. terraform_destroy is locked at the module level (see
# modules/supabase-project — prevent_destroy=true).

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

  backend "pg" {
    schema_name = "tf_state_prod"
  }
}

variable "supabase_org_id" {
  type        = string
}

variable "db_password" {
  type        = string
  sensitive   = true
}

variable "stripe_secret_key" {
  type        = string
  sensitive   = true
  description = "Stripe LIVE secret key for prod"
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

module "supabase" {
  source = "../../modules/supabase-project"

  name             = "tradepals-prod"
  organization_id  = var.supabase_org_id
  region           = "eu-west-2"
  db_password      = var.db_password

  edge_function_secrets = {
    stripe_secret_key     = var.stripe_secret_key
    stripe_webhook_secret = ""
    resend_api_key        = var.resend_api_key
    gemini_api_key        = var.gemini_api_key
    payouts_cron_secret   = var.payouts_cron_secret
  }
}

module "stripe_webhook" {
  source = "../../modules/stripe-webhook"

  supabase_project_url = module.supabase.project_url
  description          = "tradepals-prod — Supabase stripe-webhook fn"
}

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
