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

const LOGO_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
};

/**
 * Upload a company or invoice logo (WEB-54). Stores in the same `avatars` bucket
 * + `logos/<uid>` path as the app, then writes the public URL to
 * `electricians.logo_url` / `invoice_logo_url`. RLS scopes the row write; the
 * bucket is the account's own. `kind` = "company" | "invoice".
 */
export async function uploadLogo(formData: FormData): Promise<{ error: string | null; url?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const kind = String(formData.get("kind") || "company");
  const column = kind === "invoice" ? "invoice_logo_url" : "logo_url";
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image to upload." };
  if (file.size > 5 * 1024 * 1024) return { error: "Image must be under 5MB." };
  const ext = LOGO_TYPES[file.type];
  if (!ext) return { error: "Use a PNG, JPG or WebP image." };

  const path = `logos/${user.id}${kind === "invoice" ? "-invoice" : ""}.${ext}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error: upErr } = await supabase.storage
    .from("avatars")
    .upload(path, bytes, { contentType: file.type, upsert: true });
  if (upErr) return { error: upErr.message };

  const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
  const url = `${pub.publicUrl}?t=${Date.now()}`;
  const { error } = await supabase.from("electricians").update({ [column]: url }).eq("id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard");
  return { error: null, url };
}

/** Change the signed-in user's password (WEB-57). */
export async function changePassword(newPassword: string): Promise<{ error: string | null }> {
  if (!newPassword || newPassword.length < 8) return { error: "Password must be at least 8 characters." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { error: error.message };
  return { error: null };
}

/**
 * GDPR delete-account (WEB-57). Calls the same `delete-account` edge fn as the
 * app, authenticated with the user's JWT (the fn derives the account from the
 * verified token — WEB-10 — not a client-supplied id). Requires the user to
 * re-type their email. Signs out on success; the client then redirects to login.
 */
export async function deleteAccount(confirmEmail: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };
  if (confirmEmail.trim().toLowerCase() !== (user.email ?? "").toLowerCase())
    return { error: "That email doesn't match this account." };

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return { error: "Your session has expired — please sign in again." };

  let res: Response;
  try {
    res = await fetch(`${url}/functions/v1/delete-account`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anon, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ confirm_email: user.email }),
    });
  } catch {
    return { error: "Couldn't reach the server. Please try again." };
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok || data?.error) return { error: data?.error || `Delete failed (${res.status})` };

  await supabase.auth.signOut();
  return { error: null };
}
