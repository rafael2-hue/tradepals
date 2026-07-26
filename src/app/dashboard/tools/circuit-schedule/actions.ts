"use server";

import { getAuthContext } from "@/lib/auth";
import { callGeminiJSON } from "@/lib/gemini";
import type { CertCircuitInput } from "@/lib/certificates-types";

/**
 * Voice/AI autofill for the Consumer-unit circuit schedule (WEB-344) — turn a
 * spoken board walk-through ("way one, thirty-two amp type B RCBO, ground floor
 * sockets, two-point-five twin and earth…") into circuit rows shaped like the
 * certificate `CertCircuitInput`. Mirrors the Tests tool voice action, reusing
 * the same server-side Gemini proxy.
 */
export type GenerateCircuitsInput = {
  description: string;
  audioBase64?: string;
  audioMime?: string;
  imageBase64?: string;
  imageMime?: string;
};

const KEYS: (keyof CertCircuitInput)[] = [
  "circuitNumber",
  "circuitDesignation",
  "typeOfWiring",
  "referenceMethod",
  "overcurrentDevice",
  "overcurrentRating",
  "conductorSizeLive",
  "conductorSizeCpc",
  "rcdPresent",
  "rcdRating",
];

function normalise(raw: unknown): CertCircuitInput {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const num = (k: string) => (o[k] == null || o[k] === "" ? undefined : Number(o[k]) || undefined);
  const str = (k: string) => (o[k] == null ? "" : String(o[k]));
  return {
    circuitNumber: num("circuitNumber"),
    circuitDesignation: str("circuitDesignation"),
    typeOfWiring: str("typeOfWiring"),
    referenceMethod: str("referenceMethod"),
    overcurrentDevice: str("overcurrentDevice"),
    overcurrentRating: num("overcurrentRating"),
    conductorSizeLive: str("conductorSizeLive"),
    conductorSizeCpc: str("conductorSizeCpc"),
    rcdPresent: Boolean(o.rcdPresent),
    rcdRating: num("rcdRating"),
    // Test-result fields aren't captured here — the schedule is a design/legend doc.
    ocpdType: "",
    rcdButton: "",
    afddButton: "",
    polarity: false,
    observations: "",
  };
}

export async function generateCircuits(
  input: GenerateCircuitsInput,
): Promise<{ ok: true; circuits: CertCircuitInput[] } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!input.description.trim() && !input.audioBase64 && !input.imageBase64) {
    return { ok: false, error: "Describe the board, record a voice note, or photograph the board first." };
  }

  const prompt = [
    "You are helping a UK electrician fill in a consumer-unit / distribution-board circuit schedule (the printed door legend).",
    input.description.trim() ? `Spoken/typed board walk-through: ${input.description.trim()}` : null,
    input.audioBase64 ? "The walk-through is in the attached audio — transcribe it." : null,
    input.imageBase64
      ? "A photo of the consumer-unit board / breaker labels / existing legend is attached — read the ways and devices from it."
      : null,
    `Return ONLY JSON (no markdown): {"circuits": Circuit[]} where each Circuit has these keys: ${KEYS.join(", ")}.`,
    "Field meanings: circuitNumber = way number (integer); circuitDesignation = what it feeds (e.g. \"Ground floor sockets\"); typeOfWiring = e.g. \"PVC/PVC T&E\"; referenceMethod = BS 7671 installation reference method (e.g. \"C\", \"100\"); overcurrentDevice = protective device incl. BS(EN)+type (e.g. \"RCBO BS EN 61009 Type B\"); overcurrentRating = device rating in amps (integer); conductorSizeLive / conductorSizeCpc = CSA in mm² as text (e.g. \"2.5\"); rcdPresent = boolean; rcdRating = RCD rating in mA (integer, e.g. 30).",
    'Use "" or omit any field you do not know. One object per circuit/way, in order.',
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

  const rows = Array.isArray(parsed.circuits) ? (parsed.circuits as unknown[]).map(normalise) : [];
  return { ok: true, circuits: rows };
}
