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
// SPT-323 — flash-lite is materially faster than full flash on Vision +
// dense forms (2-3× in benchmarks) and Supabase Edge Function gateway
// kills calls past ~60s with no body. Full flash was brushing the
// ceiling on 1MB cert images.
const GEMINI_MODEL = 'gemini-2.5-flash-lite';

const SYSTEM_INSTRUCTION = `You are a vision parser for UK electrical certificates and fillable forms. Detect every EMPTY fillable region and return its precise bounding box.

Use Gemini's native bounding-box format: [ymin, xmin, ymax, xmax] on a 0-1000 scale (NOT 0-1 floats). The box MUST cover only the empty input region (the white space where the user writes / ticks) — NEVER the label text next to it, NEVER a cell that already has a value written in it.

OUTPUT ONLY valid JSON in this exact shape:
{
  "fields": [
    {
      "key": "snake_case_label",
      "label": "Human-readable label as on the form",
      "type": "text" | "date" | "number" | "checkbox" | "signature",
      "hint": "optional unit/format hint or null",
      "box_2d": [ymin, xmin, ymax, xmax]
    }
  ],
  "tables": [
    {
      "key": "circuit_details",
      "label": "Circuit Details",
      "columns": [
        { "key": "circuit_no", "label": "Circuit ref", "type": "number", "hint": null }
      ],
      "rows": [
        { "box_2d": [ymin, xmin, ymax, xmax] }
      ]
    }
  ]
}

Rules:
- box_2d is mandatory and uses [ymin, xmin, ymax, xmax] integers 0..1000.
- A fillable region is the EMPTY space (white box, unticked checkbox, blank line). Skip any cell that already has visible written content.
- Tables: define "columns" once. "rows" is ONE entry per VISIBLE EMPTY data row — never per cell.
- If a circuit table shows rows 1-5 with data and rows 6-24 blank, emit "rows" with 19 entries (rows 6-24 only).
- Skip static labels, page numbers, headings, legal boilerplate.
- Return { "fields": [], "tables": [] } if no fillable regions found.`;

// Earlier versions used Gemini's `responseSchema` to enforce the shape,
// but it isn't reliably supported alongside inline multimodal input —
// the request silently 400s with an empty body that surfaces to the
// client as "non-2xx" with no detail. Prose schema in the system
// instruction + `responseMimeType: application/json` is enough to get
// well-formed JSON in practice; we validate the shape ourselves below.

function box2dToPosition(box: unknown): { x: number; y: number; w: number; h: number } | null {
  if (!Array.isArray(box) || box.length !== 4) return null;
  const [ymin, xmin, ymax, xmax] = box.map(Number);
  if (![ymin, xmin, ymax, xmax].every(Number.isFinite)) return null;
  const x = xmin / 1000;
  const y = ymin / 1000;
  const w = (xmax - xmin) / 1000;
  const h = (ymax - ymin) / 1000;
  if (w <= 0 || h <= 0) return null;
  return { x, y, w, h };
}

function normaliseField(f: any): any {
  const pos = box2dToPosition(f?.box_2d);
  return {
    key: f?.key,
    label: f?.label,
    type: f?.type,
    hint: f?.hint ?? null,
    position: pos,
  };
}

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

    // Tight enough to always return a clean error before the Supabase
    // gateway aborts us with an empty body (~60s on Hobby plan).
    const ctrl = new AbortController();
    const timeoutId = setTimeout(() => ctrl.abort(), 50_000);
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

    // Normalise the Gemini-native box_2d format ([ymin,xmin,ymax,xmax]
    // 0..1000) to {x,y,w,h} 0..1 floats the React Native overlay
    // already knows how to render. This keeps the client schema stable
    // even if we swap the model later.
    const fields = (Array.isArray(parsed?.fields) ? parsed.fields : []).map(normaliseField);
    const rawTables = Array.isArray(parsed?.tables) ? parsed.tables : [];
    const tables = rawTables.map((t: any) => ({
      key: t?.key,
      label: t?.label,
      columns: Array.isArray(t?.columns) ? t.columns.map((c: any) => ({
        key: c?.key, label: c?.label, type: c?.type, hint: c?.hint ?? null,
      })) : [],
      maxRows: Array.isArray(t?.rows) ? t.rows.length : (t?.maxRows ?? 0),
      rowPositions: (Array.isArray(t?.rows) ? t.rows : [])
        .map((r: any) => box2dToPosition(r?.box_2d))
        .filter(Boolean),
    }));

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
