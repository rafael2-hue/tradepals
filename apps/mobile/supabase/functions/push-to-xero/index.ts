// SPT-191 — Xero push entry point. Mirrors push-to-freeagent —
// shared pipeline does the heavy lifting; this file just picks the
// adapter.
//
// Activate by:
//   1. Register a Xero app at https://developer.xero.com (OAuth 2.0,
//      'Web app' type).
//   2. Set Supabase secrets:
//        XERO_CLIENT_ID, XERO_CLIENT_SECRET, XERO_LIVE_PUSH=true
//   3. Apply migration that adds xero_* event types to the
//      job_events.type CHECK constraint.

import { xeroAdapter } from '../_shared/accounting/xero.ts';
import { runAccountingPush } from '../_shared/accounting/pipeline.ts';

Deno.serve((req) => runAccountingPush(xeroAdapter, req));
