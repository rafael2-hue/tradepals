import { createClient } from "@/lib/supabase/server";

/**
 * Server-side call to the app's `gemini-rest-proxy` edge fn (the Gemini key
 * stays server-side), returning parsed JSON. Shared by web quote origination
 * (WEB-71) and invoice voice-autofill (WEB-72). Pass `audioBase64` to feed a
 * browser-mic recording (multimodal); otherwise the prompt carries the text.
 */
export async function callGeminiJSON(args: {
  prompt: string;
  audioBase64?: string;
  audioMime?: string;
  imageBase64?: string;
  imageMime?: string;
}): Promise<Record<string, unknown>> {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error("Supabase env missing");

  const parts: unknown[] = [{ text: args.prompt }];
  if (args.audioBase64) {
    parts.push({ inlineData: { mimeType: args.audioMime || "audio/webm", data: args.audioBase64 } });
  }
  if (args.imageBase64) {
    parts.push({ inlineData: { mimeType: args.imageMime || "image/jpeg", data: args.imageBase64 } });
  }

  const res = await fetch(`${url}/functions/v1/gemini-rest-proxy`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: anon, Authorization: `Bearer ${token ?? anon}` },
    body: JSON.stringify({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts }],
      generationConfig: { responseMimeType: "application/json" },
    }),
  });
  if (!res.ok) {
    const e = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(e.error || `The AI service returned ${res.status}.`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("")
    .trim();
  const cleaned = text
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new Error("The AI response couldn't be read. Try again, or enter the details manually.");
  }
}

/**
 * Multi-turn chat through the gemini-rest-proxy, returning plain text (WEB-46).
 * The system instruction is sent as a leading user/model turn so it works
 * regardless of whether the proxy forwards a systemInstruction field.
 */
export async function callGeminiChat(
  systemInstruction: string,
  messages: { role: "user" | "assistant"; text: string }[],
): Promise<string> {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error("Supabase env missing");

  const contents = [
    { role: "user", parts: [{ text: systemInstruction }] },
    { role: "model", parts: [{ text: "Understood — I'll help with this account." }] },
    ...messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.text }] })),
  ];

  const res = await fetch(`${url}/functions/v1/gemini-rest-proxy`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: anon, Authorization: `Bearer ${token ?? anon}` },
    body: JSON.stringify({ model: "gemini-2.5-flash", contents }),
  });
  if (!res.ok) {
    const e = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(e.error || `The AI service returned ${res.status}.`);
  }
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
}
