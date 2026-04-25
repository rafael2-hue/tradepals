# SPT-98 — Stripe webhook endpoint pointing at a Supabase edge function.
#
# Output `webhook_secret` should be passed back into the Supabase
# project module's edge_function_secrets so stripe-webhook can verify
# signatures.

terraform {
  required_providers {
    stripe = {
      source  = "lukasaron/stripe"
      version = "~> 1.9"
    }
  }
}

variable "supabase_project_url" {
  type        = string
  description = "https://<ref>.supabase.co — destination for the webhook"
}

variable "description" {
  type        = string
  description = "Human-readable label visible in Stripe dashboard"
}

variable "events" {
  type    = list(string)
  default = [
    "payment_intent.succeeded",
    "payment_intent.payment_failed",
    "checkout.session.completed",
    "charge.refunded",
    "transfer.created",
    "transfer.failed",
  ]
}

resource "stripe_webhook_endpoint" "this" {
  url            = "${var.supabase_project_url}/functions/v1/stripe-webhook"
  description    = var.description
  enabled_events = var.events
}

output "webhook_secret" {
  value     = stripe_webhook_endpoint.this.secret
  sensitive = true
}

output "webhook_id" {
  value = stripe_webhook_endpoint.this.id
}
