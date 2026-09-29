/**
 * AI-powered voice transcript cleaner for EICR form fields.
 *
 * Takes raw speech-to-text and reformats it to match the expected value
 * for a specific form field — stripping conversational filler, fixing
 * formatting, and normalising to the field's expected data type.
 *
 * Uses Gemini Flash for fast, cheap single-shot calls.
 */

import { GoogleGenAI } from '@google/genai';
import { STANDARD_MODEL } from './gemini-config';
import { callGeminiProxy, getGeminiApiKey } from './api-keys';

let ai: GoogleGenAI | null = null;

async function getAI(): Promise<GoogleGenAI> {
  if (!ai) {
    const apiKey = await getGeminiApiKey();
    if (!apiKey) throw new Error('No Gemini API key available');
    ai = new GoogleGenAI({ apiKey });
  }
  return ai;
}

export type FieldContext = {
  label: string;        // e.g. "Address", "Ze", "RCD Type"
  fieldName: string;    // e.g. "installationAddress", "externalLoopImpedance"
  section: string;      // e.g. "Installation Details", "Supply Characteristics"
  fieldType: 'text' | 'boolean' | 'numeric';
  existingValue?: string; // what's already in the field (for appending context)
};

const SYSTEM_PROMPT = `You are a voice-to-form formatter for UK EICR (Electrical Installation Condition Report) forms.

Your job: take raw speech-to-text dictation and output ONLY the clean value that belongs in a specific form field. Nothing else — no explanation, no quotes, no labels.

Rules:
- Strip ALL conversational filler: "the address is", "let's say", "so it's", "um", "I think it's", "that would be", "put down", "write", "enter", etc.
- Strip the field name if the speaker repeats it: "the postcode is BB2 1PN" → "BB2 1PN"
- Format addresses as proper UK addresses (capitalised, comma-separated lines)
- Format postcodes as uppercase with the standard space: "bb21pn" → "BB2 1PN"
- Format phone numbers with proper spacing: "07700900123" → "07700 900123"
- Format email addresses in lowercase, no spaces
- Format dates as DD/MM/YYYY
- For boolean fields: output exactly "true" or "false"
- For numeric fields: output just the number (e.g. "0.35", "230", "63")
- For measurement fields (Ze, Ipf, etc.): output just the numeric value, no units
- UK electrical terminology must be preserved exactly: MCB, RCBO, RCD, TN-C-S, TN-S, TT, BS 7671, etc.
- Observation codes: C1, C2, C3, FI, LIM — preserve exactly
- If the speech contains multiple fields' worth of data, extract ONLY what matches this specific field
- If the speech is genuinely empty or unintelligible, output an empty string
- If the existing value is provided and the new speech is clearly a continuation/addition, output only the NEW part to append`;

// ── Smart routing types ──────────────────────────────────────────────

export type FieldInfo = {
  field: string;      // e.g. "installationAddress"
  label: string;      // e.g. "Address"
  section: string;    // e.g. "Installation Details"
  fieldType: 'text' | 'boolean' | 'numeric';
};

const ROUTE_SYSTEM_PROMPT = `You are a voice-to-form router for UK EICR (Electrical Installation Condition Report) forms.

An electrician is dictating information to fill out an EICR form. They speak naturally and may:
- Mention multiple fields across different sections in one breath
- Reference fields directly ("the address is...") or indirectly ("it's a three-bed semi")
- Jump between sections ("oh and the contractor is ABC Electrical")
- Use UK electrical jargon (MCB, RCBO, TN-C-S, Ze, Ipf, etc.)
- Talk about limitations, alterations, supply details, bonding, etc. in any order

Your job:
1. IDENTIFY which form fields the speech refers to
2. EXTRACT and CLEAN the value for each matched field
3. Return a JSON object mapping field names (camelCase keys from the field list) to cleaned values

Cleaning rules:
- Strip ALL conversational filler ("the address is", "so it's", "um", "by the way", "also", etc.)
- UK addresses: capitalised, comma-separated
- Postcodes: uppercase with standard space (e.g. "BB2 1PN")
- Phone numbers: proper spacing (e.g. "07700 900123")
- Email addresses: lowercase, no spaces
- Dates: DD/MM/YYYY
- Booleans: exactly "true" or "false" (yes/yeah/correct → "true", no/nah/nope → "false")
- Numerics: plain number only, no units (e.g. "230", "0.35", "63")
- UK electrical terminology preserved exactly (MCB, RCBO, RCD, TN-C-S, TN-S, TT, BS 7671)
- Observation codes: C1, C2, C3, FI, LIM — preserve exactly

Important rules:
- ONLY include fields the speech explicitly mentions or clearly implies
- If nothing matches any field, return empty object {}
- If ambiguous which field something belongs to, use the section context and field labels to decide
- When the electrician mentions "alterations", "limitations", "bonding", "earthing type" etc., map to the correct field
- Multiple values in one sentence should be split into their respective fields
- Output ONLY valid JSON — no explanation, no markdown fences, no extra text`;

