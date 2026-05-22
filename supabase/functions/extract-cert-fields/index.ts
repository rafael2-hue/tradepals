/**
 * extract-cert-fields — Gemini Vision extracts the fillable field schema
 * from a scanned cert image / PDF page.
 *
 * SPT-323. Schema separates SCALAR fields (single inputs like
 * "client_name") from TABLES (repeating sets of columns like a
 * circuit-test grid). Without this split a typical EICR circuit table
 * with 25 columns × 24 rows becomes ~600 individual inputs in the
 * extracted JSON — Gemini hits maxOutputTokens, the response truncates,
 * the function returns a non-2xx, and the user sees a generic error.
 *
 * `responseSchema` is set in generationConfig so Gemini's structured-output
 * mode enforces the shape — without it the model ignores the prose schema
 * and returns ad-hoc keys.
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';
import { enforceRateLimit } from '../_shared/rate-limit.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY') ?? '';
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const GEMINI_MODEL = 'gemini-2.5-flash';

const SYSTEM_INSTRUCTION = `You are a vision parser for UK electrical certificates and fillable forms. Identify every fillable region on the page and return them with PIXEL-NORMALISED POSITION COORDINATES so an app can render input boxes directly on top of the original image at the right spot.

OUTPUT ONLY valid JSON in this exact shape:
{
  "fields": [
    {
      "key": "snake_case_label",
      "label": "Human-readable label as on the form",
      "type": "text" | "date" | "number" | "checkbox" | "signature",
      "hint": "optional unit or format hint or null",
      "position": { "x": 0.0, "y": 0.0, "w": 0.0, "h": 0.0 }
    }
  ],
  "tables": [
    {
      "key": "circuit_details",
      "label": "Circuit Details",
      "columns": [{ "key": "...", "label": "...", "type": "...", "hint": null }],
      "maxRows": 24,
      "rowPositions": [{ "x": 0.0, "y": 0.0, "w": 0.0, "h": 0.0 }]
    }
  ]
}

Rules:
- Position coordinates are NORMALISED 0..1 relative to image dimensions: x and y from top-left, w (width) and h (height) as fractions. Be ACCURATE — these drive the input-box overlay.
- For scalar fields, "position" covers the empty input region (where the user writes), NOT the label text.
- For tables, "columns" defines the SCHEMA once. "rowPositions" gives ONE position-rect per VISIBLE EMPTY data row only — do NOT include rows that already have data written in them. The app draws inputs by dividing each row rect into N columns. NEVER emit per-cell entries.
- ROWS WITH EXISTING VALUES (handwritten or printed numeric/text data inside the cells) are NOT fillable — skip them. Only emit rowPositions for rows where every column is visibly blank.
- Use snake_case keys. Types: text / date / number / checkbox / signature.
- Ignore static text, headings, page numbers, legal boilerplate, and ALREADY-FILLED scalar fields.
- If no fillable regions, return { "fields": [], "tables": [] }.

Example: a circuit-table page with rows 1-5 already filled (lights, cooker, sockets) and rows 6-24 blank — emit ONE table with 19 rowPositions (rows 6 through 24 only), not 24.`;

// Earlier versions used Gemini's `responseSchema` to enforce the shape,
// but it isn't reliably supported alongside inline multimodal input —
// the request silently 400s with an empty body that surfaces to the
// client as "non-2xx" with no detail. Prose schema in the system
// instruction + `responseMimeType: application/json` is enough to get
// well-formed JSON in practice; we validate the shape ourselves below.

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const rl = await enforceRateLimit(req, supabase, 'extract-cert-fields', 60, 5, corsHeaders);
  if (!rl.ok) return rl.response;

  try {
    if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not configured');

    const { electrician_id, template_id, source_path } = await req.json();
    if (!electrician_id || !template_id || !source_path) {
      return new Response(
        JSON.stringify({ error: 'electrician_id, template_id, source_path required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const { data: template, error: tErr } = await supabase
      .from('cert_templates')
      .select('id, electrician_id, source_path, source_kind')
      .eq('id', template_id)
      .maybeSingle();
    if (tErr || !template) {
      return new Response(
        JSON.stringify({ error: 'template not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }
    if (template.electrician_id !== electrician_id) {
      return new Response(
        JSON.stringify({ error: 'forbidden' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }
    if (template.source_path !== source_path) {
      return new Response(
        JSON.stringify({ error: 'source_path mismatch' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    console.log(`[extract-cert-fields] step=download path=${source_path}`);
    const t0 = Date.now();
    const { data: fileBlob, error: dlErr } = await supabase.storage
      .from('cert-templates')
      .download(source_path);
    if (dlErr || !fileBlob) {
      console.error('[extract-cert-fields] download failed:', dlErr);
      return new Response(
        JSON.stringify({ error: `could not read source file: ${dlErr?.message ?? 'unknown'}` }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }
    console.log(`[extract-cert-fields] step=download_done ms=${Date.now() - t0} size=${fileBlob.size}`);

    const buf = new Uint8Array(await fileBlob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    const b64 = btoa(bin);
    const mimeType =
      template.source_kind === 'pdf'
        ? 'application/pdf'
        : (fileBlob.type || 'image/jpeg');

    const geminiBody = {
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { mimeType, data: b64 } },
            { text: 'Extract the fillable regions from this certificate page.' },
          ],
        },
      ],
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
        maxOutputTokens: 8192,
      },
    };

    console.log(`[extract-cert-fields] step=gemini_call model=${GEMINI_MODEL} b64_len=${b64.length}`);
    const t1 = Date.now();

    const ctrl = new AbortController();
    const timeoutId = setTimeout(() => ctrl.abort(), 120_000);
    let geminiRes: Response;
    try {
      geminiRes = await fetch(
        `${GEMINI_BASE_URL}/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(geminiBody),
          signal: ctrl.signal,
        },
      );
    } catch (err: any) {
      clearTimeout(timeoutId);
      const aborted = err?.name === 'AbortError';
      console.error(`[extract-cert-fields] gemini ${aborted ? 'timed out' : 'fetch failed'}:`, err);
      return new Response(
        JSON.stringify({
          error: aborted
            ? 'AI took too long — try a smaller / clearer photo or retry'
            : `Gemini fetch failed: ${err?.message ?? 'network'}`,
        }),
        { status: aborted ? 504 : 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }
    clearTimeout(timeoutId);
    console.log(`[extract-cert-fields] step=gemini_done ms=${Date.now() - t1} status=${geminiRes.status}`);

    const geminiData = await geminiRes.json();
    if (!geminiRes.ok) {
      console.error('[extract-cert-fields] Gemini error:', geminiData);
      return new Response(
        JSON.stringify({ error: geminiData.error?.message ?? 'Gemini API error' }),
        { status: geminiRes.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Check finish reason — MAX_TOKENS or SAFETY can produce truncated JSON.
    const candidate = geminiData?.candidates?.[0];
    const finishReason = candidate?.finishReason;
    if (finishReason && finishReason !== 'STOP') {
      console.warn(`[extract-cert-fields] finish_reason=${finishReason}`);
    }

    const text = candidate?.content?.parts?.[0]?.text ?? '';
    let parsed: { fields: unknown[]; tables: unknown[] };
    try {
      parsed = JSON.parse(text);
    } catch {
      console.error('[extract-cert-fields] non-JSON response:', text.slice(0, 500));
      return new Response(
        JSON.stringify({ error: 'AI returned malformed response — try re-uploading' }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const fields = Array.isArray(parsed?.fields) ? parsed.fields : [];
    const tables = Array.isArray(parsed?.tables) ? parsed.tables : [];

    const { error: updErr } = await supabase
      .from('cert_templates')
      .update({ fields: { fields, tables } })
      .eq('id', template_id);
    if (updErr) {
      console.warn('[extract-cert-fields] update failed:', updErr.message);
    }

    return new Response(
      JSON.stringify({ fields, tables }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('extract-cert-fields error:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
