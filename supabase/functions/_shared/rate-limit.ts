// SPT-275 — shared rate-limit helper for edge functions.
//
// Each guarded endpoint calls `enforceRateLimit(req, admin, ...)` near
// the top of its handler. The helper extracts the caller's IP from
// the request headers, calls the `check_and_consume_rate_limit` RPC
// (Postgres-backed sliding window — see migration 034), and either
// returns `{ ok: true }` letting the handler proceed, or
// `{ ok: false, response }` with a pre-built 429.

import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

function getClientIp(req: Request): string {
  // Supabase edge functions sit behind Cloudflare-style proxies.
  // cf-connecting-ip is the canonical single-IP header; x-forwarded-for
  // is the comma-separated chain (left-most = original client). Either
  // way, fall back to 'unknown' so the limiter still works (everyone
  // unknown shares one bucket — accepts the trade-off of slightly
  // tighter limits during weird proxy setups).
  return (
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  );
}

export async function enforceRateLimit(
  req: Request,
  admin: SupabaseClient,
  endpoint: string,
  windowSeconds: number,
  maxRequests: number,
  corsHeaders: Record<string, string> = {},
): Promise<{ ok: true } | { ok: false; response: Response }> {
  const ip = getClientIp(req);
  const bucketKey = `ip:${ip}`;

  const { data: allowed, error } = await admin.rpc('check_and_consume_rate_limit', {
    p_bucket_key: bucketKey,
    p_endpoint: endpoint,
    p_window_seconds: windowSeconds,
    p_max_requests: maxRequests,
  });

  if (error) {
    // Fail-open on RPC errors — better to let the request through
    // than 500 every caller because rate_limit_events is unhappy. The
    // error logs land in Supabase function logs for triage.
    console.warn(`[rate-limit:${endpoint}] RPC error, allowing request:`, error.message);
    return { ok: true };
  }

  if (allowed === false) {
    return {
      ok: false,
      response: new Response(
        JSON.stringify({ ok: false, error: 'Too many requests. Please try again in a moment.' }),
        {
          status: 429,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
            'Retry-After': String(windowSeconds),
          },
        },
      ),
    };
  }

  return { ok: true };
}