function buildFieldCatalogue(fields: FieldInfo[]): string {
  const bySection = new Map<string, FieldInfo[]>();
  for (const f of fields) {
    const list = bySection.get(f.section) || [];
    list.push(f);
    bySection.set(f.section, list);
  }
  let out = '';
  for (const [section, sectionFields] of bySection) {
    out += `\n## ${section}\n`;
    for (const f of sectionFields) {
      out += `- ${f.field} ("${f.label}") [${f.fieldType}]\n`;
    }
  }
  return out;
}

/**
 * Route free-form speech to the correct EICR form fields.
 * Returns a map of fieldName → cleaned value.
 * Uses Gemini Flash to understand which fields the speech refers to.
 */
export async function routeTranscript(
  rawTranscript: string,
  allFields: FieldInfo[],
  currentFieldName?: string,
): Promise<Record<string, string>> {
  if (!rawTranscript.trim()) return {};

  const catalogue = buildFieldCatalogue(allFields);
  const hint = currentFieldName
    ? `\nThe electrician is currently on field "${currentFieldName}". If speech is ambiguous, prefer fields near this one.`
    : '';

  const prompt = `Available EICR form fields:${catalogue}${hint}

Electrician said: "${rawTranscript}"

Return JSON mapping field names to cleaned values:`;

  try {
    const response = await (await getAI()).models.generateContent({
      model: STANDARD_MODEL,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        systemInstruction: ROUTE_SYSTEM_PROMPT,
        maxOutputTokens: 1500,
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    });

    const text = response.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const parsed = JSON.parse(text.trim());

    // Validate: only keep keys that match known field names with non-empty string values
    const validNames = new Set(allFields.map((f) => f.field));
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (validNames.has(key) && typeof value === 'string' && value.trim()) {
        result[key] = value;
      }
    }
    return result;
  } catch (e: any) {
    console.warn('[voice-cleaner] Route failed:', e?.message);
    return {};
  }
}

// ── Single-field local cleaning ─────────────────────────────────────

/** Local boolean cleaning — no AI call needed. */
const BOOLEAN_YES = /^(yes|yeah|yep|yup|true|correct|affirmative|confirmed|that's right)$/i;
const BOOLEAN_NO = /^(no|nah|nope|false|negative|incorrect|not confirmed)$/i;

function cleanBooleanLocally(raw: string): string | null {
  const stripped = raw.trim().replace(/[.,!?]/g, '');
  if (BOOLEAN_YES.test(stripped)) return 'true';
  if (BOOLEAN_NO.test(stripped)) return 'false';
  return null; // ambiguous — fall through to AI
}

/** Local numeric cleaning — extract first number, no AI call needed. */
function cleanNumericLocally(raw: string): string | null {
  const match = raw.match(/(\d+\.?\d*)/);
  return match ? match[1] : null;
}

/**
 * Clean a raw voice transcript for a specific EICR form field.
 * Returns the cleaned value string ready to place in the field.
 *
 * Boolean and numeric fields use fast local regex; text fields use Gemini Flash.
 */
export async function cleanTranscript(
  rawTranscript: string,
  context: FieldContext,
): Promise<string> {
  if (!rawTranscript.trim()) return '';

  // Fast path: boolean fields
  if (context.fieldType === 'boolean') {
    const local = cleanBooleanLocally(rawTranscript);
    if (local !== null) return local;
    // Ambiguous — fall through to AI
  }

  // Fast path: numeric fields
  if (context.fieldType === 'numeric') {
    const local = cleanNumericLocally(rawTranscript);
    if (local !== null) return local;
    // No number found — fall through to AI
  }

  const prompt = `Field: "${context.label}" (${context.fieldType}) in section "${context.section}"
${context.existingValue ? `Current value in field: "${context.existingValue}"` : 'Field is currently empty.'}

Raw speech: "${rawTranscript}"

Output the clean value for this field:`;

  try {
    const response = await (await getAI()).models.generateContent({
      model: STANDARD_MODEL,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        maxOutputTokens: 200,
        temperature: 0.1,
      },
    });

    const text = response.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    // Strip any surrounding quotes the model might add
    return text.trim().replace(/^["']|["']$/g, '');
  } catch (e: any) {
    console.warn('[voice-cleaner] Gemini call failed, using raw transcript:', e?.message);
    // Fallback: return raw transcript trimmed
    return rawTranscript.trim();
  }
}
