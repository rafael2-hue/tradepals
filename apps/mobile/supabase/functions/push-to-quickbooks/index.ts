// SPT-155 / QuickBooks push entry point. Mirrors push-to-freeagent /
// push-to-xero — shared pipeline does the heavy lifting; this file
// just picks the adapter.
//
// Activate by:
//   1. Register an Intuit app at https://developer.intuit.com (OAuth 2.0).
//   2. Set Supabase secrets:
//        QUICKBOOKS_CLIENT_ID, QUICKBOOKS_CLIENT_SECRET, QUICKBOOKS_LIVE_PUSH=true
//   3. Migration 028 already extends job_events.type CHECK with
//      quickbooks_* event types — no extra migration needed.

import { quickbooksAdapter } from '../_shared/accounting/quickbooks.ts';
import { runAccountingPush } from '../_shared/accounting/pipeline.ts';

Deno.serve((req) => runAccountingPush(quickbooksAdapter, req));
