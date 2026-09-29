// SPT-155 — return the QuickBooks OAuth authorize URL for the
// current signed-in electrician. Mirrors freeagent-auth-url +
// xero-auth-url.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

const QBO_AUTHORIZE = 'https://appcenter.intuit.com/connect/oauth2';
const CLIENT_ID = Deno.env.get('QUICKBOOKS_CLIENT_ID') ?? '';

// Intuit's accounting scope grants read+write to the QBO Accounting
// API. com.intuit.quickbooks.payment is for the separate Payments
// API (we don't use it). openid + email + profile come back by
// default for any OIDC scope.
const SCOPES = ['com.intuit.quickbooks.accounting'].join(' ');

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

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData?.user) {
    return jsonResponse(200, { ok: false, error: 'invalid_session' });
  }
  const electricianId = userData.user.id;

  if (!CLIENT_ID) {
    return jsonResponse(200, {
      ok: false,
      error: 'quickbooks_not_configured',
      detail:
        'QUICKBOOKS_CLIENT_ID env var is unset on this Supabase project. Register an Intuit app at developer.intuit.com and run `supabase secrets set QUICKBOOKS_CLIENT_ID=... QUICKBOOKS_CLIENT_SECRET=...`.',
    });
  }

  const redirectUri = `${supabaseUrl}/functions/v1/quickbooks-oauth-callback`;
  const url = new URL(QBO_AUTHORIZE);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', CLIENT_ID);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', SCOPES);
  url.searchParams.set('state', electricianId);

  return jsonResponse(200, { url: url.toString() });
});
