// SPT-191 — return the Xero OAuth authorize URL for the current
// signed-in electrician. Mirrors freeagent-auth-url.
//
// The returned URL is opened by the mobile app in an in-app
// WebBrowser auth session; Xero's login + consent screens land back
// on the xero-oauth-callback edge function via the redirect_uri the
// caller registered with Xero.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

const XERO_AUTHORIZE = 'https://login.xero.com/identity/connect/authorize';
const CLIENT_ID = Deno.env.get('XERO_CLIENT_ID') ?? '';

// SPT-191 — scopes for Xero OAuth 2.
//
// Xero rolled out granular scopes in March 2026: apps created after
// that date can no longer use `accounting.transactions` (which
// previously covered invoices + bills + payments). The transactions
// scope is split into `accounting.invoices` (POST /Invoices for
// ACCREC + ACCPAY) and `accounting.payments` (POST /Payments). Other
// scopes (contacts, settings) didn't split. Write scopes imply read,
// so we don't need separate `.read` variants for capabilities we
// also write to.
const SCOPES = [
  // OIDC trio (always required)
  'openid',
  'profile',
  'email',
  // Refresh tokens — without this, no refresh_token comes back
  'offline_access',
  // Read+write contacts (ensureContact)
  'accounting.contacts',
  // Read+write invoices for both ACCREC (sales) and ACCPAY (bills)
  'accounting.invoices',
  // Read+write payments (markInvoicePaid posts a Payment)
  'accounting.payments',
  // Read-only settings — covers GET /Organisation for fetchConnectedCompany.
  // We don't need write access to org settings, so .read keeps the
  // permission scope small.
  'accounting.settings.read',
].join(' ');

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return jsonResponse(401, { error: 'missing_auth' });

  // Identify the electrician via their JWT (round-tripped through OAuth state).
  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData?.user) {
    return jsonResponse(401, { error: 'invalid_session' });
  }
  const electricianId = userData.user.id;

  if (!CLIENT_ID) {
    // 200-with-error so the supabase-js client can read the body
    // (a non-2xx wraps as FunctionsHttpError and swallows the JSON,
    // making the user-facing alert useless).
    return jsonResponse(200, {
      ok: false,
      error: 'xero_not_configured',
      detail: 'XERO_CLIENT_ID env var is unset on this Supabase project. Register a Xero app at developer.xero.com and run `supabase secrets set XERO_CLIENT_ID=... XERO_CLIENT_SECRET=...`.',
    });
  }

  const redirectUri = `${supabaseUrl}/functions/v1/xero-oauth-callback`;
  const url = new URL(XERO_AUTHORIZE);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', CLIENT_ID);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', SCOPES);
  url.searchParams.set('state', electricianId);

  return jsonResponse(200, {
    url: url.toString(),
  });
});
