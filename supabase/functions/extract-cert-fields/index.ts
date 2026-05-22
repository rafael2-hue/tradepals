/**
 * extract-cert-fields — Gemini Vision extracts the fillable field schema
 * from a scanned cert image / PDF page.
 *
 * SPT-323. Called by ScanCertScreen after the source has been uploaded
 * to the `cert-templates` Storage bucket. Returns a structured field
 * list the app uses to render an editable form on top of the source.
 *
 * Request body:
 *   { electrician_id: string, template_id: string, source_path: string }
 *
 * Response (200):
 *   { fields: Array<{ key, label, hint?, type, position? }> }
 *
 * The handler also writes the extracted fields back onto the
 * cert_templates row so the client doesn't have to round-trip the
 * payload to persist it.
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

// System prompt: Vision-only extraction. Constrains the model to a
// strict JSON shape; the response is parsed as JSON downstream.
const SYSTEM_INSTRUCTION = `You are a vision parser for UK electrical certificates and similar fillable forms (EICR, EIC, Minor Works, NICEIC, NAPIT, Stroma, etc.). The user uploads a scanned image or PDF page. Your job is to identify every FILLABLE region on the page — empty input lines, blank boxes, unticked checkboxes, signature lines — and return them as a structured list.

Rules:
- Return ONLY valid JSON matching the schema below. No prose, no markdown fences.
- A "fillable region" is anywhere the form expects user input. Ignore static labels, headings, page numbers, legal boilerplate, and pre-filled text.
- Group multi-line free-text regions into a single field (don't split a notes box across multiple entries).
- Use snake_case stable keys derived from the nearest label ("installation_address", "date_of_inspection"). If no label is obvious, use "field_N".
- Infer the field type from the visual context:
    "text"      — generic free-text line or box
    "date"      — date line (look for DD / MM / YYYY hints, or label like "Date")
    "number"    — measured value (ohms, volts, mm², etc.)
    "checkbox"  — unticked box ☐ where the user marks ✓ or X
    "signature" — long underlined region preceded by "Signature" or similar
- Position is optional. If you can estimate it, return normalised 0..1 coordinates (x, y from top-left; w, h as fractions of page width/height). If not, omit.
- If there are no fillable regions, return { "fields": [] }.

Schema:
{
  "fields": [
    {
      "key": string,            // snake_case, unique within the list
      "label": string,          // human-readable label nearest to the field
      "hint": string | null,    // optional short help text, e.g. "DD/MM/YYYY", "Ω"
      "type": "text" | "date" | "number" | "checkbox" | "signature",
      "position": { "x": number, "y": number, "w": number, "h": number } | null
    }
  ]
}`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Vision calls are expensive — cap per-IP per-minute.
  const rl = await enforceRateLimit(req, supabase, 'extract-cert-fields', 60, 5, corsHeaders);
  if (!rl.ok) return rl.response;

  try {
    if (!GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY not configured');
    }

    const { electrician_id, template_id, source_path } = await req.json();
    if (!electrician_id || !template_id || !source_path) {
      return new Response(
        JSON.stringify({ error: 'electrician_id, template_id, and source_path are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Verify the template row exists and belongs to this electrician —
    // also confirms source_path matches what was uploaded.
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

    // Fetch the source file from Storage as base64 to inline into the
    // Gemini Vision request. Service-role bypasses Storage RLS.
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
            { text: 'Extract all fillable regions from this certificate.' },
          ],
        },
      ],
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    };

    console.log(`[extract-cert-fields] step=gemini_call model=${GEMINI_MODEL} b64_len=${b64.length}`);
    const t1 = Date.now();

    // SPT-323 — bound the Gemini call so we return a clean timeout
    // error instead of letting the Supabase gateway kill us mid-call
    // with no response body. 120s is a generous ceiling — Vision on
    // a complex cert page is ~40-90s in practice.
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

    const text = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    let parsed: { fields: unknown[] };
    try {
      parsed = JSON.parse(text);
    } catch {
      console.error('[extract-cert-fields] non-JSON response from Gemini:', text.slice(0, 500));
      return new Response(
        JSON.stringify({ error: 'AI returned malformed response — try re-uploading' }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const fields = Array.isArray(parsed?.fields) ? parsed.fields : [];

    // Persist back onto the template row so the client can render
    // immediately on the next fetch without re-running the extraction.
    const { error: updErr } = await supabase
      .from('cert_templates')
      .update({ fields })
      .eq('id', template_id);
    if (updErr) {
      console.warn('[extract-cert-fields] update failed:', updErr.message);
      // Non-fatal — still return the fields to the caller.
    }

    return new Response(
      JSON.stringify({ fields }),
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
