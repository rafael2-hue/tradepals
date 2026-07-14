"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * WEB-417 — request a password-reset email.
 *
 * Uses Supabase Auth's native `resetPasswordForEmail`, which reliably sends the
 * recovery email today. (The earlier WEB-53 design routed this through a
 * `send-password-reset` edge fn for a branded Resend email, but that function is
 * NOT deployed to prod — see WEB-346/342 — so the flow was broken. If/when that
 * edge fn ships, swap this back.)
 *
 * The link routes through `/auth/callback?next=/auth/reset`, which exchanges the
 * recovery code for a session and forwards to the set-new-password screen.
 * `resetPasswordForEmail` is anti-enumeration (it resolves ok for unknown
 * emails too), so we only surface genuine send failures — e.g. rate limits.
 */
export async function requestPasswordReset(email: string, origin: string): Promise<{ error: string | null }> {
  const clean = email.trim().toLowerCase();
  if (!clean) return { error: "Enter your email." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(clean, {
    redirectTo: `${origin}/auth/callback?next=/auth/reset`,
  });
  if (error) return { error: "Couldn't send the reset email — please try again." };
  return { error: null };
}
