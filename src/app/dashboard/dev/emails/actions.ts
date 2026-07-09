"use server";

import { createClient } from "@/lib/supabase/server";
import { isFounder } from "@/lib/founder";
import { getTemplate } from "@/lib/email/templates";
import { FROM_ADDRESS, REPLY_TO, type EmailSurface } from "@/lib/email/shared";

/**
 * "Send test to me" for the email QA harness (WEB-358). Renders the chosen
 * template + surface and sends it — via Resend, the same provider the edge
 * functions use — to the founder's OWN email only. Founder-gated server-side
 * (defence in depth on top of the route's 404 gate); never sends to an
 * arbitrary address, so it can't be abused as a mailer.
 */
export async function sendTestEmail(
  templateId: string,
  surface: EmailSurface,
): Promise<{ error: string | null; sentTo?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isFounder(user.email)) return { error: "Not authorised." };
  const to = user.email;
  if (!to) return { error: "Your account has no email address." };

  const template = getTemplate(templateId);
  if (!template) return { error: "Unknown template." };

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { error: "RESEND_API_KEY is not configured on the server." };

  const { subject, html } = template.render(surface);

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_ADDRESS,
        to: [to],
        reply_to: REPLY_TO,
        subject: `[TEST · ${surface}] ${subject}`,
        html,
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      return { error: `Resend rejected the send (${res.status}): ${text.slice(0, 200)}` };
    }
  } catch (e) {
    return { error: (e as Error).message || "Failed to reach Resend." };
  }

  return { error: null, sentTo: to };
}
