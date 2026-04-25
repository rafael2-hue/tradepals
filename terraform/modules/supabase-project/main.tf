# SPT-98 — Supabase project + edge function secrets.
#
# Note: this module owns project metadata and secrets only. Schema
# (migrations) and edge function code are deployed via the supabase
# CLI from the Makefile bootstrap target.

terraform {
  required_providers {
    supabase = {
      source  = "supabase/supabase"
      version = "~> 1.4"
    }
  }
}

variable "name" {
  type        = string
  description = "Project name (e.g. tradepals-staging)"
}

variable "organization_id" {
  type        = string
  description = "Supabase org ref the project will be created under"
}

variable "region" {
  type        = string
  default     = "eu-west-2"
  description = "Supabase region — pin to London for GDPR + UK-first market"
}

variable "db_password" {
  type        = string
  sensitive   = true
  description = "Initial Postgres superuser password"
}

variable "edge_function_secrets" {
  type = object({
    stripe_secret_key      = string
    stripe_webhook_secret  = string
    resend_api_key         = string
    gemini_api_key         = string
    payouts_cron_secret    = string
  })
  sensitive   = true
  description = "Edge function secrets — written via supabase_settings"
}

resource "supabase_project" "this" {
  name             = var.name
  organization_id  = var.organization_id
  region           = var.region
  database_password = var.db_password

  lifecycle {
    # Never destroy a Supabase project from a `terraform destroy` —
    # too easy to nuke production by accident. Manual delete via dashboard.
    prevent_destroy = true
  }
}

# Edge function secrets. The supabase provider exposes a generic settings
# resource — each secret is a key under it. Adjust the resource name to
# match the provider's current schema if version 1.5+ renames it.
resource "supabase_settings" "edge_secrets" {
  project_ref = supabase_project.this.id

  api = jsonencode({
    # Mirrored to functions at runtime. Keep this list in sync with
    # supabase/functions/_shared/env.ts (or whatever your runtime
    # config helper is).
    STRIPE_SECRET_KEY      = var.edge_function_secrets.stripe_secret_key
    STRIPE_WEBHOOK_SECRET  = var.edge_function_secrets.stripe_webhook_secret
    RESEND_API_KEY         = var.edge_function_secrets.resend_api_key
    GEMINI_API_KEY         = var.edge_function_secrets.gemini_api_key
    PAYOUTS_CRON_SECRET    = var.edge_function_secrets.payouts_cron_secret
  })
}

output "project_ref" {
  value = supabase_project.this.id
}

output "project_url" {
  value = "https://${supabase_project.this.id}.supabase.co"
}

output "anon_key" {
  value     = supabase_project.this.anon_key
  sensitive = true
}

output "service_role_key" {
  value     = supabase_project.this.service_role_key
  sensitive = true
}
