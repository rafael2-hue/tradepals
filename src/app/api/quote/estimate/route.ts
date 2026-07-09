import { NextRequest, NextResponse } from 'next/server';
import { callEdgeFn, selectOne } from '@/lib/supabase';
import { rateLimit, clientIpFrom } from '@/lib/rate-limit';
import {
  GEMINI_MODEL,
  buildManualQuotePrompt,
  generateQuoteDeclaration,
  parseQuoteFromGeminiResponse,
} from '@/lib/quote-prompt';
import type { ManualQuoteInput, ElectricianTraining } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// WEB-341 — this endpoint is unauthenticated by design (Path B self-quote) and
// spends Gemini compute, so bound every client-controlled input. The client
// (QuoteFlow) already limits to 6 photos / 2 MB each and validates the
// electrician, so these server caps sit *above* legitimate usage — a real
// self-quote never trips them; a scripted loop or forged id is rejected before
// any model call.
const RATE_LIMIT = 10; // requests per window, per client IP
const RATE_WINDOW_MS = 60_000; // 1 minute
const MAX_PHOTOS = 8; // client caps at 6; headroom keeps legit requests safe
const MAX_PHOTO_BYTES = 2_500_000; // decoded bytes; client caps files at 2 MB
const MAX_DESCRIPTION_CHARS = 5000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Decoded byte length of a base64 string (client strips any data-URL prefix).
function base64Bytes(s: string): number {
  const len = s.length;
  if (len === 0) return 0;
  const padding = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0;
  return Math.floor((len * 3) / 4) - padding;
}

export async function POST(req: NextRequest) {
  // WEB-341 — per-IP throttle first, so a scripted loop is shed cheaply before
  // any JSON parse / DB read / Gemini call. Best-effort in-process guard.
  const ip = clientIpFrom(req.headers);
  const rl = rateLimit(`quote-estimate:${ip}`, RATE_LIMIT, RATE_WINDOW_MS);
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'Too many requests. Please slow down and try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
    );
  }

  let input: ManualQuoteInput;
  try {
    input = (await req.json()) as ManualQuoteInput;
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  if (!input.electrician_id || !input.description?.trim()) {
    return NextResponse.json(
      { error: 'electrician_id and description are required' },
      { status: 400 },
    );
  }

  // WEB-341 — electrician_id is client-supplied and unauthenticated; reject
  // anything that isn't a well-formed UUID before it reaches PostgREST.
  if (typeof input.electrician_id !== 'string' || !UUID_RE.test(input.electrician_id)) {
    return NextResponse.json({ error: 'invalid electrician_id' }, { status: 400 });
  }

  // WEB-341 — bound the description so a huge blob can't inflate prompt cost.
  if (input.description.length > MAX_DESCRIPTION_CHARS) {
    return NextResponse.json(
      { error: `Description is too long (max ${MAX_DESCRIPTION_CHARS} characters).` },
      { status: 400 },
    );
  }

  // WEB-341 — cap the photos array: type, count, and per-photo byte size, so a
  // scripted caller can't push an unbounded array of large base64 images
  // straight into the model.
  const photos = input.photos;
  if (photos !== undefined && photos !== null) {
    if (!Array.isArray(photos)) {
      return NextResponse.json({ error: 'photos must be an array' }, { status: 400 });
    }
    if (photos.length > MAX_PHOTOS) {
      return NextResponse.json(
        { error: `Too many photos (max ${MAX_PHOTOS}).` },
        { status: 400 },
      );
    }
    for (const photo of photos) {
      if (typeof photo !== 'string') {
        return NextResponse.json(
          { error: 'each photo must be a base64 string' },
          { status: 400 },
        );
      }
      if (base64Bytes(photo) > MAX_PHOTO_BYTES) {
        return NextResponse.json(
          { error: 'One of the photos is too large (max 2 MB each).' },
          { status: 400 },
        );
      }
    }
  }

  // WEB-341 — electrician_id is trusted from the client, so confirm it resolves
  // to a real electrician before spending Gemini compute. Every electrician has
  // an electricians_public row (the quote page itself loads it by slug and
  // passes this id), so a legitimate self-quote never fails here; a random or
  // forged id is rejected without touching the model.
  const owner = await selectOne<{ id: string }>(
    'electricians_public',
    { id: input.electrician_id },
    'id',
  );
  if (!owner) {
    return NextResponse.json({ error: 'Unknown electrician.' }, { status: 404 });
  }

  // SPT-345 — pull the electrician's Train-Your-AI row so per-electrician
  // pricing, custom rules and pricing adjustments calibrate the estimate.
  // Missing row is fine; the prompt falls back to generic UK ranges.
  const training = await selectOne<ElectricianTraining>(
    'ai_training_public',
    { electrician_id: input.electrician_id },
    'hourly_rate,services,custom_instructions,pricing_adjustment,service_area,vat_registered',
  );

  const prompt = buildManualQuotePrompt(input, training);
  const parts: any[] = [{ text: prompt }];
  for (const photo of input.photos ?? []) {
    parts.push({ inlineData: { mimeType: 'image/jpeg', data: photo } });
  }

  // Retry transient Gemini 503s — same pattern as the mobile flow.
  const backoffs = [0, 800, 2400];
  let lastError: string | null = null;
  let responseData: unknown = null;

  for (let attempt = 0; attempt < backoffs.length; attempt++) {
    if (backoffs[attempt] > 0) {
      await new Promise((r) => setTimeout(r, backoffs[attempt]));
    }

    const result = await callEdgeFn<unknown>('gemini-rest-proxy', {
      model: GEMINI_MODEL,
      contents: [{ role: 'user', parts }],
      tools: [{ functionDeclarations: [generateQuoteDeclaration] }],
    });

    if (result.ok) {
      responseData = result.data;
      lastError = null;
      break;
    }

    lastError = result.error;
    const retryable =
      result.status >= 500 ||
      /UNAVAILABLE|503|overloaded|timed out|high demand/i.test(result.error);
    if (!retryable) break;
  }

  if (lastError || !responseData) {
    const msg = lastError ?? 'unknown_error';
    if (/quota|RESOURCE_EXHAUSTED|429/i.test(msg)) {
      return NextResponse.json(
        { error: 'AI quota reached for today. Please try again later.' },
        { status: 503 },
      );
    }
    if (/UNAVAILABLE|503|overloaded|high demand/i.test(msg)) {
      return NextResponse.json(
        { error: 'AI is busy. Try again in a moment.' },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: 'Unable to generate a quote right now. Please try again.' },
      { status: 502 },
    );
  }

  try {
    const quote = parseQuoteFromGeminiResponse(responseData, input);
    return NextResponse.json({ quote });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'parse_failed';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
