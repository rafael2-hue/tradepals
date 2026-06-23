import { createClient } from "@/lib/supabase/server";

/**
 * Classified AI error so callers can show a friendly, user-safe message and never
 * leak the raw provider text. `kind` lets the assistant phrase its own copy.
 */
export class AIError extends Error {
  kind: "overloaded" | "quota" | "unavailable" | "parse";
  constructor(kind: AIError["kind"], message: string) {
    super(message);
    this.name = "AIError";
    this.kind = kind;
  }
}

type GeminiResponse = { candidates?: { content?: { parts?: { text?: string }[] } }[] };

// Same retry shape as the manual-quote flow (src/app/api/quote/estimate/route.ts).
const BACKOFFS = [0, 800, 2400];
const RETRYABLE = /UNAVAILABLE|503|overloaded|timed out|high demand/i;
const QUOTA = /quota|RESOURCE_EXHAUSTED|429/i;

/**
 * POST to the `gemini-rest-proxy` edge fn with retry-and-backoff on transient
 * overloads (503 "model overloaded" / high demand). Centralised here so every
 * caller — the assistant and future tools — gets the same resilience. On final
 * failure throws an AIError with a friendly message + kind; never the raw text.
 */
async function geminiPost(body: Record<string, unknown>): Promise<GeminiResponse> {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) throw new AIError("unavailable", "The AI service isn't configured right now.");

  let lastError = "";
  for (let attempt = 0; attempt < BACKOFFS.length; attempt++) {
    if (BACKOFFS[attempt] > 0) await new Promise((r) => setTimeout(r, BACKOFFS[attempt]));

    let res: Response;
    try {
      res = await fetch(`${url}/functions/v1/gemini-rest-proxy`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: anon, Authorization: `Bearer ${token ?? anon}` },
        body: JSON.stringify(body),
      });
    } catch (e) {
      lastError = e instanceof Error ? e.message : "network error";
      continue; // network blip → retry
    }

    if (res.ok) return (await res.json()) as GeminiResponse;

    const err = (await res.json().catch(() => ({}))) as { error?: string };
    lastError = err.error || `status ${res.status}`;
    const retryable = res.status >= 500 || RETRYABLE.test(lastError);
    if (!retryable) break;
  }

  if (QUOTA.test(lastError)) throw new AIError("quota", "AI limit reached for today. Please try again later.");
  if (RETRYABLE.test(lastError)) throw new AIError("overloaded", "The AI service is busy right now. Please try again in a moment.");
  throw new AIError("unavailable", "The AI service is unavailable right now. Please try again.");
}

function extractText(data: GeminiResponse): string {
  return (data.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("")
    .trim();
}

/**
 * Server-side call to the app's `gemini-rest-proxy` edge fn (the Gemini key
 * stays server-side), returning parsed JSON. Shared by web quote origination
 * (WEB-71), invoice voice-autofill (WEB-72) and the assistant (WEB-46). Pass
 * `audioBase64`/`imageBase64` for a multimodal turn; otherwise the prompt carries
 * the text. Retries transient overloads; throws a friendly AIError on failure.
 */
export async function callGeminiJSON(args: {
  prompt: string;
  audioBase64?: string;
  audioMime?: string;
  imageBase64?: string;
  imageMime?: string;
}): Promise<Record<string, unknown>> {
  const parts: unknown[] = [{ text: args.prompt }];
  if (args.audioBase64) parts.push({ inlineData: { mimeType: args.audioMime || "audio/webm", data: args.audioBase64 } });
  if (args.imageBase64) parts.push({ inlineData: { mimeType: args.imageMime || "image/jpeg", data: args.imageBase64 } });

  const data = await geminiPost({
    model: "gemini-2.5-flash",
    contents: [{ role: "user", parts }],
    generationConfig: { responseMimeType: "application/json" },
  });

  const text = extractText(data);
  const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new AIError("parse", "The AI response couldn't be read. Try again, or enter the details manually.");
  }
}

/**
 * Multi-turn chat through the gemini-rest-proxy, returning plain text (WEB-46).
 * The system instruction is sent as a leading user/model turn so it works
 * regardless of whether the proxy forwards a systemInstruction field. Same retry.
 */
export async function callGeminiChat(
  systemInstruction: string,
  messages: { role: "user" | "assistant"; text: string }[],
): Promise<string> {
  const contents = [
    { role: "user", parts: [{ text: systemInstruction }] },
    { role: "model", parts: [{ text: "Understood — I'll help with this account." }] },
    ...messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.text }] })),
  ];
  const data = await geminiPost({ model: "gemini-2.5-flash", contents });
  return extractText(data);
}
