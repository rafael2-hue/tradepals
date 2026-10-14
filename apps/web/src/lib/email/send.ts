import { FROM_ADDRESS, REPLY_TO } from "./shared";

/**
 * Send one transactional email through Resend (the provider the edge functions use).
 * Server-only. Never throws: no RESEND_API_KEY, a refusal or a network failure comes
 * back as `{ ok: false, error }` so the caller's real work (an order, a status) stands.
 */
export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY is not configured" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM_ADDRESS,
        to: [input.to],
        reply_to: input.replyTo || REPLY_TO,
        subject: input.subject,
        html: input.html,
      }),
    });
    if (!res.ok) return { ok: false, error: `Resend ${res.status}: ${(await res.text()).slice(0, 200)}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't reach Resend" };
  }
}
