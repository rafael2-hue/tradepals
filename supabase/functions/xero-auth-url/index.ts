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

// SPT-191 — scopes Xero needs for read+write to accounting data.
// `openid profile email` are required for OIDC; `offline_access` is
// what makes the refresh_token come back.
const SCOPES = [
  'openid',
  'profile',
  'email',
  'offline_access',
  'accounting.contacts',
  'accounting.transactions',
  'accounting.settings.read',
].join(' ');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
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
