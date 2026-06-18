"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Settings writes (WEB-45). Both update the signed-in user's own `electricians`
 * row (RLS: auth.uid() = id), so changes show up in the app + customer portal
 * immediately — same data, no parallel store.
 */
export async function updateProfile(input: {
  business_name: string;
  contact_name: string;
  phone: string;
  email: string;
  service_area: string;
}): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const business_name = input.business_name.trim();
  if (!business_name) return { error: "Business name is required" };

  const { error } = await supabase
    .from("electricians")
    .update({
      business_name,
      contact_name: input.contact_name.trim(),
      phone: input.phone.trim() || null,
      email: input.email.trim(),
      service_area: input.service_area.trim() || null,
    })
    .eq("id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard");
  return { error: null };
}

export async function updateBranding(input: {
  invoice_brand_color: string;
  invoice_secondary_color: string;
  invoice_button_text: string;
}): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { error } = await supabase
    .from("electricians")
    .update({
      invoice_brand_color: input.invoice_brand_color || null,
      invoice_secondary_color: input.invoice_secondary_color || null,
      invoice_button_text: input.invoice_button_text.trim() || null,
    })
    .eq("id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/settings");
  return { error: null };
}
