import { NextRequest, NextResponse } from 'next/server';
import { callEdgeFn, selectOne } from '@/lib/supabase';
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

export async function POST(req: NextRequest) {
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
