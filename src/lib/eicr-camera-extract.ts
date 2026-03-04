import { GoogleGenAI } from '@google/genai';
import { STANDARD_MODEL } from './gemini-config';
import { SECTION_FIELDS, SECTION_LABELS } from '../constants/eicr-fields';
import { callGeminiProxy, getGeminiApiKey } from './api-keys';

/**
 * Sends a photo to Gemini Vision and extracts EICR field values for the given section.
 * Returns a Record mapping field keys to string values.
 */
export async function extractFieldsFromPhoto(
  imageBase64: string,
  sectionKey: string,
): Promise<Record<string, string>> {
  const fields = SECTION_FIELDS[sectionKey];
  if (!fields || fields.length === 0) {
    throw new Error(`No fields defined for section: ${sectionKey}`);
  }

  const sectionLabel = SECTION_LABELS[sectionKey] || sectionKey;

  const fieldList = fields
    .map((f) => `  - "${f.field}": ${f.label}`)
    .join('\n');

  const prompt = `You are an expert UK electrician analysing a photo for an Electrical Installation Condition Report (EICR).

This photo is for the "${sectionLabel}" section.

Extract values for these fields from the photo:
${fieldList}

Rules:
- Only return fields you can confidently read or determine from the photo.
- For boolean fields (waterBonded, gasBonded, oilBonded, structuralSteelBonded, evidenceOfAlterations), return "true" or "false".
- For numeric fields, return just the number (e.g. "230", "50", "100").
- For text fields, return the value as a string.
- If you cannot determine a field from the photo, omit it entirely.
- Return ONLY valid JSON — no markdown fences, no explanation.

Return a JSON object mapping field keys to their string values. Example:
{"supplyType": "TN-C-S", "supplyVoltage": "230"}`;

  const contents = [
    {
      role: 'user',
      parts: [
        { text: prompt },
        {
          inlineData: {
            mimeType: 'image/jpeg',
            data: imageBase64,
          },
        },
      ],
    },
  ];

  let text = '';

  try {
    // Try server-side proxy first
    const proxyRes = await callGeminiProxy({
      model: STANDARD_MODEL,
      contents,
    });
    text = proxyRes.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  } catch {
    // Fallback: direct call
    const apiKey = await getGeminiApiKey();
    if (!apiKey) throw new Error('No Gemini API key available');
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: STANDARD_MODEL,
      contents,
    });
    text = response.text ?? '';
  }

  // Strip markdown code fences if present
  const cleaned = text.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();

  try {
    const parsed = JSON.parse(cleaned);
    // Ensure all values are strings
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (value != null) {
        result[key] = String(value);
      }
    }
    return result;
  } catch {
    console.warn('[eicr-camera-extract] Failed to parse JSON response:', cleaned);
    return {};
  }
}
