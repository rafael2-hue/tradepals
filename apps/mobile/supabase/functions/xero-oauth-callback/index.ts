// SPT-191 — Xero OAuth 2 redirect handler. Parallel to
// freeagent-oauth-callback. Difference: after exchanging the code
// for tokens, Xero requires us to call /connections to discover
// which tenant(s) the user authorised. We pick the first one in
// phase 1 and stash tenant_id in metadata so subsequent API calls
// can include the `xero-tenant-id` header. A multi-tenant picker
// UI is a phase-2 follow-up if a real user has multiple orgs.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, serviceKey);

const CLIENT_ID = Deno.env.get('XERO_CLIENT_ID')!;
const CLIENT_SECRET = Deno.env.get('XERO_CLIENT_SECRET')!;
const XERO_TOKEN_URL = 'https://identity.xero.com/connect/token';
const XERO_CONNECTIONS = 'https://api.xero.com/connections';

const APP_DEEP_LINK_BASE = 'quotepilot://settings/integrations';

function htmlPage(title: string, body: string, color = '#0d0d0d'): Response {
  return new Response(
    `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${title}</title><meta name="viewport" content="width=device-width, initial-scale=1"/></head><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;color:${color};background:#fafafa;"><div style="max-width:420px;text-align:center;padding:32px;background:#fff;border-radius:16px;border:1px solid #e5e7eb;"><h1 style="margin:0 0 12px;font-size:22px;">${title}</h1><p style="margin:0;color:#52525b;font-size:15px;line-height:1.5">${body}</p></div></body></html>`,
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

function redirectToApp(status: 'ok' | 'error', detail?: string): Response {
  const u = new URL(APP_DEEP_LINK_BASE);
  u.searchParams.set('provider', 'xero');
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
      `Xero reported: ${errorParam}. You can try again from Settings → Integrations.`,
    );
  }
  if (!code || !electricianId) {
    return htmlPage(
      'Missing parameters',
      'The redirect was missing the OAuth code or state. Please try connecting again.',
    );
  }

  const redirectUri = `${supabaseUrl}/functions/v1/xero-oauth-callback`;

  // 1. Exchange the auth code for tokens.
  let tokenJson: any;
  try {
    const basic = btoa(`${CLIENT_ID}:${CLIENT_SECRET}`);
    const tokenRes = await fetch(XERO_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }).toString(),
    });
    tokenJson = await tokenRes.json();
    if (!tokenRes.ok || !tokenJson.access_token) {
      console.error('[xero-oauth] token exchange failed:', tokenJson);
      return redirectToApp('error', 'token_exchange_failed');
    }
  } catch (err) {
    console.error('[xero-oauth] token request threw:', err);
    return redirectToApp('error', 'network');
  }

  // 2. Discover authorised tenants.
  let tenant: { tenantId: string; tenantName: string } | null = null;
  try {
    const conRes = await fetch(XERO_CONNECTIONS, {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        Accept: 'application/json',
      },
    });
    if (!conRes.ok) {
      console.error('[xero-oauth] /connections failed:', conRes.status);
      return redirectToApp('error', 'connections_lookup_failed');
    }
    const cons = await conRes.json();
    const first = (cons ?? [])[0];
    if (!first?.tenantId) {
      return redirectToApp('error', 'no_tenant');
    }
    tenant = { tenantId: first.tenantId, tenantName: first.tenantName };
  } catch (err) {
    console.error('[xero-oauth] /connections threw:', err);
    return redirectToApp('error', 'network');
  }

  const expiresAt = tokenJson.expires_in
    ? new Date(Date.now() + tokenJson.expires_in * 1000).toISOString()
    : null;

  // 3. Persist (upsert) on integrations.
  const { error: upsertError } = await supabase
    .from('integrations')
    .upsert(
      {
        electrician_id: electricianId,
        provider: 'xero',
        access_token: tokenJson.access_token,
        refresh_token: tokenJson.refresh_token ?? null,
        expires_at: expiresAt,
        status: 'connected',
        metadata: {
          tenant_id: tenant.tenantId,
          tenant_name: tenant.tenantName,
          token_type: tokenJson.token_type,
          scope: tokenJson.scope ?? null,
        },
      },
      { onConflict: 'electrician_id,provider' },
    );

  if (upsertError) {
    console.error('[xero-oauth] upsert failed:', upsertError);
    return redirectToApp('error', 'persist_failed');
  }

  return redirectToApp('ok');
});
