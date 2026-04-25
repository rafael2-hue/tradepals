# SPT-98 — Required providers + version pins for the TradePals Terraform.
# Each environment under envs/<env>/ inherits these via terraform_required_providers.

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

    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 4.40"
    }
  }
}
