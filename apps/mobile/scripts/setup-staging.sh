#!/usr/bin/env bash
# SPT-97 — bootstrap the tradepals-staging Supabase project from a
# freshly-created project ref. See STAGING.md for the manual steps
# that need to happen first (project creation, .env.staging fill-in).
#
# Usage:
#   ./scripts/setup-staging.sh
#
# Requires:
#   - supabase CLI (`brew install supabase/tap/supabase`)
#   - Logged in: `supabase login`
#   - .env.staging filled in (copy from .env.staging.example)

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$ROOT/.env.staging"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "❌ $ENV_FILE not found. Copy .env.staging.example to .env.staging and fill in real values."
  exit 1
fi

# shellcheck disable=SC1090
set -a
source "$ENV_FILE"
set +a

: "${SUPABASE_PROJECT_REF:?SUPABASE_PROJECT_REF must be set in .env.staging}"
: "${STRIPE_SECRET_KEY:?STRIPE_SECRET_KEY must be set in .env.staging}"
: "${GEMINI_API_KEY:?GEMINI_API_KEY must be set in .env.staging}"
: "${RESEND_API_KEY:?RESEND_API_KEY must be set in .env.staging}"

REF="$SUPABASE_PROJECT_REF"

echo "→ Linking local supabase config to staging project ($REF)..."
supabase link --project-ref "$REF"

echo "→ Applying migrations to staging..."
supabase db push --linked

echo "→ Setting edge function secrets..."
supabase secrets set \
  STRIPE_SECRET_KEY="$STRIPE_SECRET_KEY" \
  GEMINI_API_KEY="$GEMINI_API_KEY" \
  RESEND_API_KEY="$RESEND_API_KEY" \
  --project-ref "$REF"

echo "→ Deploying every edge function to staging..."
for fn in "$ROOT"/supabase/functions/*/; do
  name="$(basename "$fn")"
  # Skip any private/_shared dirs by convention.
  [[ "$name" == _* ]] && continue
  echo "  • $name"
  supabase functions deploy "$name" --project-ref "$REF"
done

echo ""
echo "✅ Bootstrap complete."
echo ""
echo "Remaining manual steps (see STAGING.md §4-6):"
echo "  1. Register the Stripe TEST webhook endpoint in Stripe dashboard."
echo "  2. Set STRIPE_WEBHOOK_SECRET_TEST via 'supabase secrets set ... --project-ref $REF'."
echo "  3. Build the app with EXPO_PUBLIC_ENV=staging and verify the STAGING banner."
echo "  4. Run scripts/smoke-test.sh against the staging URL."
