// SPT-154 — accounting integration helpers. v1 covers FreeAgent only;
// the same shape is reused for Xero / QuickBooks (SPT-155 umbrella).

import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';

export type IntegrationProvider = 'freeagent' | 'xero' | 'quickbooks' | 'wave';

export type IntegrationStatus = 'connected' | 'broken' | 'disconnected';

export type IntegrationRow = {
  id: string;
  electrician_id: string;
  provider: IntegrationProvider;
  status: IntegrationStatus;
  expires_at: string | null;
  account_id: string | null;
  created_at: string;
  updated_at: string;
  metadata: Record<string, unknown>;
};

/**
 * Fetch the current electrician's row for a given provider, or null
 * if no integration has been connected for that provider yet.
 */
export async function getIntegration(
  electricianId: string,
  provider: IntegrationProvider,
): Promise<IntegrationRow | null> {
  const { data, error } = await supabase
    .from('integrations')
    .select('id, electrician_id, provider, status, expires_at, account_id, created_at, updated_at, metadata')
    .eq('electrician_id', electricianId)
    .eq('provider', provider)
    .maybeSingle();
  if (error) {
    console.error('[integrations] getIntegration failed:', error.message);
    return null;
  }
  return (data as IntegrationRow | null) ?? null;
}

/**
 * SPT-193 — defensive cleanup. expo-web-browser's
 * ASWebAuthenticationSession on iOS occasionally leaves the previous
 * session in a 'pending' state when the user dismisses via swipe-down
 * rather than completing the redirect. Calling dismissAuthSession()
 * before opening a new one clears any zombie. iOS-only; on Android it
 * throws or no-ops, so swallow.
 */
function safeDismissAuthSession() {
  try {
    // dismissAuthSession is iOS-only; method may be undefined on Android.
    (WebBrowser as any).dismissAuthSession?.();
  } catch {
    /* noop */
  }
}

/**
 * Walks the electrician through the FreeAgent OAuth flow. Resolves
 * with `true` when the integration row has appeared (or updated) in
 * the database after the in-app browser bounces back via deep link.
 *
 * SPT-193 — bulletproofed against the 'stuck on Connecting...' bug:
 *   * dismissAuthSession() before opening to clear any prior session
 *   * 90s hard timeout so the promise can't hang indefinitely
 *   * try/finally guarantees dismiss runs after every exit path
 */
