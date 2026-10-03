"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * The rest of a door sign-up (founder plan, 3 October 2026): company name, phone and
 * a password for next time. Clears electricians.needs_details.
 */
export async function finishDetails(input: {
  company: string;
  phone: string;
  password: string;
}): Promise<{ error: string | null }> {
  const company = input.company.trim();
  const phone = input.phone.trim();
  if (!company) return { error: "Enter your company name." };
  if (input.password.length < 8) return { error: "Choose a password of at least 8 characters." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You're signed out. Log in again." };

  const { error: pwError } = await supabase.auth.updateUser({ password: input.password });
  if (pwError) return { error: pwError.message };

  const { error } = await supabase
    .from("electricians")
    .update({ business_name: company, phone: phone || null, needs_details: false })
    .eq("id", user.id);
  return { error: error?.message ?? null };
}
