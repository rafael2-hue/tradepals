"use server";

import { getAuthContext } from "@/lib/auth";
import { callGeminiJSON } from "@/lib/gemini";

/**
 * Voice/AI autofill for the Tests tool (WEB-83) — turn a spoken/typed description
 * of test results into table rows, matching the chosen test type's columns.
 * Reuses the Gemini proxy (same as the quote/invoice voice flows).
 */
export type GenerateTestInput = {
  testName: string;
  columns: string[];
  description: string;
  audioBase64?: string;
  audioMime?: string;
  imageBase64?: string;
  imageMime?: string;
};

export async function generateTestRows(
  input: GenerateTestInput,
): Promise<{ ok: true; rows: string[][] } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!input.description.trim() && !input.audioBase64 && !input.imageBase64) {
    return { ok: false, error: "Describe the results, record a voice note, or photograph the test sheet first." };
  }

  const prompt = [
    `You are helping a UK electrician fill in a "${input.testName}" results table.`,
    `The table columns, in order, are: ${input.columns.join(" | ")}.`,
    input.description.trim() ? `Spoken/typed results: ${input.description.trim()}` : null,
    input.audioBase64 ? "Results are in the attached audio — transcribe it." : null,
    input.imageBase64
      ? "Results are in the attached photo of a handwritten test sheet / MFT instrument screen — read the values from it."
      : null,
    `Return ONLY JSON (no markdown): {"rows": string[][]} where each inner array is ONE row with exactly ${input.columns.length} cells in the column order above. Use "" for any cell you don't know. Keep results concise (e.g. "Pass", "Fail", a value).`,
  ]
    .filter(Boolean)
    .join("\n");

  let parsed: Record<string, unknown>;
  try {
    parsed = await callGeminiJSON({
      prompt,
      audioBase64: input.audioBase64,
      audioMime: input.audioMime,
      imageBase64: input.imageBase64,
      imageMime: input.imageMime,
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "AI generation failed." };
  }

  const n = input.columns.length;
  const rows = Array.isArray(parsed.rows)
    ? (parsed.rows as unknown[]).map((r) => {
        const arr = Array.isArray(r) ? (r as unknown[]).map((c) => String(c ?? "")) : [];
        return Array.from({ length: n }, (_, i) => arr[i] ?? "");
      })
    : [];
  return { ok: true, rows };
}
