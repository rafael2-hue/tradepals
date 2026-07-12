"use server";

import { getAuthContext } from "@/lib/auth";
import { callGeminiJSON } from "@/lib/gemini";

/**
 * Voice/AI autofill for the Service / Callout report tool (WEB-357) — turn a
 * spoken/typed description of a maintenance visit into the structured report
 * fields. Reuses the Gemini proxy (same pipeline as the Tests / quote voice flows).
 */
export type ServiceReportFields = {
  reportedFault: string;
  findings: string;
  workCarriedOut: string;
  partsUsed: string;
  recommendations: string;
};

const EMPTY: ServiceReportFields = {
  reportedFault: "",
  findings: "",
  workCarriedOut: "",
  partsUsed: "",
  recommendations: "",
};

export async function generateServiceReport(input: {
  description: string;
  audioBase64?: string;
  audioMime?: string;
  imageBase64?: string;
  imageMime?: string;
}): Promise<{ ok: true; fields: ServiceReportFields } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!input.description.trim() && !input.audioBase64 && !input.imageBase64) {
    return { ok: false, error: "Describe the visit, record a voice note, or photograph the fault first." };
  }

  const prompt = [
    "You are helping a UK electrician write a service / callout / maintenance report from their notes.",
    input.description.trim() ? `The engineer's notes: ${input.description.trim()}` : null,
    input.audioBase64 ? "The engineer's notes are in the attached audio — transcribe it." : null,
    input.imageBase64
      ? "A photo of the fault / installation is attached — read it to describe the reported fault and what was found."
      : null,
    'Return ONLY JSON (no markdown) with exactly these string keys:',
    '{"reportedFault": string, "findings": string, "workCarriedOut": string, "partsUsed": string, "recommendations": string}',
    "reportedFault = the fault/issue the customer reported; findings = what the engineer found on inspection; workCarriedOut = the work actually done on this visit; partsUsed = materials/parts fitted (one per line if several); recommendations = any further works or recommendations.",
    'Use "" for anything not mentioned. Write in clear, professional plain English. Do not invent details.',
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

  const s = (k: keyof ServiceReportFields) => (typeof parsed[k] === "string" ? (parsed[k] as string) : "");
  return {
    ok: true,
    fields: {
      ...EMPTY,
      reportedFault: s("reportedFault"),
      findings: s("findings"),
      workCarriedOut: s("workCarriedOut"),
      partsUsed: s("partsUsed"),
      recommendations: s("recommendations"),
    },
  };
}
