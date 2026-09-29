/**
 * gemini-rest-proxy — Proxies Gemini REST API calls so the API key stays server-side.
 *
 * Supports two actions:
 *   1. "generateContent" — standard text/image → Gemini → response
 *   2. "generateContentJSON" — same but with responseMimeType: application/json
 *
 * The client sends the prompt/parts/config, this function adds the API key
 * and forwards to Gemini, then returns the response.
 */

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY') ?? '';
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    if (!GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY not configured in Edge Function secrets');
    }

    const body = await req.json();
    const {
      model = 'gemini-2.5-flash',
      contents,
      systemInstruction,
      tools,
      generationConfig,
    } = body;

    if (!contents || !Array.isArray(contents)) {
      return new Response(
        JSON.stringify({ error: 'contents array is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Build Gemini API request
    const geminiBody: Record<string, unknown> = { contents };
    if (systemInstruction) geminiBody.systemInstruction = systemInstruction;
    if (tools) geminiBody.tools = tools;
    if (generationConfig) geminiBody.generationConfig = generationConfig;

    const url = `${GEMINI_BASE_URL}/models/${model}:generateContent?key=${GEMINI_API_KEY}`;

    const geminiRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(geminiBody),
    });

    const geminiData = await geminiRes.json();

    if (!geminiRes.ok) {
      return new Response(
        JSON.stringify({ error: geminiData.error?.message ?? 'Gemini API error', details: geminiData }),
        { status: geminiRes.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    return new Response(
      JSON.stringify(geminiData),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('gemini-rest-proxy error:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
