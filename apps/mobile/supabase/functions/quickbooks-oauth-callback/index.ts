// SPT-155 — QuickBooks OAuth 2 redirect handler. Parallel to
// xero-oauth-callback. Difference: QBO sends a `realmId` query
// parameter alongside `code` — this is the QuickBooks Company ID
// for the org the user just authorised. We stash it in
// `integrations.metadata.realm_id` so subsequent API calls can
// route to the right /v3/company/{realmId}/<resource> endpoint.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, serviceKey);

const CLIENT_ID = Deno.env.get('QUICKBOOKS_CLIENT_ID')!;
const CLIENT_SECRET = Deno.env.get('QUICKBOOKS_CLIENT_SECRET')!;
const QBO_TOKEN_URL =
  Deno.env.get('QUICKBOOKS_TOKEN_URL') ??
  'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';
const QBO_API_BASE =
  Deno.env.get('QUICKBOOKS_API_BASE') ??
  'https://sandbox-quickbooks.api.intuit.com';

const APP_DEEP_LINK_BASE = 'quotepilot://settings/integrations';

function htmlPage(title: string, body: string, color = '#0d0d0d'): Response {
  return new Response(
    `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${title}</title><meta name="viewport" content="width=device-width, initial-scale=1"/></head><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;color:${color};background:#fafafa;"><div style="max-width:420px;text-align:center;padding:32px;background:#fff;border-radius:16px;border:1px solid #e5e7eb;"><h1 style="margin:0 0 12px;font-size:22px;">${title}</h1><p style="margin:0;color:#52525b;font-size:15px;line-height:1.5">${body}</p></div></body></html>`,
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

function redirectToApp(status: 'ok' | 'error', detail?: string): Response {
  const u = new URL(APP_DEEP_LINK_BASE);
  u.searchParams.set('provider', 'quickbooks');
  u.searchParams.set('status', status);
  if (detail) u.searchParams.set('detail', detail);
  return new Response(null, { status: 302, headers: { Location: u.toString() } });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const electricianId = url.searchParams.get('state');
  const realmId = url.searchParams.get('realmId');
  const errorParam = url.searchParams.get('error');

  if (errorParam) {
    return htmlPage(
      'Connection cancelled',
      `QuickBooks reported: ${errorParam}. You can try again from Settings → Integrations.`,
    );
  }
  if (!code || !electricianId || !realmId) {
    return htmlPage(
      'Missing parameters',
      'The redirect was missing the OAuth code, state, or realmId. Please try connecting again.',
    );
  }

  const redirectUri = `${supabaseUrl}/functions/v1/quickbooks-oauth-callback`;

  // Exchange the auth code for tokens. QBO uses HTTP Basic auth
  // (client_id:client_secret) on the token endpoint, same shape
  // as Xero.
  let tokenJson: any;
  try {
    const basic = btoa(`${CLIENT_ID}:${CLIENT_SECRET}`);
    const tokenRes = await fetch(QBO_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }).toString(),
    });
    tokenJson = await tokenRes.json();
    if (!tokenRes.ok || !tokenJson.access_token) {
      console.error('[quickbooks-oauth] token exchange failed:', tokenJson);
      return redirectToApp('error', 'token_exchange_failed');
    }
  } catch (err) {
    console.error('[quickbooks-oauth] token request threw:', err);
    return redirectToApp('error', 'network');
  }

  // Look up the company name so we can show it on the Settings row
  // (parallel to Xero's tenant_name capture).
  let companyName: string | null = null;
  try {
    const cRes = await fetch(
      `${QBO_API_BASE}/v3/company/${realmId}/companyinfo/${realmId}`,
      {
        headers: {
          Authorization: `Bearer ${tokenJson.access_token}`,
          Accept: 'application/json',
        },
      },
    );
    if (cRes.ok) {
      const cJson = await cRes.json();
      companyName = cJson?.CompanyInfo?.CompanyName ?? null;
    }
  } catch {
    /* non-fatal */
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
        provider: 'quickbooks',
        access_token: tokenJson.access_token,
        refresh_token: tokenJson.refresh_token ?? null,
        expires_at: expiresAt,
        status: 'connected',
        metadata: {
          realm_id: realmId,
          company_name: companyName,
          api_base: QBO_API_BASE,
          token_type: tokenJson.token_type,
          scope: tokenJson.scope ?? null,
        },
      },
      { onConflict: 'electrician_id,provider' },
    );

  if (upsertError) {
    console.error('[quickbooks-oauth] upsert failed:', upsertError);
    return redirectToApp('error', 'persist_failed');
  }

  return redirectToApp('ok');
});
