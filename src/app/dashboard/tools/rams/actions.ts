"use server";

import { getAuthContext } from "@/lib/auth";
import { callGeminiJSON } from "@/lib/gemini";
import { DEFAULT_PPE, type RiskRow } from "@/lib/rams";

/**
 * Voice/AI autofill for the RAMS tool (WEB-371) — turn a spoken/typed description of
 * the works into a job-tailored risk assessment (hazards + controls), method
 * statement steps, the relevant PPE and emergency arrangements. No camera — a RAMS is
 * authored from the job description, not a physical artifact (per the WEB-364 matrix).
 * Reuses the shared Gemini proxy (same pipeline as the Tests / quote voice flows).
 */
export type GenerateRamsResult = {
  description?: string;
  hazards: RiskRow[];
  method: string[];
  ppe: string[];
  emergency?: string;
};

function clamp15(v: unknown): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 3;
  return Math.min(5, Math.max(1, n));
}

export async function generateRams(input: {
  description: string;
  audioBase64?: string;
  audioMime?: string;
}): Promise<{ ok: true; fields: GenerateRamsResult } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!input.description.trim() && !input.audioBase64) {
    return { ok: false, error: "Describe the works or record a voice note first." };
  }

  const prompt = [
    "You are helping a UK electrician tailor a RAMS (Risk Assessment & Method Statement) to a specific job.",
    input.description.trim() ? `The works: ${input.description.trim()}` : null,
    input.audioBase64 ? "The works are described in the attached audio — transcribe it." : null,
    "Return ONLY JSON (no markdown) with these keys:",
    '{"description": string, "hazards": [{"hazard": string, "whoAtRisk": string, "likelihood": 1-5, "severity": 1-5, "controls": string}], "method": string[], "ppe": string[], "emergency": string}',
    "description = a one-line description of the works. hazards = the job-specific hazards with realistic likelihood/severity (1-5 each) and the control measures. method = the ordered method-statement steps (one string per step, including safe isolation). ",
    `ppe = the required PPE, chosen ONLY from this list: ${DEFAULT_PPE.join(", ")}. emergency = the emergency arrangements.`,
    "Be specific to the works described and follow BS 7671 / safe-isolation good practice. Do not invent site details you weren't given.",
  ]
    .filter(Boolean)
    .join("\n");

  let parsed: Record<string, unknown>;
  try {
    parsed = await callGeminiJSON({ prompt, audioBase64: input.audioBase64, audioMime: input.audioMime });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "AI generation failed." };
  }

  const hazards: RiskRow[] = Array.isArray(parsed.hazards)
    ? (parsed.hazards as Record<string, unknown>[])
        .map((h) => ({
          hazard: String(h.hazard ?? "").trim(),
          whoAtRisk: String(h.whoAtRisk ?? "").trim(),
          likelihood: clamp15(h.likelihood),
          severity: clamp15(h.severity),
          controls: String(h.controls ?? "").trim(),
        }))
        .filter((h) => h.hazard)
    : [];

  const method: string[] = Array.isArray(parsed.method)
    ? (parsed.method as unknown[]).map((s) => String(s ?? "").trim()).filter(Boolean)
    : [];

  const ppe: string[] = Array.isArray(parsed.ppe)
    ? (parsed.ppe as unknown[]).map((s) => String(s ?? "").trim()).filter((s) => (DEFAULT_PPE as string[]).includes(s))
    : [];

  const description = typeof parsed.description === "string" && parsed.description.trim() ? parsed.description.trim() : undefined;
  const emergency = typeof parsed.emergency === "string" && parsed.emergency.trim() ? parsed.emergency.trim() : undefined;

  return { ok: true, fields: { description, hazards, method, ppe, emergency } };
}
