// SPT-154 — FreeAgent OAuth 2 redirect handler.
//
// Flow:
//   1. Mobile app opens
//      `${FREEAGENT_API}/v2/approve_app?response_type=code&client_id=...&redirect_uri=<this>&state=<electrician_id>`
//      in an in-app browser.
//   2. User logs in to FreeAgent and approves the app.
//   3. FreeAgent redirects here with `?code=...&state=<electrician_id>`.
//   4. We exchange the code for access + refresh tokens at the token
//      endpoint, persist them on `integrations` keyed by (electrician,
//      'freeagent'), then redirect into the app via a deep link
//      (`quotepilot://settings/integrations?provider=freeagent&status=ok`).
//
// The mobile-side WebBrowser session detects that deep link and pops
// the auth flow. SettingsScreen refetches the integration row and
// shows "Connected · {expiry}".
//
// `FREEAGENT_API_BASE` env var lets us point at sandbox during dev
// and production for live customers without a code change.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, serviceKey);

const FREEAGENT_API_BASE =
  Deno.env.get('FREEAGENT_API_BASE') ?? 'https://api.sandbox.freeagent.com';
const CLIENT_ID = Deno.env.get('FREEAGENT_CLIENT_ID')!;
const CLIENT_SECRET = Deno.env.get('FREEAGENT_CLIENT_SECRET')!;

const APP_DEEP_LINK_BASE = 'quotepilot://settings/integrations';

function htmlPage(title: string, body: string, color = '#0d0d0d'): Response {
  return new Response(
    `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${title}</title><meta name="viewport" content="width=device-width, initial-scale=1"/></head><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;color:${color};background:#fafafa;"><div style="max-width:420px;text-align:center;padding:32px;background:#fff;border-radius:16px;border:1px solid #e5e7eb;"><h1 style="margin:0 0 12px;font-size:22px;">${title}</h1><p style="margin:0;color:#52525b;font-size:15px;line-height:1.5">${body}</p></div></body></html>`,
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

function redirectToApp(status: 'ok' | 'error', detail?: string): Response {
  const u = new URL(APP_DEEP_LINK_BASE);
  u.searchParams.set('provider', 'freeagent');
  u.searchParams.set('status', status);
  if (detail) u.searchParams.set('detail', detail);
  return new Response(null, { status: 302, headers: { Location: u.toString() } });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const electricianId = url.searchParams.get('state');
  const errorParam = url.searchParams.get('error');

  if (errorParam) {
    return htmlPage(
      'Connection cancelled',
      `FreeAgent reported: ${errorParam}. You can try again from Settings → Integrations.`,
    );
  }
  if (!code || !electricianId) {
    return htmlPage(
      'Missing parameters',
      'The redirect was missing the OAuth code or state. Please try connecting again.',
    );
  }

  const redirectUri = `${supabaseUrl}/functions/v1/freeagent-oauth-callback`;

  // Exchange the auth code for tokens.
  let tokenJson: any;
  try {
    const tokenRes = await fetch(`${FREEAGENT_API_BASE}/v2/token_endpoint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        redirect_uri: redirectUri,
      }).toString(),
    });
    tokenJson = await tokenRes.json();
    if (!tokenRes.ok || !tokenJson.access_token) {
      console.error('[freeagent-oauth] token exchange failed:', tokenJson);
      return redirectToApp('error', 'token_exchange_failed');
    }
  } catch (err) {
    console.error('[freeagent-oauth] token request threw:', err);
    return redirectToApp('error', 'network');
  }

  const expiresAt = tokenJson.expires_in
    ? new Date(Date.now() + tokenJson.expires_in * 1000).toISOString()
    : null;

  // Persist (upsert) on integrations.
  const { error: upsertError } = await supabase
    .from('integrations')
    .upsert(
      {
        electrician_id: electricianId,
        provider: 'freeagent',
        access_token: tokenJson.access_token,
        refresh_token: tokenJson.refresh_token ?? null,
        expires_at: expiresAt,
        status: 'connected',
        metadata: {
          api_base: FREEAGENT_API_BASE,
          token_type: tokenJson.token_type,
          scope: tokenJson.scope ?? null,
        },
      },
      { onConflict: 'electrician_id,provider' },
    );

  if (upsertError) {
    console.error('[freeagent-oauth] upsert failed:', upsertError);
    return redirectToApp('error', 'persist_failed');
  }

  return redirectToApp('ok');
});
