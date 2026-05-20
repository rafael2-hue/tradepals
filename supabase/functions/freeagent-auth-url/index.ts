// SPT-154 — return the FreeAgent OAuth authorize URL for the current
// user. Keeps `client_id` and `api_base` server-side so we can flip
// sandbox ↔ production via env vars without an app rebuild.
//
// Auth: relies on the gateway's JWT verification (default), so the
// caller is implicitly the signed-in electrician. We extract their
// auth.uid() from the JWT and round-trip it through the OAuth `state`
// param so the callback fn knows whose tokens to write.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const FREEAGENT_API_BASE =
  Deno.env.get('FREEAGENT_API_BASE') ?? 'https://api.sandbox.freeagent.com';
const CLIENT_ID = Deno.env.get('FREEAGENT_CLIENT_ID')!;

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

  // Identify the electrician via their JWT.
  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData?.user) {
    return jsonResponse(401, { error: 'invalid_session' });
  }
  const electricianId = userData.user.id;

  const redirectUri = `${supabaseUrl}/functions/v1/freeagent-oauth-callback`;
  const url = new URL(`${FREEAGENT_API_BASE}/v2/approve_app`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', CLIENT_ID);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', electricianId);

  return jsonResponse(200, {
    url: url.toString(),
    api_base: FREEAGENT_API_BASE,
  });
});
