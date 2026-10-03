"use server";

import { createClient } from "@/lib/supabase/server";

/** A new one-time sign-up pass (founders only — enforced in create_signup_pass). */
export async function createPass(): Promise<{ token: string | null; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_signup_pass");
  if (error || typeof data !== "string") return { token: null, error: "Couldn't make a code. Try again." };
  return { token: data, error: null };
}

/** Has the pass been used yet, by whom, and how many sign-ups today. */
export async function passStatus(
  token: string,
): Promise<{ redeemed: boolean; name: string | null; today: number }> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("signup_pass_status", { p_token: token });
  const row = (Array.isArray(data) ? data[0] : data) as { redeemed?: boolean; name?: string | null; today?: number } | null;
  return { redeemed: !!row?.redeemed, name: row?.name ?? null, today: row?.today ?? 0 };
}
