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
};

export async function generateTestRows(
  input: GenerateTestInput,
): Promise<{ ok: true; rows: string[][] } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!input.description.trim() && !input.audioBase64) {
    return { ok: false, error: "Describe the results or record a voice note first." };
  }

  const prompt = [
    `You are helping a UK electrician fill in a "${input.testName}" results table.`,
    `The table columns, in order, are: ${input.columns.join(" | ")}.`,
    input.description.trim()
      ? `Spoken/typed results: ${input.description.trim()}`
      : "The results are in the attached audio — transcribe it.",
    `Return ONLY JSON (no markdown): {"rows": string[][]} where each inner array is ONE row with exactly ${input.columns.length} cells in the column order above. Use "" for any cell you don't know. Keep results concise (e.g. "Pass", "Fail", a value).`,
  ].join("\n");

  let parsed: Record<string, unknown>;
  try {
    parsed = await callGeminiJSON({ prompt, audioBase64: input.audioBase64, audioMime: input.audioMime });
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
