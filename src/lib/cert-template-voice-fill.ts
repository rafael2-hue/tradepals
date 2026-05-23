// SPT-336 — voice-fill parser for scanned cert templates.
//
// The electrician dictates ("installation address 12 main road, date of
// inspection May 23rd, polarity confirmed") into the iOS keyboard's
// built-in dictation TextInput, hits Apply, and Gemini routes the words
// to the right fields on the dynamic schema. Works in Expo Go (no
// native audio module required) because the dictation happens through
// the system keyboard, not via Deepgram streaming.
//
// Routing prompt asks Gemini to return a strict { fields, tables } map
// keyed by the field/column `key`s defined on the cert_templates row.

import { supabase } from './supabase';
import { CertField, CertTable } from '../types/cert-template';

type ParsedValues = {
  fields: Record<string, string>;
  tables: Record<string, Record<string, string>[]>;
};

export async function parseVoiceTranscript(opts: {
  transcript: string;
  fields: CertField[];
  tables: CertTable[];
}): Promise<ParsedValues> {
  const { transcript, fields, tables } = opts;
  if (!transcript.trim()) {
    return { fields: {}, tables: {} };
  }

  // Build a compact field catalogue the model can match against.
  const fieldsCatalogue = fields.map((f) => ({
    key: f.key,
    label: f.label,
    type: f.type,
    ...(f.hint ? { hint: f.hint } : {}),
  }));
  const tablesCatalogue = tables.map((t) => ({
    key: t.key,
    label: t.label,
    columns: t.columns.map((c) => ({
      key: c.key,
      label: c.label,
      type: c.type,
      ...(c.hint ? { hint: c.hint } : {}),
    })),
  }));

  const systemPrompt = `You map an electrician's dictated speech to the right fields on a cert form. Return ONLY JSON in this shape:

{
  "fields": { "<field_key>": "<value as a string>", ... },
  "tables": { "<table_key>": [ { "<column_key>": "<value>", ... }, ... ] }
}

Rules:
- Use the field/column keys EXACTLY as provided in the catalogue.
- Only include fields the transcript actually addresses. Omit fields not mentioned.
- For type=checkbox, output "true" or "false".
- For type=date, output an ISO-ish form (YYYY-MM-DD if possible; otherwise the raw spoken date).
- For type=number, output a plain numeric string (no units in the value — the form renders units separately).
- For tables, each entry in the array is one row in spoken order. If the speaker says "row 1" / "row 2", honour the row numbering (1-indexed → array index 0/1).
- If no fields are addressed, return { "fields": {}, "tables": {} }.`;

  const userPrompt = `Field catalogue:
${JSON.stringify({ fields: fieldsCatalogue, tables: tablesCatalogue }, null, 2)}

Transcript:
${transcript}`;

  const { data, error } = await supabase.functions.invoke('gemini-rest-proxy', {
    body: {
      model: 'gemini-2.5-flash-lite',
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      systemInstruction: { parts: [{ text: systemPrompt }] },
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    },
  });

  if (error) {
    console.warn('[parseVoiceTranscript] gemini call failed:', error.message);
    throw new Error(`Voice parser failed: ${error.message}`);
  }

  const text = (data as any)?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  let parsed: ParsedValues;
  try {
    parsed = JSON.parse(text);
  } catch {
    console.warn('[parseVoiceTranscript] non-JSON response:', text.slice(0, 300));
    throw new Error('Voice parser returned an unexpected response');
  }
  return {
    fields: typeof parsed?.fields === 'object' && parsed.fields !== null ? parsed.fields : {},
    tables: typeof parsed?.tables === 'object' && parsed.tables !== null ? parsed.tables : {},
  };
}
