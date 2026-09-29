# SPT-98 — Supabase project + edge function secrets.
#
# Note: this module owns project metadata and secrets only. Schema
# (migrations) and edge function code are deployed via the supabase
# CLI from the Makefile bootstrap target.

terraform {
  required_providers {
    supabase = {
      source  = "supabase/supabase"
      version = "~> 1.9"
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
  type = map(string)
  sensitive   = true
  description = "Edge function secrets — name => value. Names must not start with SUPABASE_."
}

resource "supabase_project" "this" {
  name              = var.name
  organization_id   = var.organization_id
  region            = var.region
  database_password = var.db_password

  lifecycle {
    # Never destroy a Supabase project from a `terraform destroy` —
    # too easy to nuke production by accident. Manual delete via dashboard.
    prevent_destroy = true
  }
}

resource "supabase_edge_function_secrets" "this" {
  project_ref = supabase_project.this.id

  secrets = [
    for k, v in var.edge_function_secrets : {
      name  = k
      value = v
    }
  ]
}

# Fetch the project's API keys after creation. v1.9.0 of the provider
# moved these off the project resource and into a data source.
data "supabase_apikeys" "this" {
  project_ref = supabase_project.this.id
  depends_on  = [supabase_project.this]
}

output "project_ref" {
  value = supabase_project.this.id
}

output "project_url" {
  value = "https://${supabase_project.this.id}.supabase.co"
}

output "anon_key" {
  value     = data.supabase_apikeys.this.anon_key
  sensitive = true
}

output "service_role_key" {
  value     = data.supabase_apikeys.this.service_role_key
  sensitive = true
}
