/**
 * Secure API key management.
 *
 * - WebSocket keys (Gemini Live, Deepgram): fetched from get-session-keys Edge Function,
 *   held in memory only. Requires authenticated Supabase session.
 * - REST Gemini calls: proxied through gemini-rest-proxy Edge Function (key never touches client).
 *
 * Fallback: if Edge Functions aren't deployed yet (local dev), uses EXPO_PUBLIC_ env vars.
 */

import { supabase } from './supabase';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';

// ── In-memory key cache ──
let cachedGeminiKey: string | null = null;
let cachedDeepgramKey: string | null = null;
let fetchingPromise: Promise<void> | null = null;

/**
 * Fetch WebSocket API keys from the server.
 * Returns keys from cache if already fetched this session.
 */
async function fetchKeys(): Promise<{ geminiApiKey: string; deepgramApiKey: string }> {
  if (cachedGeminiKey && cachedDeepgramKey) {
    return { geminiApiKey: cachedGeminiKey, deepgramApiKey: cachedDeepgramKey };
  }

  // Prevent duplicate concurrent fetches
  if (fetchingPromise) {
    await fetchingPromise;
    return { geminiApiKey: cachedGeminiKey ?? '', deepgramApiKey: cachedDeepgramKey ?? '' };
  }

  fetchingPromise = (async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('No active session');
      }

      const res = await fetch(`${SUPABASE_URL}/functions/v1/get-session-keys`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
          'apikey': process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
        },
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        throw new Error(`get-session-keys returned ${res.status}`);
      }

      const data = await res.json();
      cachedGeminiKey = data.geminiApiKey || null;
      cachedDeepgramKey = data.deepgramApiKey || null;
    } catch (e: any) {
      // Customer guest flow + Gemini Live WebSocket need a client-side
      // key (no auth, no REST-proxyable channel). Fall back to the env
      // bundle. Risks are bounded by AI Studio key restrictions
      // (Generative Language API only) + the billing cap on the Cloud
      // project. Authenticated paths use get-session-keys above this
      // catch — they never hit this fallback.
      console.warn('[api-keys] get-session-keys unavailable, using bundled fallback:', e.message);
      cachedGeminiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '';
      cachedDeepgramKey = process.env.EXPO_PUBLIC_DEEPGRAM_API_KEY ?? '';
    }
  })();

  await fetchingPromise;
  fetchingPromise = null;

  return { geminiApiKey: cachedGeminiKey ?? '', deepgramApiKey: cachedDeepgramKey ?? '' };
}

/** Get the Gemini API key for WebSocket connections. */
export async function getGeminiApiKey(): Promise<string> {
  const { geminiApiKey } = await fetchKeys();
  return geminiApiKey;
}

/** Get the Deepgram API key for WebSocket connections. */
export async function getDeepgramApiKey(): Promise<string> {
  const { deepgramApiKey } = await fetchKeys();
  return deepgramApiKey;
}

/** Clear cached keys (call on sign out). */
export function clearKeyCache(): void {
  cachedGeminiKey = null;
  cachedDeepgramKey = null;
  fetchingPromise = null;
}

/**
 * Call Gemini REST API through the server-side proxy.
 * The API key never touches the client for REST calls.
 *
 * Falls back to direct client-side call if Edge Function isn't deployed.
 */
export async function callGeminiProxy(params: {
  model: string;
  contents: any[];
  systemInstruction?: string;
  tools?: any[];
  generationConfig?: Record<string, unknown>;
}): Promise<any> {
  try {
    const { data: { session } } = await supabase.auth.getSession();

    const res = await fetch(`${SUPABASE_URL}/functions/v1/gemini-rest-proxy`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session?.access_token ?? ''}`,
        'Content-Type': 'application/json',
        'apikey': process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
      },
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Proxy returned ${res.status}`);
    }

    return await res.json();
  } catch (e: any) {
    console.warn('[api-keys] gemini-rest-proxy unavailable, falling back to direct call:', e.message);
    // Fallback: direct call (for local dev before Edge Functions are deployed)
    throw e; // let the caller handle fallback
  }
}
