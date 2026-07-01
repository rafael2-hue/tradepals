"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * WEB-53 — request a branded password-reset email. Delegates to the send-password-reset
 * edge fn (generates the recovery link + sends a TradePals-branded Resend email) instead
 * of Supabase's generic default. Server-to-server, so no CORS. The edge fn is
 * anti-enumeration (always ok), so we surface a generic success regardless.
 */
export async function requestPasswordReset(email: string, origin: string): Promise<{ error: string | null }> {
  const clean = email.trim().toLowerCase();
  if (!clean) return { error: "Enter your email." };
  const supabase = await createClient();
  const redirect_to = `${origin}/auth/callback?next=/auth/reset`;
  const { error } = await supabase.functions.invoke("send-password-reset", {
    body: { email: clean, redirect_to },
  });
  if (error) return { error: "Couldn't send the reset email — please try again." };
  return { error: null };
}
