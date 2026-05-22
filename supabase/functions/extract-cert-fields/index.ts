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

const SYSTEM_INSTRUCTION = `You are a vision parser for UK electrical certificates (EICR, EIC, Minor Works, NICEIC, NAPIT, Stroma) and similar fillable forms. Identify every fillable region and return them in two groups:

1. SCALAR FIELDS — single inputs that appear once on the page (e.g. client name, date of inspection, Ze, supply voltage, signature lines).
2. TABLES — repeating column layouts where each row is one record (e.g. the Circuit Details / Test Results table). For tables, define the COLUMNS once + a sensible maxRows. NEVER emit one entry per cell.

Rules:
- Keys are snake_case, derived from the label. Unique within their scope.
- Labels are the human-readable header text as it appears on the form.
- Types: text / date / number / checkbox / signature.
- If a form has no tables, return an empty tables array. If no scalar fields, return an empty fields array.
- Ignore static labels, page numbers, legal boilerplate, and pre-filled non-input text.
- Do NOT invent rows that aren't on the form. If the table shows 6 visible blank rows for circuits, set maxRows to 6 (or a reasonable default like 24 if it's a standard EICR grid).`;

// JSON schema enforced by Gemini's responseSchema feature. Subset of
// OpenAPI 3.0 supported by the Gemini API.
const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    fields: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          label: { type: 'string' },
          hint: { type: 'string', nullable: true },
          type: {
            type: 'string',
            enum: ['text', 'date', 'number', 'checkbox', 'signature'],
          },
        },
        required: ['key', 'label', 'type'],
      },
    },
    tables: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          label: { type: 'string' },
          columns: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                key: { type: 'string' },
                label: { type: 'string' },
                hint: { type: 'string', nullable: true },
                type: {
                  type: 'string',
                  enum: ['text', 'date', 'number', 'checkbox', 'signature'],
                },
              },
              required: ['key', 'label', 'type'],
            },
          },
          maxRows: { type: 'integer' },
        },
        required: ['key', 'label', 'columns'],
      },
    },
  },
  required: ['fields', 'tables'],
};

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
        responseSchema: RESPONSE_SCHEMA,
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
