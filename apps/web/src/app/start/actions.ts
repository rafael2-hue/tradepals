"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { bootstrapAccount } from "@/app/auth/actions";

/**
 * Door sign-ups (founder plan, 3 October 2026; migration 20261003120000). The
 * founder takes £25 on Square and shows a one-time QR code (/dashboard/door) that
 * opens /start/[token]. Here the electrician gives a name and an email, types the
 * emailed code and lands in Capture. The rest of the sign-up — company name, phone,
 * a password — is asked the first time they open anything else (FinishDetails).
 *
 * Personal email addresses are fine here (most electricians use Gmail), unlike the
 * company-first /signup form.
 */

export type PassStatus = "ok" | "used" | "expired" | "unknown" | "unavailable";

export async function checkPass(token: string): Promise<PassStatus> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("check_signup_pass", { p_token: token });
  if (error) return "unavailable";
  return (data as PassStatus) ?? "unknown";
}

const PASS_ERROR: Record<Exclude<PassStatus, "ok">, string> = {
  used: "This code has already been used. Ask for a new one.",
  expired: "This code has expired. Ask for a new one.",
  unknown: "This code isn't recognised. Ask for a new one.",
  unavailable: "Sign-up isn't available right now. Try again in a minute.",
};

/** Spend the pass on the signed-in account. */
export async function claimPass(token: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("redeem_signup_pass", { p_token: token });
  if (error || data !== true) return { error: "This code couldn't be used. Ask for a new one." };
  return { error: null };
}

function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/);
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

/** Step 1: name and email. Sends the 6-digit code (Supabase's signup confirmation). */
export async function startDoorSignup(input: {
  name: string;
  email: string;
  token: string;
}): Promise<{ error: string | null; done?: boolean }> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name) return { error: "Enter your name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter your email." };

  const status = await checkPass(input.token);
  if (status !== "ok") return { error: PASS_ERROR[status] };

  const { first, last } = splitName(name);
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    // They set their own password when they finish signing up (FinishDetails).
    password: `${crypto.randomUUID()}${crypto.randomUUID()}`,
    options: {
      data: { business_name: name, full_name: name, first_name: first, last_name: last },
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(`/start/${input.token}/claim`)}`,
    },
  });
  if (error) return { error: error.message };

  // Supabase hides existing accounts: a user with no identities is an email already signed up.
  if (data.user && (data.user.identities?.length ?? 0) === 0) {
    return { error: "That email already has an account. Log in, then scan the code again." };
  }

  // Email confirmation switched off: the session is live already.
  if (data.session) {
    await bootstrapAccount();
    const claimed = await claimPass(input.token);
    if (claimed.error) return { error: claimed.error };
    return { error: null, done: true };
  }
  return { error: null };
}

/** Step 2: the emailed code. Starts the session, creates the account, spends the pass. */
export async function verifyDoorSignup(email: string, code: string, token: string): Promise<{ error: string | null }> {
  const clean = code.replace(/\s/g, "");
  if (clean.length < 6) return { error: "Enter the 6-digit code from your email." };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: clean, type: "signup" });
  if (error) return { error: error.message };
  await bootstrapAccount();
  return claimPass(token);
}

export async function resendDoorCode(email: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email: email.trim().toLowerCase() });
  return { error: error?.message ?? null };
}