export async function connectFreeAgent(electricianId: string): Promise<boolean> {
  safeDismissAuthSession();

  // 1. Ask the edge function to build the authorize URL — keeps client_id +
  //    sandbox/production base URL on the server.
  const { data, error } = await supabase.functions.invoke('freeagent-auth-url');
  if (error || !data?.url) {
    console.error('[integrations] freeagent-auth-url failed:', error);
    return false;
  }

  // 2. Open the URL in an in-app auth session. expo-web-browser handles
  //    the round-trip — when our callback edge fn 302s to
  //    quotepilot://settings/integrations?provider=freeagent&status=ok,
  //    openAuthSessionAsync resolves with that URL.
  let result: WebBrowser.WebBrowserAuthSessionResult;
  try {
    // Race the auth session against a 90s ceiling. On iOS the system
    // already imposes a timeout, but Android / WebView fallback can
    // leave the promise pending forever if the user closes the tab
    // via app switcher rather than the X button.
    const timeoutP = new Promise<WebBrowser.WebBrowserAuthSessionResult>(
      (resolve) =>
        setTimeout(() => resolve({ type: 'dismiss' as any }), 90_000),
    );
    result = await Promise.race([
      WebBrowser.openAuthSessionAsync(
        data.url as string,
        'quotepilot://settings/integrations',
      ),
      timeoutP,
    ]);
  } finally {
    safeDismissAuthSession();
  }

  if (result.type !== 'success' || !result.url) {
    return false;
  }

  // 3. Poll the integrations row up to ~3s — the callback fn upserts
  //    just before redirecting, so it should be there immediately.
  for (let attempt = 0; attempt < 6; attempt++) {
    const row = await getIntegration(electricianId, 'freeagent');
    if (row && row.status === 'connected') return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

/**
 * Soft-disconnect: flip status to 'disconnected'. Tokens are still
 * kept around briefly in case the user reconnects (less re-auth
 * friction); a future cleanup job can hard-delete after 30 days.
 */
export async function disconnectFreeAgent(electricianId: string): Promise<boolean> {
  return disconnectProvider(electricianId, 'freeagent');
}

async function disconnectProvider(
  electricianId: string,
  provider: IntegrationProvider,
): Promise<boolean> {
  const { error } = await supabase
    .from('integrations')
    .update({ status: 'disconnected' })
    .eq('electrician_id', electricianId)
    .eq('provider', provider);
  if (error) {
    console.error(`[integrations] disconnect ${provider} failed:`, error.message);
    return false;
  }
  return true;
}

export type ConnectXeroResult =
  | { ok: true }
  | { ok: false; reason: 'not_configured' | 'invalid_session' | 'network' | 'cancelled' | 'unknown'; detail?: string };

/**
 * SPT-191 — Xero OAuth handshake. Returns a structured result so
 * Settings can surface the real reason (e.g. 'XERO_CLIENT_ID isn't
 * set on this Supabase project') instead of a generic wrapper error.
 */
export async function connectXero(electricianId: string): Promise<ConnectXeroResult> {
  safeDismissAuthSession();
  const { data, error } = await supabase.functions.invoke('xero-auth-url');
  if (error) {
    console.error('[integrations] xero-auth-url failed:', error);
    return { ok: false, reason: 'network', detail: error.message };
  }
  if (data && data.ok === false) {
    if (data.error === 'xero_not_configured') {
      return { ok: false, reason: 'not_configured', detail: data.detail };
    }
    if (data.error === 'invalid_session') {
      return { ok: false, reason: 'invalid_session' };
    }
    return { ok: false, reason: 'unknown', detail: data.detail || data.error };
  }
  if (!data?.url) {
    return { ok: false, reason: 'unknown', detail: 'No URL returned from xero-auth-url.' };
  }

  let result: WebBrowser.WebBrowserAuthSessionResult;
  try {
    const timeoutP = new Promise<WebBrowser.WebBrowserAuthSessionResult>(
      (resolve) =>
        setTimeout(() => resolve({ type: 'dismiss' as any }), 90_000),
    );
    result = await Promise.race([
      WebBrowser.openAuthSessionAsync(
        data.url as string,
        'quotepilot://settings/integrations',
      ),
      timeoutP,
    ]);
  } finally {
    safeDismissAuthSession();
  }

  if (result.type !== 'success' || !result.url) {
    return { ok: false, reason: 'cancelled' };
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const row = await getIntegration(electricianId, 'xero');
    if (row && row.status === 'connected') return { ok: true };
    await new Promise((r) => setTimeout(r, 500));
  }
  return { ok: false, reason: 'unknown', detail: 'Connection completed but row not observable.' };
}

export async function disconnectXero(electricianId: string): Promise<boolean> {
  return disconnectProvider(electricianId, 'xero');
}

export type ConnectQuickBooksResult =
  | { ok: true }
  | { ok: false; reason: 'not_configured' | 'invalid_session' | 'network' | 'cancelled' | 'unknown'; detail?: string };

/**
 * SPT-155 — QuickBooks OAuth handshake. Same shape as connectXero;
 * only the provider name differs.
 */
export async function connectQuickBooks(electricianId: string): Promise<ConnectQuickBooksResult> {
  safeDismissAuthSession();
  const { data, error } = await supabase.functions.invoke('quickbooks-auth-url');
  if (error) {
    console.error('[integrations] quickbooks-auth-url failed:', error);
    return { ok: false, reason: 'network', detail: error.message };
  }
  if (data && data.ok === false) {
    if (data.error === 'quickbooks_not_configured') {
      return { ok: false, reason: 'not_configured', detail: data.detail };
    }
    if (data.error === 'invalid_session') {
      return { ok: false, reason: 'invalid_session' };
    }
    return { ok: false, reason: 'unknown', detail: data.detail || data.error };
  }
  if (!data?.url) {
    return { ok: false, reason: 'unknown', detail: 'No URL returned from quickbooks-auth-url.' };
  }

  let result: WebBrowser.WebBrowserAuthSessionResult;
  try {
    const timeoutP = new Promise<WebBrowser.WebBrowserAuthSessionResult>(
      (resolve) =>
        setTimeout(() => resolve({ type: 'dismiss' as any }), 90_000),
    );
    result = await Promise.race([
      WebBrowser.openAuthSessionAsync(
        data.url as string,
        'quotepilot://settings/integrations',
      ),
      timeoutP,
    ]);
  } finally {
    safeDismissAuthSession();
  }

  if (result.type !== 'success' || !result.url) {
    return { ok: false, reason: 'cancelled' };
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const row = await getIntegration(electricianId, 'quickbooks');
    if (row && row.status === 'connected') return { ok: true };
    await new Promise((r) => setTimeout(r, 500));
  }
  return { ok: false, reason: 'unknown', detail: 'Connection completed but row not observable.' };
}

export async function disconnectQuickBooks(electricianId: string): Promise<boolean> {
  return disconnectProvider(electricianId, 'quickbooks');
}

/**
 * Format a status for the Settings row.
 *
 * SPT-194 — earlier versions showed "Reconnect" / "Connected · Xd left"
 * based on `expires_at`, but that field is the FA **access token** TTL
 * (~30 min for FA), NOT the integration's lifetime. Push-to-freeagent's
 * `refreshIfNeeded` rotates the access token transparently before every
 * API call, so the integration stays usable for the full refresh-token
 * window (~30 days for FA, longer if refresh keeps rotating). Within
 * 30 minutes of every successful connect the label was wrongly reading
 * "Reconnect" even though everything was working — confusing the user
 * into disconnecting a healthy integration.
 *
 * Now keys purely on `status`. 'broken' is the only true "Reconnect"
 * trigger — set by the refresh handler when a refresh fails (refresh
 * token genuinely expired or revoked).
 */
export function describeIntegration(row: IntegrationRow | null): string {
  if (!row || row.status === 'disconnected') return 'Not connected';
  if (row.status === 'broken') return 'Reconnect';
  return 'Connected';
}
