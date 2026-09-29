"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";

/**
 * Settings writes (WEB-45). Both update the signed-in user's own `electricians`
 * row (RLS: auth.uid() = id), so changes show up in the app + customer portal
 * immediately — same data, no parallel store.
 */
export async function updateProfile(input: {
  business_name: string;
  company_email: string;
  company_number: string;
  based_city: string;
  operating_city: string;
  first_name: string;
  last_name: string;
  phone: string;
  // WEB-479 — invoice/certificate details (columns now exist on `electricians`).
  // Optional so callers that don't touch them (e.g. SPARK's edit_company_profile)
  // leave the stored values intact rather than nulling them out.
  vat_number?: string;
  payment_terms?: string;
  niceic_number?: string;
  napit_number?: string;
  stroma_number?: string;
}): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const business_name = input.business_name.trim();
  if (!business_name) return { error: "Company name is required" };

  // WEB-412 — company-based profile. contact_name is kept in sync with the
  // owner's first + last name so the rest of the app (avatars, headers, the
  // customer portal) that still reads contact_name stays correct.
  const first_name = input.first_name.trim();
  const last_name = input.last_name.trim();
  const contact_name = `${first_name} ${last_name}`.trim();

  const payload: Record<string, unknown> = {
    business_name,
    first_name: first_name || null,
    last_name: last_name || null,
    contact_name,
    company_email: input.company_email.trim() || null,
    company_number: input.company_number.trim() || null,
    based_city: input.based_city.trim() || null,
    operating_city: input.operating_city.trim() || null,
    phone: input.phone.trim() || null,
  };

  // WEB-479 — invoice/certificate details. Only write each when the caller
  // provided it, so a partial update (e.g. SPARK editing the phone) doesn't wipe
  // the stored VAT number / scheme registrations.
  if (input.vat_number !== undefined) payload.vat_number = input.vat_number.trim() || null;
  if (input.payment_terms !== undefined) payload.payment_terms = input.payment_terms.trim() || null;
  if (input.niceic_number !== undefined) payload.niceic_number = input.niceic_number.trim() || null;
  if (input.napit_number !== undefined) payload.napit_number = input.napit_number.trim() || null;
  if (input.stroma_number !== undefined) payload.stroma_number = input.stroma_number.trim() || null;

  const { error } = await supabase.from("electricians").update(payload).eq("id", user.id);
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
  // WEB-340: gate invoice branding server-side (was UI-only). Owners/admins
  // always pass (canCapability short-circuits on role); employees need the
  // invoice_branding grant — matching the profile page's `canBranding` gate.
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("invoice_branding"))
    return { error: "You don't have permission to edit invoice branding." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("electricians")
    .update({
      invoice_brand_color: input.invoice_brand_color || null,
      invoice_secondary_color: input.invoice_secondary_color || null,
      invoice_button_text: input.invoice_button_text.trim() || null,
    })
    .eq("id", ctx.userId);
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
  const column = kind === "invoice" ? "invoice_logo_url" : kind === "avatar" ? "avatar_url" : "logo_url";
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image to upload." };
  if (file.size > 5 * 1024 * 1024) return { error: "Image must be under 5MB." };
  const ext = LOGO_TYPES[file.type];
  if (!ext) return { error: "Use a PNG, JPG or WebP image." };

  const path =
    kind === "avatar"
      ? `profile/${user.id}.${ext}`
      : `logos/${user.id}${kind === "invoice" ? "-invoice" : ""}.${ext}`;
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

export type ConnectPayload = {
  firstName: string;
  lastName: string;
  dobDay: number;
  dobMonth: number;
  dobYear: number;
  line1: string;
  line2: string;
  city: string;
  postalCode: string;
  phone: string;
  email: string;
  sortCode: string;
  accountNumber: string;
  accountHolderName: string;
};

export type ConnectResult = {
  ok: boolean;
  error?: string;
  chargesEnabled?: boolean;
  payoutsEnabled?: boolean;
  requirementsDue?: string[];
  bankLast4?: string;
};

/**
 * Stripe Connect onboarding + bank setup from the web (WEB-55, live money).
 * Reuses the app's `create-connect-account` edge fn with the user's session
 * token (raw fetch so the structured error body survives). Gated by bank_details.
 */
export async function submitConnectOnboarding(p: ConnectPayload): Promise<ConnectResult> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "You're not signed in." };
  if (!deriveAccess(ctx).can("bank_details"))
    return { ok: false, error: "You don't have permission to set up payouts." };

  const required = [
    p.firstName,
    p.lastName,
    p.line1,
    p.city,
    p.postalCode,
    p.phone,
    p.email,
    p.sortCode,
    p.accountNumber,
    p.accountHolderName,
  ];
  if (required.some((v) => !v?.trim()) || !p.dobDay || !p.dobMonth || !p.dobYear) {
    return { ok: false, error: "Please fill in every field." };
  }

  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return { ok: false, error: "Your session has expired — sign in again." };

  const body = JSON.stringify({
    first_name: p.firstName.trim(),
    last_name: p.lastName.trim(),
    dob: { day: p.dobDay, month: p.dobMonth, year: p.dobYear },
    address: { line1: p.line1.trim(), line2: p.line2.trim(), city: p.city.trim(), postal_code: p.postalCode.trim() },
    phone: p.phone.trim(),
    email: p.email.trim(),
    sort_code: p.sortCode.replace(/\D/g, ""),
    account_number: p.accountNumber.replace(/\D/g, ""),
    account_holder_name: p.accountHolderName.trim(),
  });

  let res: Response;
  try {
    res = await fetch(`${url}/functions/v1/create-connect-account`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anon, Authorization: `Bearer ${token}` },
      body,
    });
  } catch {
    return { ok: false, error: "Couldn't reach the server. Please try again." };
  }
  const raw = await res.text();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  } catch {
    parsed = null;
  }
  if (!res.ok || !parsed?.ok) {
    return { ok: false, error: (parsed?.error as string) ?? `Setup failed (${res.status})` };
  }

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/money");
  return {
    ok: true,
    chargesEnabled: !!parsed.charges_enabled,
    payoutsEnabled: !!parsed.payouts_enabled,
    requirementsDue: (parsed.requirements_due as string[]) ?? [],
    bankLast4: (parsed.bank_last4 as string) ?? "",
  };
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
