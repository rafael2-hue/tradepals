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

  let responseData: any;

  try {
    // Try server-side proxy first (API key stays on server)
    responseData = await callGeminiProxy({
      model: STANDARD_MODEL,
      contents: [{ role: 'user', parts }],
      tools: [{ functionDeclarations: [generateQuoteDeclaration] }],
    });
  } catch {
    // Fallback: direct call (local dev or proxy not deployed)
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
        line_items: lineItems,
        total_estimate_low: args.total_estimate_low || 0,
        total_estimate_high: args.total_estimate_high || 0,
        notes: args.notes || '',
        urgency: args.urgency || 'routine',
        timestamp: new Date().toISOString(),
        materials,
      };
    }
  }

  throw new Error(
    'The AI did not generate a quote. Please provide more details about the electrical work needed.',
  );
}
