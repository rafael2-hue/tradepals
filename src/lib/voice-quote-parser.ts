import { GoogleGenAI } from '@google/genai';
import {
  STANDARD_MODEL,
  PRICING_GUIDELINES,
  generateQuoteDeclaration,
} from './gemini-config';
import { callGeminiProxy, getGeminiApiKey } from './api-keys';
import { generateSupplierLinks } from './suppliers';
import type { LineItem, Material } from '../types/quote';

export type ParsedVoiceQuote = {
  customerName?: string;
  jobSummary: string;
  lineItems: Array<{ description: string; estimated_hours: number; estimated_cost: number }>;
  materials: Array<{ name: string; quantity: number; estimated_cost: number }>;
  notes?: string;
};

/**
 * Parse a voice transcript into structured quote data using Gemini.
 */
export async function parseVoiceToQuote(transcript: string): Promise<ParsedVoiceQuote> {
  const prompt = `You are an expert UK electrician's assistant. An electrician has just dictated their official quote after a site visit. Parse their speech into a structured quote.

ELECTRICIAN'S DICTATION:
"${transcript}"

${PRICING_GUIDELINES}

Parse this into a quote using the generate_electrical_quote function. Extract:
- Job summary (what work is being done)
- Line items with descriptions, estimated hours, and costs
- Any materials/parts mentioned with quantities and costs
- Any notes or caveats

If the electrician mentions prices like "eight fifty" interpret as £850. "Two fifty" = £250. Handle UK speech patterns naturally.`;

  const parts: any[] = [{ text: prompt }];
  let responseData: any;

  try {
    responseData = await callGeminiProxy({
      model: STANDARD_MODEL,
      contents: [{ role: 'user', parts }],
      tools: [{ functionDeclarations: [generateQuoteDeclaration] }],
    });
  } catch {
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
            : args.line_items ?? [];
      } catch {
        lineItems = [];
      }

      let materials: Material[] = [];
      try {
        const rawMaterials =
          typeof args.materials === 'string'
            ? JSON.parse(args.materials)
            : args.materials ?? [];
        if (Array.isArray(rawMaterials)) {
          materials = rawMaterials.map((m: any) => ({
            name: m.name || 'Unknown part',
            quantity: m.quantity || 1,
            estimated_cost: m.estimated_cost || 0,
            supplier_suggestions: generateSupplierLinks(m.name || ''),
          }));
        }
      } catch {}

      return {
        customerName: args.customer_name,
        jobSummary: args.job_summary || '',
        lineItems: lineItems.map((li) => ({
          description: li.description || '',
          estimated_hours: li.estimated_hours || 0,
          estimated_cost: li.estimated_cost || 0,
        })),
        materials,
        notes: args.notes,
      };
    }
  }

  // Fallback if no function call — use transcript as job summary
  return {
    jobSummary: transcript,
    lineItems: [],
    materials: [],
  };
}
