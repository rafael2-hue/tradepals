import { GoogleGenAI } from '@google/genai';
import {
  STANDARD_MODEL,
  PRICING_GUIDELINES,
  SAFETY_GUIDELINES,
  BRITISH_STYLE,
  generateQuoteDeclaration,
} from './gemini-config';
import { callGeminiProxy, getGeminiApiKey } from './api-keys';
import { generateSupplierLinks } from './suppliers';
import type { Quote, LineItem, Material } from '../types/quote';

export type ManualQuoteInput = {
  name: string;
  phone: string;
  email: string;
  address: string;
  description: string;
  photos: string[]; // base64-encoded JPEG strings
};

export async function generateManualQuote(
  input: ManualQuoteInput,
): Promise<Quote> {
  const prompt = `You are an expert electrical assessment assistant for a professional electrician's business based in the United Kingdom.

A customer has submitted a manual quote request with the following details:

CUSTOMER DETAILS:
- Name: ${input.name}
- Phone: ${input.phone}
- Email: ${input.email}
- Address: ${input.address}

DESCRIPTION OF WORK NEEDED:
${input.description}

${input.photos.length > 0 ? `The customer has attached ${input.photos.length} photo(s) of the electrical work needed. Examine them carefully for wiring condition, consumer unit type, number of circuits, any visible damage or safety concerns.` : 'No photos were provided.'}

${PRICING_GUIDELINES}

${SAFETY_GUIDELINES}

${BRITISH_STYLE}

Based on ALL information provided (customer details, description, and any photos), generate a comprehensive electrical quote using the generate_electrical_quote function. Be thorough in your assessment and include all relevant line items.`;

  // Build content parts: text prompt + any photos
  const parts: any[] = [{ text: prompt }];
  for (const photo of input.photos) {
    parts.push({
      inlineData: {
        mimeType: 'image/jpeg',
        data: photo,
      },
    });
  }

  // Retry helper: Gemini occasionally returns 503 UNAVAILABLE under load.
  // We retry up to 3 times with exponential backoff before giving up. Only
  // transient errors (5xx / UNAVAILABLE) are retried — permanent errors
  // (bad request, quota exceeded) fail fast.
  const maxAttempts = 3;
  const backoffs = [0, 800, 2400];
  let lastError: any = null;
  let responseData: any;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (backoffs[attempt - 1] > 0) {
      await new Promise((r) => setTimeout(r, backoffs[attempt - 1]));
    }

    try {
      // Try server-side proxy first (API key stays on server)
      responseData = await callGeminiProxy({
        model: STANDARD_MODEL,
        contents: [{ role: 'user', parts }],
        tools: [{ functionDeclarations: [generateQuoteDeclaration] }],
      });
      lastError = null;
      break; // success
    } catch (proxyErr: any) {
      // Proxy failed — try direct SDK call as a fallback
      try {
        const apiKey = await getGeminiApiKey();
        if (!apiKey) throw new Error('No Gemini API key available');
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model: STANDARD_MODEL,
          contents: [{ role: 'user', parts }],
          config: {
            tools: [{ functionDeclarations: [generateQuoteDeclaration] }],
          },
        });
        responseData = { candidates: response.candidates };
        lastError = null;
        break; // success
      } catch (directErr: any) {
        lastError = directErr;
        const msg = String(directErr?.message || '');
        const isRetryable =
          msg.includes('UNAVAILABLE') ||
          msg.includes('503') ||
          msg.includes('timed out') ||
          msg.includes('overloaded') ||
          msg.includes('high demand');
        if (!isRetryable) {
          // Permanent failure — don't waste retries
          break;
        }
        console.warn(`[generateManualQuote] Attempt ${attempt}/${maxAttempts} failed (retryable):`, msg);
      }
    }
  }

  // Translate whatever Gemini returned into a human-friendly error
  if (lastError) {
    const msg = String(lastError?.message || '');
    if (msg.includes('UNAVAILABLE') || msg.includes('503') || msg.includes('high demand') || msg.includes('overloaded')) {
      throw new Error(
        'The AI service is temporarily busy. Please try again in a moment.',
      );
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('quota')) {
      throw new Error(
        'The AI quota has been reached for today. Please try again later or contact support.',
      );
    }
    if (msg.includes('API key') || msg.includes('PERMISSION_DENIED') || msg.includes('401') || msg.includes('403')) {
      throw new Error(
        'AI service is unreachable. Please contact support.',
      );
    }
    // Fall through: generic friendly error
    throw new Error('Unable to generate a quote right now. Please try again.');
  }

  // Extract function call from response
  const candidate = responseData.candidates?.[0];
  const responseParts = candidate?.content?.parts ?? [];

  for (const part of responseParts) {
    if (part.functionCall && part.functionCall.name === 'generate_electrical_quote') {
      const args = part.functionCall.args as Record<string, any>;

      let lineItems: LineItem[] = [];
      try {
        lineItems =
          typeof args.line_items === 'string'
            ? JSON.parse(args.line_items)
            : args.line_items;
      } catch {
        lineItems = [];
      }

      let materials: Material[] | undefined;
      try {
        const rawMaterials =
          typeof args.materials === 'string'
            ? JSON.parse(args.materials)
            : args.materials ?? [];
        if (Array.isArray(rawMaterials) && rawMaterials.length > 0) {
          materials = rawMaterials.map((m: any) => ({
            name: m.name || 'Unknown part',
            quantity: m.quantity || 1,
            estimated_cost: m.estimated_cost || 0,
            supplier_suggestions: generateSupplierLinks(m.name || ''),
          }));
        }
      } catch {
        // materials parsing failed — not critical
      }

      return {
        customer_name: args.customer_name || input.name || 'Customer',
        customer_address: args.customer_address || undefined,
        job_summary: args.job_summary || '',
        service_category: args.service_category || undefined,
        line_items: lineItems,
        total_estimate_low: args.total_estimate_low || 0,
        total_estimate_high: args.total_estimate_high || 0,
        notes: args.notes || '',
        urgency: args.urgency || 'routine',
        timestamp: new Date().toISOString(),
        materials,
        customer_description: input.description, // SPT-168 — verbatim
      };
    }
  }

  throw new Error(
    'The AI did not generate a quote. Please provide more details about the electrical work needed.',
  );
}
