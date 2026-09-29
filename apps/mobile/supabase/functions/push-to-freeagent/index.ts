// SPT-154 / SPT-190 — push paid invoices + platform-fee bills to
// FreeAgent on Stripe payment. Now a thin entry point: all FA-specific
// logic lives in supabase/functions/_shared/accounting/freeagent.ts,
// and the dispatcher / event-logging / diag-mode logic lives in
// supabase/functions/_shared/accounting/pipeline.ts.
//
// Adding a new accounting provider (Xero / Sage / QuickBooks) is now:
//   1. New adapter file at _shared/accounting/<provider>.ts
//   2. New edge function at supabase/functions/push-to-<provider>/index.ts
//      that mirrors this file (5 lines: import adapter + run pipeline)
//   3. Migration to extend job_events.type CHECK with <provider>_*
//   4. config.toml entry: verify_jwt = false
//
// Live-push gate: `FREEAGENT_LIVE_PUSH=true` env (per-provider).
//
// Operator-only diag modes (list_unpushed / backfill_invoice_amount /
// recent_events / latest_paid_events) — see _shared/accounting/pipeline.ts
// for auth + behaviour.

import { freeagentAdapter } from '../_shared/accounting/freeagent.ts';
import { runAccountingPush } from '../_shared/accounting/pipeline.ts';

Deno.serve((req) => runAccountingPush(freeagentAdapter, req));
