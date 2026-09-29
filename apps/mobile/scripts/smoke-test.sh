#!/usr/bin/env bash
# SPT-80 — post-deploy smoke test. Hits each critical edge function
# and key REST endpoints. Run after every secret swap, function deploy,
# or environment change. Exits non-zero on any failure so CI can gate.
#
# Required env vars:
#   SUPABASE_URL          — https://<project>.supabase.co
#   SUPABASE_ANON_KEY     — anon/public key
#   SUPABASE_SERVICE_KEY  — service-role key (for schema probes; optional)
#
# Usage:
#   ./scripts/smoke-test.sh
#   SUPABASE_URL=... SUPABASE_ANON_KEY=... ./scripts/smoke-test.sh

set -euo pipefail

: "${SUPABASE_URL:?SUPABASE_URL required}"
: "${SUPABASE_ANON_KEY:?SUPABASE_ANON_KEY required}"

fail=0
pass=0

ok()   { echo "  ✓ $1"; pass=$((pass + 1)); }
bad()  { echo "  ✗ $1" >&2; fail=$((fail + 1)); }
step() { echo; echo "── $1 ──"; }

# ── 1. Edge functions exist (not 404) ─────────────────────────────────
step "Edge functions deployed"
for fn in send-verification-email send-invoice send-referral claim-invite capture-payment stripe-webhook issue-payouts; do
  code=$(curl -s -o /dev/null -w '%{http_code}' -X POST \
    -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
    -H "Content-Type: application/json" \
    -d '{}' \
    "$SUPABASE_URL/functions/v1/$fn")
  if [[ "$code" == "404" ]]; then
    bad "$fn — NOT DEPLOYED (404)"
  else
    ok "$fn — reachable (HTTP $code)"
  fi
done

# ── 2. send-verification-email end-to-end (should return success:true) ─
step "send-verification-email sends a real email"
resp=$(curl -s -X POST \
  -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"email":"smoketest+discard@tradepals.co","code":"000000"}' \
  "$SUPABASE_URL/functions/v1/send-verification-email")
if echo "$resp" | grep -q '"success":true'; then
  ok "send-verification-email returned success:true"
else
  bad "send-verification-email returned: $resp"
fi

# ── 3. Critical tables exist with expected columns ────────────────────
if [[ -n "${SUPABASE_SERVICE_KEY:-}" ]]; then
  step "Critical schema columns"
  probe() {
    local table="$1" col="$2"
    local out
    out=$(curl -s "$SUPABASE_URL/rest/v1/$table?select=$col&limit=1" \
      -H "apikey: $SUPABASE_SERVICE_KEY" \
      -H "Authorization: Bearer $SUPABASE_SERVICE_KEY")
    if echo "$out" | grep -q '"code":"42703"'; then
      bad "$table.$col — missing (42703)"
    else
      ok "$table.$col"
    fi
  }
  probe electricians verification_status
  probe electricians stripe_charges_enabled
  probe jobs payout_eligible_at
  probe jobs stripe_payment_intent_id
  probe referrals payout_amount_pence
  probe job_events type
  probe pending_invites invite_token
else
  echo
  echo "(skipping schema probes — SUPABASE_SERVICE_KEY not set)"
fi

# ── Summary ─────────────────────────────────────────────────────────
echo
echo "────────────────────────"
echo "passed: $pass"
echo "failed: $fail"
echo "────────────────────────"
exit "$fail"
