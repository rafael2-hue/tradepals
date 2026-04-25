# TradePals — top-level Makefile
# SPT-98 — bootstrap targets that glue Terraform together with the
# supabase CLI so a single command produces a working environment.

.DEFAULT_GOAL := help
SHELL := /usr/bin/env bash

ENV ?= staging
TF_DIR := terraform/envs/$(ENV)

.PHONY: help
help:
	@echo "TradePals make targets:"
	@echo "  make bootstrap ENV=staging   — create env from zero (Terraform + migrations + fn deploy + smoke)"
	@echo "  make bootstrap ENV=prod      — same for prod (after staging validated)"
	@echo "  make tf-plan ENV=staging     — preview Terraform changes"
	@echo "  make tf-apply ENV=staging    — apply Terraform changes"
	@echo "  make migrate ENV=staging     — apply pending migrations"
	@echo "  make deploy-fns ENV=staging  — deploy every edge function"
	@echo "  make smoke ENV=staging       — run scripts/smoke-test.sh against the env"

.PHONY: bootstrap
bootstrap: tf-init tf-apply migrate deploy-fns smoke
	@echo ""
	@echo "✅ $(ENV) bootstrap complete."

.PHONY: tf-init
tf-init:
	terraform -chdir=$(TF_DIR) init

.PHONY: tf-plan
tf-plan:
	terraform -chdir=$(TF_DIR) plan

.PHONY: tf-apply
tf-apply:
	terraform -chdir=$(TF_DIR) apply -auto-approve

.PHONY: tf-output
tf-output:
	@terraform -chdir=$(TF_DIR) output -raw supabase_project_ref

.PHONY: migrate
migrate:
	@REF=$$(terraform -chdir=$(TF_DIR) output -raw supabase_project_ref) && \
	  supabase link --project-ref $$REF && \
	  supabase db push --linked

.PHONY: deploy-fns
deploy-fns:
	@REF=$$(terraform -chdir=$(TF_DIR) output -raw supabase_project_ref) && \
	  for fn in supabase/functions/*/; do \
	    name=$$(basename $$fn); \
	    case "$$name" in _*) continue;; esac; \
	    echo "  • $$name"; \
	    supabase functions deploy $$name --project-ref $$REF; \
	  done

.PHONY: smoke
smoke:
	@URL=$$(terraform -chdir=$(TF_DIR) output -raw supabase_url) && \
	  ANON=$$(terraform -chdir=$(TF_DIR) output -raw supabase_anon_key) && \
	  SUPABASE_URL=$$URL SUPABASE_ANON_KEY=$$ANON ./scripts/smoke-test.sh
